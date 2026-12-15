import { rmSync } from 'node:fs';
import http from 'node:http';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { applyMigrations } from '../src/db/migrate.js';
import { seed } from '../src/db/seed.js';

const DATA_DIR = '/home/z/my-project/.testpg';
const PORT = 54330;
const DATABASE_URL = `postgresql://postgres:postgres@localhost:${PORT}/urban_cart_test`;
const AUTH_STUB_PORT = 4598;

/** Test identities (auth.users stub rows; profiles are created by the trigger). */
export const TEST_USERS = {
  admin: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@urbancart.test',
    name: 'Ava Admin',
  },
  alice: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'alice@urbancart.test',
    name: 'Alice Customer',
  },
  bob: {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'bob@urbancart.test',
    name: 'Bob Buyer',
  },
} as const;

let authStub: http.Server | null = null;

/**
 * Stub of the Supabase Auth REST endpoint used by supabase-js `getUser`.
 * Tokens look like `test-token-<uuid>`; anything else is rejected.
 */
function startAuthStub(): Promise<http.Server> {
  const server = http.createServer((req, res) => {
    if (!req.url?.startsWith('/auth/v1/user')) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not found' }));
      return;
    }
    const header = req.headers.authorization ?? '';
    const match = /^Bearer test-token-([0-9a-f-]{36})$/.exec(header);
    if (!match) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 401, msg: 'Invalid token' }));
      return;
    }
    const user = Object.values(TEST_USERS).find((u) => u.id === match[1]);
    if (!user) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 401, msg: 'Unknown user' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        id: user.id,
        email: user.email,
        aud: 'authenticated',
        role: 'authenticated',
        app_metadata: { provider: 'email', providers: ['email'] },
        user_metadata: { full_name: user.name },
        created_at: new Date().toISOString(),
      }),
    );
  });
  return new Promise((resolve) => server.listen(AUTH_STUB_PORT, () => resolve(server)));
}

export function tokenFor(userId: string): string {
  return `test-token-${userId}`;
}

export default async function setup(): Promise<() => Promise<void>> {
  rmSync(DATA_DIR, { recursive: true, force: true });

  const embedded = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: false,
    // Force UTF-8 encoding so Unicode characters in catalog data and SQL
    // comments are accepted regardless of the host's Windows locale (WIN1252).
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });

  console.log('[global-setup] starting embedded postgres…');
  await embedded.initialise();
  await embedded.start();
  await embedded.createDatabase('urban_cart_test');

  console.log('[global-setup] applying migrations…');
  const migrations = await applyMigrations(DATABASE_URL);

  console.log('[global-setup] seeding catalog…');
  const seeded = await seed(DATABASE_URL);

  // Create the test identities. The handle_new_user trigger must create their
  // profile rows automatically — this doubles as a trigger test.
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  for (const user of Object.values(TEST_USERS)) {
    await client.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data)
       VALUES ($1, $2, $3::jsonb)`,
      [user.id, user.email, JSON.stringify({ full_name: user.name })],
    );
  }
  const adminCheck = await client.query<{ count: string }>(
    `SELECT count(*)::text AS count FROM profiles WHERE id = $1 AND full_name = $2`,
    [TEST_USERS.admin.id, TEST_USERS.admin.name],
  );
  if (adminCheck.rows[0].count !== '1') {
    throw new Error('handle_new_user trigger did not create profiles for test users');
  }
  await client.query(`UPDATE profiles SET is_admin = true WHERE id = $1`, [TEST_USERS.admin.id]);
  await client.end();

  console.log(
    `[global-setup] ready — ${migrations.applied.length} migrations, ` +
      `${seeded.products} products, ${seeded.reviews} reviews.`,
  );

  authStub = await startAuthStub();
  console.log(`[global-setup] auth stub listening on :${AUTH_STUB_PORT}`);

  return async () => {
    await new Promise<void>((resolve) => {
      authStub?.close(() => resolve());
    });
    await embedded.stop();
    rmSync(DATA_DIR, { recursive: true, force: true });
    console.log('[global-setup] torn down.');
  };
}
