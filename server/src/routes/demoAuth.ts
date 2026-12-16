import { Router } from 'express';
import crypto from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { validate } from '../middleware/validate.js';

/**
 * Demo authentication for PREVIEW DEPLOYMENTS ONLY (DEMO_AUTH=true).
 *
 * On a real deployment, Supabase Auth handles accounts and this router never
 * mounts. On a self-contained preview (embedded PostgreSQL, no Supabase
 * project), it implements the small part of the Supabase Auth (GoTrue) REST
 * contract the client uses — token, signup, user, logout — backed by the
 * local auth.users table, so the storefront runs unmodified: sign-up,
 * sign-in, sessions, admin access, everything. Passwords are hashed with
 * node:crypto scrypt; tokens are opaque session rows.
 *
 * It is intentionally a demo: no email verification, no password reset,
 * no OAuth. Data resets when the preview container restarts.
 */
export const demoAuthRouter = Router();

const THIRTY_DAYS_S = 30 * 24 * 60 * 60;
const THIRTY_DAYS_MS = THIRTY_DAYS_S * 1000;

const demoAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a moment.' } },
});
demoAuthRouter.use(demoAuthLimiter);

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [scheme, salt, hash] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(hash, 'hex'));
}

interface DemoUserRow {
  id: string;
  email: string;
  password_hash: string | null;
  raw_user_meta_data: Record<string, unknown> | null;
  created_at: Date;
}

function userPayload(row: DemoUserRow, lastSignIn: Date): Record<string, unknown> {
  return {
    id: row.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: row.email,
    phone: '',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: row.raw_user_meta_data ?? {},
    identities: [],
    confirmed_at: row.created_at.toISOString(),
    email_confirmed_at: row.created_at.toISOString(),
    confirmed: true,
    created_at: row.created_at.toISOString(),
    last_sign_in_at: lastSignIn.toISOString(),
  };
}

