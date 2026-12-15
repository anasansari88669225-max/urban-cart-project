import { query } from '../../db/pool.js';
import { AppError } from '../../utils/AppError.js';
import { config } from '../../config.js';
import type { ChatProductChip, ProductCard } from '../../types.js';
import type { Interactions } from '@google/genai';

type Step = Interactions.Step;
type SSEEvent = Interactions.InteractionSSEEvent;

import { getProductsByIds, keywordSearch } from '../productService.js';
import { AI_TOOLS, executeToolCall, slugsToIds } from './tools.js';
import { buildSystemInstruction, FALLBACK_ERROR_REPLY, FALLBACK_NO_KEY_REPLY } from './prompts.js';
import { getGeminiClient, getModelName, toGeminiUnavailableError } from './gemini.js';

export type ChatMode = 'ai' | 'fallback-no-key' | 'fallback-error';

export interface ChatTurnResult {
  conversationId: string;
  reply: string;
  products: ChatProductChip[];
  mode: ChatMode;
}

interface ConversationRow {
  id: string;
  user_id: string | null;
  session_id: string | null;
}

export interface ChatContext {
  message: string;
  userId?: string;
  sessionId?: string;
  conversationId?: string;
}

function userInputStep(text: string): Step {
  return { type: 'user_input', content: [{ type: 'text', text }] } as unknown as Step;
}

function stepTextEquals(step: Step, text: string): boolean {
  const content = (step as { content?: Array<{ text?: string }> }).content;
  return Array.isArray(content) && content[0]?.text === text;
}

async function resolveConversation(ctx: ChatContext): Promise<string> {
  if (ctx.conversationId) {
    const existing = await query<ConversationRow>(
      `SELECT id, user_id, session_id FROM ai_conversations WHERE id = $1::uuid`,
      [ctx.conversationId],
    );
    if (existing.rows.length === 0) throw AppError.notFound('Conversation not found.');
    const row = existing.rows[0];
    const ownerOk = row.user_id !== null ? row.user_id === ctx.userId : row.session_id === ctx.sessionId;
    if (!ownerOk) throw AppError.forbidden('That conversation belongs to another session.');
    return row.id;
  }
  if (!ctx.userId && !ctx.sessionId) throw AppError.badRequest('A session is required to chat.');
  const inserted = await query<{ id: string }>(
    `INSERT INTO ai_conversations (user_id, session_id, title)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [ctx.userId ?? null, ctx.userId ? null : ctx.sessionId ?? null, ctx.message.slice(0, 60)],
  );
  return inserted.rows[0].id;
}

async function loadHistorySteps(conversationId: string): Promise<Step[]> {
  const result = await query<{ role: 'user' | 'assistant'; steps: unknown[] }>(
    `SELECT role, steps FROM ai_messages
     WHERE conversation_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [conversationId, config.AI_HISTORY_MESSAGES],
  );
  const rows = result.rows.reverse();
  // The turn's own user message is appended separately, so drop a trailing copy
  // if the concurrent insert already made it visible to this query.
  const steps = rows.flatMap((row) => (Array.isArray(row.steps) ? (row.steps as Step[]) : []));
  return filterHistorySteps(steps);
}

/**
 * Trim replayed history to the steps that carry meaning for the model:
 * what the customer said and what the assistant answered. Replayed
 * function-call/function-result payloads only burn prompt tokens, because the
 * model re-derives tool calls when it needs fresh data anyway.
 */
function filterHistorySteps(steps: Step[]): Step[] {
  return steps.filter((step) => {
    const type = (step as { type?: string }).type;
    return type === 'user_input' || type === 'model_output';
  });
}

async function saveMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  productIds: string[],
  steps: unknown[],
): Promise<void> {
  await query(
    `INSERT INTO ai_messages (conversation_id, role, content, product_ids, steps)
     VALUES ($1, $2, $3, $4::uuid[], $5::jsonb)`,
    [conversationId, role, content, productIds, JSON.stringify(steps)],
  );
  await query(`UPDATE ai_conversations SET updated_at = now() WHERE id = $1`, [conversationId]);
}

async function chipsFromProducts(productIds: string[]): Promise<ChatProductChip[]> {
  if (productIds.length === 0) return [];
  const cards = await getProductsByIds(productIds);
  const byId = new Map<string, ProductCard>(cards.map((card) => [card.id, card]));
  const chips: ChatProductChip[] = [];
  for (const id of productIds) {
    const card = byId.get(id);
    if (!card) continue;
    chips.push({
      id: card.id,
      slug: card.slug,
      name: card.name,
      brand: card.brand,
      price: card.price,
      imageUrl: card.imageUrl,
      inStock: card.inStock,
      rating: card.rating,
      reviewCount: card.reviewCount,
    });
  }
  return chips;
}

