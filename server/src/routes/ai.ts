import { Router } from 'express';
import { z } from 'zod';
import { created, ok } from '../utils/api.js';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimiters.js';
import { config } from '../config.js';
import { chatTurn, chatTurnStream, deleteConversation, getConversationMessages, listConversations } from '../services/ai/aiService.js';

export const aiRouter = Router();

/** Public status so the UI can honestly show whether the assistant is online. */
aiRouter.get('/status', (_req, res) => {
  ok(res, { aiEnabled: config.geminiEnabled, model: config.geminiEnabled ? config.GEMINI_MODEL : null });
});

const sessionIdSchema = z.string().trim().min(8).max(64).regex(/^[a-zA-Z0-9_-]+$/);

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  conversationId: z.string().uuid().optional(),
  sessionId: sessionIdSchema.optional(),
});

aiRouter.post('/chat', aiLimiter, optionalAuth, validate(chatSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof chatSchema>;
  if (!req.user && !body.sessionId) {
    return res.status(400).json({
      success: false,
      error: { code: 'BAD_REQUEST', message: 'A sessionId is required for guest chats.' },
    });
  }
  const result = await chatTurn({
    message: body.message,
    conversationId: body.conversationId,
    userId: req.user?.id,
    sessionId: body.sessionId,
  });
  created(res, result);
});

/**
 * Streaming variant of POST /chat: same validation, auth and fallbacks, but the
 * answer text is flushed to the browser as server-sent events the moment the
 * model produces it, so the user sees words long before the turn completes.
 * Event shapes: {"type":"delta","text":"…"} then {"type":"done", …ChatTurnResult}.
 */
aiRouter.post('/chat/stream', aiLimiter, optionalAuth, validate(chatSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof chatSchema>;
  if (!req.user && !body.sessionId) {
    return res.status(400).json({
      success: false,
      error: { code: 'BAD_REQUEST', message: 'A sessionId is required for guest chats.' },
    });
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (payload: unknown) => res.write(`data: ${JSON.stringify(payload)}\n\n`);
  try {
    const result = await chatTurnStream(
      {
        message: body.message,
        conversationId: body.conversationId,
        userId: req.user?.id,
        sessionId: body.sessionId,
      },
      (text) => send({ type: 'delta', text }),
    );
    send({ type: 'done', conversationId: result.conversationId, reply: result.reply, products: result.products, mode: result.mode });
  } catch (err) {
    // Mirror the non-streaming endpoint's error contract over SSE.
    const status = err && typeof err === 'object' && 'status' in err ? Number((err as { status?: unknown }).status ?? 400) : 400;
    const message = err instanceof Error ? err.message : 'Chat failed.';
    send({ type: 'error', status, message });
  }
  res.end();
});

const historyQuerySchema = z.object({
  sessionId: sessionIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(30).optional(),
});

aiRouter.get('/conversations', optionalAuth, validate(historyQuerySchema, 'query'), async (req, res) => {
  const q = req.validated!.query as z.infer<typeof historyQuerySchema>;
  if (!req.user && !q.sessionId) return ok(res, []);
  ok(res, await listConversations({ userId: req.user?.id, sessionId: q.sessionId, limit: q.limit }));
});

aiRouter.get('/conversations/:id', optionalAuth, validate(z.object({ sessionId: sessionIdSchema.optional() }), 'query'), async (req, res) => {
  const q = req.validated!.query as { sessionId?: string };
  ok(res, await getConversationMessages(req.params.id, { userId: req.user?.id, sessionId: q.sessionId }));
});

aiRouter.delete('/conversations/:id', optionalAuth, validate(z.object({ sessionId: sessionIdSchema.optional() }), 'query'), async (req, res) => {
  const q = req.validated!.query as { sessionId?: string };
  await deleteConversation(req.params.id, { userId: req.user?.id, sessionId: q.sessionId });
  ok(res, { deleted: true });
});
