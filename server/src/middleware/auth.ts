import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { AppError } from '../utils/AppError.js';
import { query } from '../db/pool.js';

export interface AuthedUser {
  id: string;
  email: string;
  fullName: string | null;
  isAdmin: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

/**
 * Supabase Auth is the identity provider. The browser talks to it directly
 * (sign up / sign in) and sends us the resulting access token; we verify it
 * against Supabase on the server. Verified tokens are cached briefly to keep
 * request latency low.
 */
const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

interface CachedIdentity {
  id: string;
  email: string | null;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedIdentity>();

export async function verifyAccessToken(token: string): Promise<{ id: string; email: string | null } | null> {
  const cacheKey = crypto.createHash('sha256').update(token).digest('hex');
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { id: cached.id, email: cached.email };
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;

  const identity: CachedIdentity = {
    id: data.user.id,
    email: data.user.email ?? null,
    expiresAt: Date.now() + config.AUTH_CACHE_TTL_MS,
  };
  if (tokenCache.size > 5000) tokenCache.clear();
  tokenCache.set(cacheKey, identity);
  return { id: identity.id, email: identity.email };
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  is_admin: boolean;
}

async function loadOrCreateProfile(userId: string, email: string | null): Promise<ProfileRow> {
  const existing = await query<ProfileRow>(
    `SELECT id, email, full_name, is_admin FROM profiles WHERE id = $1`,
    [userId],
  );
  if (existing.rows.length > 0) return existing.rows[0];

  // The handle_new_user trigger normally creates this row at signup. If it is
  // missing (e.g. trigger created after the user), self-heal defensively.
  const inserted = await query<ProfileRow>(
    `INSERT INTO profiles (id, email, full_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO NOTHING
     RETURNING id, email, full_name, is_admin`,
    [userId, email ?? `${userId}@unknown.local`, null],
  );
  if (inserted.rows.length > 0) return inserted.rows[0];
  return { id: userId, email: email ?? '', full_name: null, is_admin: false };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

async function resolveUser(req: Request): Promise<AuthedUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  const identity = await verifyAccessToken(token);
  if (!identity) return null;

  const profile = await loadOrCreateProfile(identity.id, identity.email);
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    isAdmin: profile.is_admin,
  };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await resolveUser(req);
    if (!user) return next(AppError.unauthorized());
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    req.user = (await resolveUser(req)) ?? undefined;
    next();
  } catch {
    // An invalid token must not break public endpoints.
    req.user = undefined;
    next();
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) return next(AppError.unauthorized());
  if (!req.user.isAdmin) return next(AppError.forbidden('Administrator access is required.'));
  next();
}