export async function chatTurn(ctx: ChatContext): Promise<ChatTurnResult> {
  return chatTurnStream(ctx);
}

/**
 * Full chat turn with an optional live delta sink. `emit` receives answer text
 * as it is generated (used by the streaming endpoint); pass nothing for the
 * classic buffered behaviour.
 */
export async function chatTurnStream(
  ctx: ChatContext,
  emit?: (text: string) => void,
): Promise<ChatTurnResult> {
  const message = ctx.message.trim();
  if (message.length === 0) throw AppError.badRequest('Message cannot be empty.');
  if (message.length > 2000) throw AppError.badRequest('Message is too long (max 2000 characters).');

  const conversationId = await resolveConversation(ctx);
  const userStep = userInputStep(message);

  // Persist the user message and load history concurrently: both hit different
  // rows, and loadHistory tolerates either ordering of their completion.
  const [, historySteps] = await Promise.all([
    saveMessage(conversationId, 'user', message, [], [userStep]),
    loadHistorySteps(conversationId),
  ]);
  // If the concurrent insert won the race, history already ends with this very
  // user message; drop that one duplicate copy before appending it again.
  const prior = [...historySteps];
  const last = prior[prior.length - 1];
  if (last && (last as { type?: string }).type === 'user_input' && stepTextEquals(last, message)) {
    prior.pop();
  }

  // ----- Fallback: no API key configured -------------------------------
  const client = getGeminiClient();
  if (!client) {
    const products = await keywordSearch(message, 6);
    const chips = await chipsFromProducts(products.map((p) => p.id));
    await saveMessage(conversationId, 'assistant', FALLBACK_NO_KEY_REPLY, products.map((p) => p.id), []);
    return { conversationId, reply: FALLBACK_NO_KEY_REPLY, products: chips, mode: 'fallback-no-key' };
  }

  // ----- Gemini turn with real tool calling -----------------------------
  const inputSteps: Step[] = [...prior, userStep];
  const touchedSlugs: string[] = [];
  const ownStepCount = prior.length + 1;

  try {
    let reply = '';
    for (let round = 0; round <= config.AI_MAX_TOOL_ROUNDS; round += 1) {
      // Streaming keeps the HTTP connection alive while the model works, so a
      // slow first token cannot trip the idle timeout and trigger the SDK's
      // retry/backoff chain (4 retries by default) that made turns take minutes.
      // maxRetries is 0 and the per-call timeout is bounded at 45s for the
      // same reason: quota or timeout errors fail straight over to the
      // existing graceful fallback instead of retrying with backoff.
      const stream = await client.interactions.create(
        {
          model: getModelName(),
          system_instruction: buildSystemInstruction(),
          tools: AI_TOOLS,
          generation_config: { temperature: 0.4, max_output_tokens: 1200 },
          input: inputSteps,
          store: false,
          stream: true,
        },
        { maxRetries: 0, timeout: 45_000 },
      );

      let roundSteps: Step[] = [];
      let streamedText = '';
      for await (const event of stream as AsyncIterable<SSEEvent>) {
        const e = event as unknown as {
          event_type?: string;
          index?: number;
          delta?: { type?: string; text?: string };
          interaction?: { steps?: unknown[]; output_text?: string };
        };
        if (e.event_type === 'step.delta' && e.delta?.type === 'text' && e.delta.text) {
          streamedText += e.delta.text;
          emit?.(e.delta.text);
        } else if (e.event_type === 'interaction.completed' && e.interaction) {
          roundSteps = Array.isArray(e.interaction.steps) ? (e.interaction.steps as Step[]) : [];
          reply = (e.interaction.output_text ?? streamedText ?? '').trim();
        } else if (e.event_type === 'error') {
          throw new Error('Gemini stream reported an error event.');
        }
      }
      if (reply.length === 0 && streamedText.trim().length > 0) reply = streamedText.trim();
      if (roundSteps.length > 0) {
        inputSteps.push(...roundSteps.filter((step) => (step as { type?: string }).type !== 'user_input'));
      }

      const functionCalls = roundSteps.filter(
        (step): step is { type: 'function_call'; id: string; name: string; arguments: Record<string, unknown> } =>
          (step as { type?: string }).type === 'function_call',
      );
      if (functionCalls.length === 0 || round === config.AI_MAX_TOOL_ROUNDS) {
        if (reply.length === 0) reply = streamedText.trim();
        break;
      }

      const toolResults: Step[] = [];
      for (const call of functionCalls) {
        let outcome;
        try {
          outcome = await executeToolCall(call.name, call.arguments ?? {});
        } catch (err) {
          // A missing product must not abort the whole turn.
          if (err instanceof AppError) {
            outcome = { productSlugs: [], result: { error: err.message } };
          } else {
            throw err;
          }
        }
        touchedSlugs.push(...outcome.productSlugs);
        toolResults.push({
          type: 'function_result',
          name: call.name,
          call_id: call.id,
          result: outcome.result,
        } as unknown as Step);
      }
      inputSteps.push(...toolResults);
      // Tool round finished — the model answers next round; a fresh streamed
      // request starts, so reset the streamed accumulator.
      streamedText = '';
    }

    // If the model exhausted its tool rounds without a final answer, build a
    // reply from whatever the tools found instead of failing.
    if (reply.length === 0) {
      reply = 'Here are the closest matches I found in the catalog:';
    }

    const uniqueSlugs = [...new Set(touchedSlugs)].slice(0, 8);
    const productIds = await slugsToIds(uniqueSlugs);
    const chips = await chipsFromProducts(productIds);

    await saveMessage(conversationId, 'assistant', reply, productIds, inputSteps.slice(ownStepCount));
    return { conversationId, reply, products: chips, mode: 'ai' };
  } catch (err) {
    // Log the safe reason server-side; never include the API key or full body.
    const geminiErr = toGeminiUnavailableError(err);
    console.error(`[ai] ${geminiErr.reason}: ${geminiErr.message}`);

    const products = await keywordSearch(message, 6);
    const chips = await chipsFromProducts(products.map((p) => p.id));
    await saveMessage(conversationId, 'assistant', FALLBACK_ERROR_REPLY, products.map((p) => p.id), []);
    return { conversationId, reply: FALLBACK_ERROR_REPLY, products: chips, mode: 'fallback-error' };
  }
}