async function ensureSchema(): Promise<void> {
  // Idempotent demo-only schema additions (never touched on real Supabase).
  await query(`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS password_hash text`);
  await query(`
    CREATE TABLE IF NOT EXISTS auth.sessions (
      token text PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
}

let schemaReady = false;
async function ready(): Promise<void> {
  if (!schemaReady) {
    await ensureSchema();
    schemaReady = true;
  }
}

function tokenResponse(row: DemoUserRow, lastSignIn: Date): Record<string, unknown> {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + THIRTY_DAYS_MS);
  const expiresAtEpoch = Math.floor(expiresAt.getTime() / 1000);
  // NOTE: callers persist the session row before responding.
  return {
    access_token: token,
    token_type: 'bearer',
    expires_in: THIRTY_DAYS_S,
    expires_at: expiresAtEpoch,
    refresh_token: token,
    user: userPayload(row, lastSignIn),
  };
}

function goTrueError(res: import('express').Response, status: number, code: string, description: string): void {
  res.status(status).json({ error: code, error_description: description, msg: description });
}

async function loadUserByEmail(email: string): Promise<DemoUserRow | null> {
  const result = await query<DemoUserRow>(
    `SELECT id, email, password_hash, raw_user_meta_data, created_at
     FROM auth.users WHERE email = $1`,
    [email.toLowerCase()],
  );
  return result.rows[0] ?? null;
}

async function loadUserById(id: string): Promise<DemoUserRow | null> {
  const result = await query<DemoUserRow>(
    `SELECT id, email, password_hash, raw_user_meta_data, created_at FROM auth.users WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

function tokenFromRequest(req: import('express').Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/** POST /auth/v1/token?grant_type=password — email + password sign-in. */
const passwordGrantSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

demoAuthRouter.post('/token', validate(passwordGrantSchema, 'body'), async (req, res, next) => {
  if (req.query.grant_type === 'refresh_token') return next(); // handled below
  await ready();
  const body = req.validated!.body as z.infer<typeof passwordGrantSchema>;

  const user = await loadUserByEmail(body.email);
  if (!user || !verifyPassword(body.password, user.password_hash)) {
    return goTrueError(res, 400, 'invalid_grant', 'Invalid login credentials');
  }

  const payload = tokenResponse(user, new Date());
  // Ensure the session row is written before responding.
  await query(
    `INSERT INTO auth.sessions (token, user_id, expires_at) VALUES ($1, $2, $3)`,
    [payload.access_token as string, user.id, new Date((payload.expires_at as number) * 1000)],
  );
  res.json(payload);
});

/** POST /auth/v1/token?grant_type=refresh_token — refresh (demo tokens are long-lived). */
demoAuthRouter.post('/token', async (req, res, next) => {
  if (req.query.grant_type !== 'refresh_token') return next();
  await ready();
  const token = tokenFromRequest(req)
    ?? (typeof req.body?.refresh_token === 'string' ? req.body.refresh_token : null);
  if (!token) return goTrueError(res, 400, 'invalid_grant', 'Invalid refresh token');

  const session = await query<{ user_id: string }>(
    `SELECT user_id FROM auth.sessions WHERE token = $1 AND expires_at > now()`,
    [token],
  );
  const user = session.rows[0] ? await loadUserById(session.rows[0].user_id) : null;
  if (!user) return goTrueError(res, 400, 'invalid_grant', 'Invalid refresh token');

  const payload = tokenResponse(user, new Date());
  await query(
    `INSERT INTO auth.sessions (token, user_id, expires_at) VALUES ($1, $2, $3)`,
    [payload.access_token as string, user.id, new Date((payload.expires_at as number) * 1000)],
  );
  await query(`DELETE FROM auth.sessions WHERE token = $1`, [token]);
  res.json(payload);
});

/** POST /auth/v1/signup — create an account (email confirmation auto-on for the demo). */
const signUpSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(200),
  data: z.record(z.string(), z.unknown()).optional(),
});

demoAuthRouter.post('/signup', validate(signUpSchema, 'body'), async (req, res) => {
  await ready();
  const body = req.validated!.body as z.infer<typeof signUpSchema>;
  const email = body.email.toLowerCase();

  const existing = await loadUserByEmail(email);
  if (existing) {
    // Match Supabase's behaviour: a duplicate signup still succeeds without a
    // session, so the UI does not leak account existence.
    return res.json({ user: null, session: null, ...userPayload(existing, existing.created_at) });
  }

  let userId: string;
  try {
    const inserted = await query<{ id: string }>(
      `INSERT INTO auth.users (email, password_hash, raw_user_meta_data)
       VALUES ($1, $2, $3::jsonb)
       RETURNING id`,
      [email, hashPassword(body.password), JSON.stringify(body.data ?? {})],
    );
    userId = inserted.rows[0].id;
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      return goTrueError(res, 400, 'user_already_exists', 'A user with this email already exists.');
    }
    throw err;
  }

  const user = await loadUserById(userId);
  if (!user) throw new Error('Signup failed unexpectedly.');
  const payload = tokenResponse(user, user.created_at);
  await query(
    `INSERT INTO auth.sessions (token, user_id, expires_at) VALUES ($1, $2, $3)`,
    [payload.access_token as string, userId, new Date((payload.expires_at as number) * 1000)],
  );
  res.json(payload);
});

/** GET /auth/v1/user — current user for a Bearer token (used by the API's auth middleware). */
demoAuthRouter.get('/user', async (req, res) => {
  await ready();
  const token = tokenFromRequest(req);
  if (!token) return goTrueError(res, 401, 'bad_jwt', 'No authorization header');

  const session = await query<{ user_id: string; expires_at: Date }>(
    `SELECT user_id, expires_at FROM auth.sessions WHERE token = $1`,
    [token],
  );
  const row = session.rows[0];
  if (!row || row.expires_at.getTime() < Date.now()) {
    return goTrueError(res, 401, 'bad_jwt', 'Invalid token');
  }
  const user = await loadUserById(row.user_id);
  if (!user) return goTrueError(res, 401, 'bad_jwt', 'User no longer exists');
  res.json(userPayload(user, new Date()));
});

/** POST /auth/v1/logout — drop the session. */
demoAuthRouter.post('/logout', async (req, res) => {
  await ready();
  const token = tokenFromRequest(req);
  if (token) await query(`DELETE FROM auth.sessions WHERE token = $1`, [token]);
  res.status(204).end();
});
