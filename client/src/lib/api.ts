import { supabase } from './supabase';
import type { ApiErrorShape } from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Skip attaching the auth token (public calls). */
  anonymous?: boolean;
}

/**
 * Thin fetch wrapper for the Express API. Unwraps the { success, data }
 * envelope, attaches the Supabase access token when a session exists and
 * turns API errors into typed ApiError instances.
 */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (!options.anonymous) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    // In production VITE_API_URL points to the deployed server URL.
    // In local dev it is unset, so the Vite proxy handles /api/* as before.
    const apiBase = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
    response = await fetch(`${apiBase}/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Is it running?');
  }

  let payload: { success?: boolean; data?: T; error?: ApiErrorShape } = {};
  try {
    payload = await response.json();
  } catch {
    /* non-JSON error page */
  }

  if (!response.ok || payload.success !== true) {
    throw new ApiError(
      response.status,
      payload.error?.code ?? 'UNKNOWN',
      payload.error?.message ?? `Request failed (${response.status})`,
      payload.error?.details,
    );
  }
  return payload.data as T;
}

/** Build a query string, skipping empty values. */
export function qs(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '' || value === false) continue;
    search.set(key, String(value));
  }
  const s = search.toString();
  return s ? `?${s}` : '';
}
