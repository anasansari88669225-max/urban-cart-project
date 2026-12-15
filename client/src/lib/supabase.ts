import { createClient } from '@supabase/supabase-js';

const configuredUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// VITE_SUPABASE_URL=self → use this page's own origin. Used by self-contained
// preview deployments where the API serves a demo Supabase-compatible auth
// endpoint on the same origin.
const url =
  configuredUrl === 'self'
    ? window.location.origin
    : (configuredUrl || undefined);

if (!url || !anonKey) {
  // Fail loudly but only in the browser console — no secrets involved.
  console.error(
    'Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill them in.',
  );
}

/**
 * Supabase client used ONLY for authentication (sign up / sign in / session).
 * All business data flows through the Express API. The anon key is public by
 * design; row-level security protects the data.
 */
export const supabase = createClient(
  url ?? 'https://placeholder.supabase.co',
  anonKey ?? 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
