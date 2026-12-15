/**
 * Runs before every test file. Environment is set BEFORE the app modules are
 * imported (they read env at import time), so tests never accidentally hit a
 * real Supabase project or a developer's .env.
 */
process.env.NODE_ENV = 'test';
process.env.PORT = '4599';
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:54330/urban_cart_test';
// A stub auth server is started by the global setup on this port.
process.env.SUPABASE_URL = 'http://localhost:4598';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
// No Gemini key in tests: the AI service runs in its keyword fallback mode,
// which is exactly what a fresh deployment without a key looks like.
process.env.GEMINI_API_KEY = '';
process.env.GEMINI_MODEL = 'gemini-4-hydrogen';
process.env.AUTH_CACHE_TTL_MS = '0';

export {};
