import { z } from 'zod';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Load a .env file without overriding variables that are already set in the
 * environment (real environment always wins). Looks in the project root, which
 * is one level above the server workspace, and in the current directory.
 */
function loadEnvFileIfPresent(): void {
  const candidates = [
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env'), // src/… and dist/…
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../.env'),
  ];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
    return; // first existing file wins
  }
}

loadEnvFileIfPresent();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  /** Comma-separated list of allowed browser origins. */
  CLIENT_URL: z.string().default('http://localhost:5173'),

  /** Supabase project URL (used server-side to verify auth tokens). */
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),

  /** Supabase Postgres connection string (privileged, server-side only). */
  DATABASE_URL: z.string().min(1),

  /** Google Gemini — the key stays on the server, always. */
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-4-hydrogen'),

  /**
   * Demo auth (preview deployments only): mounts GoTrue-compatible endpoints
   * on /auth/v1 backed by the local database. Never enable with real Supabase.
   */
  DEMO_AUTH: z.enum(['true', 'false']).default('false'),

  /** Tunables */
  // 45 s hard ceiling per Gemini request; the SDK call in aiService also passes
  // this directly (maxRetries:0) so a quota/timeout error fails fast instead of
  // burning 4 × 45 s of backoff before the graceful fallback kicks in.
  AI_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(45_000),
  // 3 tool rounds covers the realistic search → narrow → answer flow; more
  // rounds were burning extra seconds on turns that never needed them.
  AI_MAX_TOOL_ROUNDS: z.coerce.number().int().min(1).max(10).default(3),
  AI_HISTORY_MESSAGES: z.coerce.number().int().min(2).max(40).default(16),
  AUTH_CACHE_TTL_MS: z.coerce.number().int().min(0).default(60_000),
  DB_POOL_MAX: z.coerce.number().int().min(1).default(10),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  // Do not print values — env contains secrets.
  console.error(`Invalid environment configuration:\n${issues}`);
  console.error('Copy .env.example to .env and fill in your Supabase credentials.');
  process.exit(1);
}

export const config = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  demoAuth: parsed.data.DEMO_AUTH === 'true',
  allowedOrigins: parsed.data.CLIENT_URL.split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
  geminiEnabled: parsed.data.GEMINI_API_KEY.length > 0,
};

export type AppConfig = typeof config;