// ---------------------------------------------------------------------------
// History endpoints (widget persistence)
// ---------------------------------------------------------------------------

function assertConversationAccess(row: ConversationRow, ctx: { userId?: string; sessionId?: string }): void {
  const ownerOk = row.user_id !== null ? row.user_id === ctx.userId : row.session_id === ctx.sessionId;
  if (!ownerOk) throw AppError.forbidden('That conversation belongs to another session.');
}

export async function listConversations(ctx: { userId?: string; sessionId?: string; limit?: number }) {
  const limit = Math.min(30, Math.max(1, ctx.limit ?? 20));
  if (ctx.userId) {
    const result = await query<{ id: string; title: string; updated_at: Date }>(
      `SELECT id, title, updated_at FROM ai_conversations WHERE user_id = $1
       ORDER BY updated_at DESC LIMIT $2`,
      [ctx.userId, limit],
    );
    return result.rows.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updated_at.toISOString() }));
  }
  if (ctx.sessionId) {
    const result = await query<{ id: string; title: string; updated_at: Date }>(
      `SELECT id, title, updated_at FROM ai_conversations
       WHERE session_id = $1 AND user_id IS NULL
       ORDER BY updated_at DESC LIMIT $2`,
      [ctx.sessionId, limit],
    );
    return result.rows.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updated_at.toISOString() }));
  }
  return [];
}

export async function getConversationMessages(conversationId: string, ctx: { userId?: string; sessionId?: string }) {
  const conversation = await query<ConversationRow>(
    `SELECT id, user_id, session_id FROM ai_conversations WHERE id = $1::uuid`,
    [conversationId],
  );
  if (conversation.rows.length === 0) throw AppError.notFound('Conversation not found.');
  assertConversationAccess(conversation.rows[0], ctx);

  const messages = await query<{
    role: 'user' | 'assistant';
    content: string;
    product_ids: string[];
    created_at: Date;
  }>(
    `SELECT role, content, product_ids, created_at FROM ai_messages
     WHERE conversation_id = $1 ORDER BY created_at ASC`,
    [conversationId],
  );
  return messages.rows.map((m) => ({
    role: m.role,
    content: m.content,
    productIds: m.product_ids ?? [],
    createdAt: m.created_at.toISOString(),
  }));
}

export async function deleteConversation(conversationId: string, ctx: { userId?: string; sessionId?: string }): Promise<void> {
  const conversation = await query<ConversationRow>(
    `SELECT id, user_id, session_id FROM ai_conversations WHERE id = $1::uuid`,
    [conversationId],
  );
  if (conversation.rows.length === 0) throw AppError.notFound('Conversation not found.');
  assertConversationAccess(conversation.rows[0], ctx);
  await query(`DELETE FROM ai_conversations WHERE id = $1`, [conversationId]);
}
