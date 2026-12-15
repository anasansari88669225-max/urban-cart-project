import { GoogleGenAI, ApiError } from '@google/genai';
import { config } from '../../config.js';

/**
 * Thin wrapper around the official Google GenAI SDK (@google/genai).
 * - The API key is read from the environment on the server only.
 * - The model is configurable through GEMINI_MODEL (default gemini-4-hydrogen,
 *   the current general-purpose model recommended by Google's docs).
 * - Every request has a hard HTTP timeout (httpOptions.timeout), so a hanging
 *   Gemini call can never hang an HTTP request to this API.
 */

let client: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  if (!config.geminiEnabled) return null;
  if (!client) {
    client = new GoogleGenAI({
      apiKey: config.GEMINI_API_KEY,
      httpOptions: { timeout: config.AI_TIMEOUT_MS },
    });
  }
  return client;
}

export function getModelName(): string {
  return config.GEMINI_MODEL;
}

export class GeminiUnavailableError extends Error {
  constructor(
    message: string,
    public readonly reason: 'quota' | 'auth' | 'timeout' | 'server' | 'unknown',
  ) {
    super(message);
    this.name = 'GeminiUnavailableError';
  }
}

/** Map SDK/API errors to a safe, user-facing reason without leaking details. */
export function toGeminiUnavailableError(err: unknown): GeminiUnavailableError {
  if (err instanceof GeminiUnavailableError) return err;

  const apiErr = err as ApiError & { status?: number; code?: number | string };
  const status = typeof apiErr?.status === 'number' ? apiErr.status : Number(apiErr?.code);

  if (err instanceof Error && /timeout|timed out|aborted/i.test(err.message)) {
    return new GeminiUnavailableError('The AI service timed out.', 'timeout');
  }
  if (status === 429) {
    return new GeminiUnavailableError('The AI service quota has been exhausted for now.', 'quota');
  }
  if (status === 401 || status === 403 || status === 400) {
    // 400 is usually a rejected key or invalid model id.
    return new GeminiUnavailableError('The AI service rejected the request (check the API key and model).', 'auth');
  }
  if (status >= 500) {
    return new GeminiUnavailableError('The AI service is temporarily unavailable.', 'server');
  }
  return new GeminiUnavailableError('Unexpected error talking to the AI service.', 'unknown');
}
