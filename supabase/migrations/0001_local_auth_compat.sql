-- =============================================================================
-- Urban Cart - Migration 0001: Local auth compatibility shim
-- -----------------------------------------------------------------------------
-- On Supabase this file is a NO-OP: the `auth` schema, auth.users table and
-- auth.uid() already exist. It only activates when the schema is applied to a
-- plain PostgreSQL instance (used by the automated test suite, which runs the
-- exact same migrations locally).
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    CREATE SCHEMA auth;

    -- Minimal stand-in for Supabase's auth.users
    CREATE TABLE auth.users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text UNIQUE,
      raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    -- Minimal stand-ins for Supabase's auth helper functions
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS
      'SELECT (nullif(current_setting(''request.jwt.claims'', true), '''')::json ->> ''sub'')::uuid'
    $fn$;

    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb
      LANGUAGE sql STABLE AS
      'SELECT COALESCE(nullif(current_setting(''request.jwt.claims'', true), '''')::jsonb, ''{}''::jsonb)'
    $fn$;
  END IF;
END
$$;

-- Trigram support accelerates ILIKE catalog search (Supabase supports this;
-- if unavailable the application still works, the index is optional).
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_trgm unavailable, skipping trigram index (%).', SQLERRM;
END
$$;

-- -----------------------------------------------------------------------------
-- Local parity with Supabase's built-in roles and default grants.
-- On Supabase these roles/grants already exist and this block is skipped.
-- Locally it lets RLS policies be exercised exactly as in production
-- (SET ROLE authenticated + request.jwt.claims).
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;

    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
  END IF;
END
$$;

-- schema_migrations is created by the migration runner itself; lock it down
-- too (no policies; only privileged connections may read or write it).
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
