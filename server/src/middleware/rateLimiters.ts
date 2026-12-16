import { rateLimit } from 'express-rate-limit';

function jsonMessage(code: string, message: string) {
  return { success: false as const, error: { code, message } };
}

/** Global safety net for the whole API surface. */
export const apiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: jsonMessage('RATE_LIMITED', 'Too many requests. Please slow down and try again shortly.'),
});

/** AI chat is metered separately (and more tightly) because it costs money. */
export const aiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: jsonMessage('RATE_LIMITED', 'You are sending messages to the assistant too quickly. Please wait a moment.'),
});

/** Public contact form. */
export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: jsonMessage('RATE_LIMITED', 'You have sent several messages already. Please try again later.'),
});

/** Newsletter signups. */
export const newsletterLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: jsonMessage('RATE_LIMITED', 'Too many signup attempts. Please try again later.'),
});
