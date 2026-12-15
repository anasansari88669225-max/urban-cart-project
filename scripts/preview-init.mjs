// Preview boot script — runs INSIDE the ZCode Sites container (start.sh).
// Boots (or reuses) an embedded PostgreSQL, applies the real Supabase
// migrations, seeds the catalog when empty and creates the demo accounts.
import crypto from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { spawnSync } from 'node:child_process';
import { applyMigrations } from '../server/dist/db/migrate.js';
import { seed } from '../server/dist/db/seed.js';

const BIN = path.resolve('node_modules/@embedded-postgres/linux-x64/native/bin');
const DATA_DIR = process.env.DATA_DIR || '/data';
const PG_DIR = path.join(DATA_DIR, 'pg');
const DATABASE_URL = 'postgresql://postgres@127.0.0.1:5432/postgres';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function run(bin, args, { allowFail = false } = {}) {
  const result = spawnSync(path.join(BIN, bin), args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
  if (result.status !== 0 && !allowFail) {
    console.error(`${bin} failed:`, (result.stderr || result.stdout || '').slice(0, 2000));
    process.exit(1);
  }
  return result;
}

// ---------------------------------------------------------------- database
mkdirSync(DATA_DIR, { recursive: true });

if (!existsSync(path.join(PG_DIR, 'PG_VERSION'))) {
  console.log('[preview-init] initializing postgres cluster…');
  run('initdb', ['-D', PG_DIR, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8']);
}

const status = run('pg_ctl', ['-D', PG_DIR, 'status'], { allowFail: true });
if (status.status !== 0) {
  console.log('[preview-init] starting postgres…');
  run('pg_ctl', ['-w', '-t', '60', '-D', PG_DIR, '-l', path.join(DATA_DIR, 'pg.log'), 'start']);
}

const client = new pg.Client({ connectionString: DATABASE_URL });
for (let attempt = 0; ; attempt += 1) {
  try {
    await client.connect();
    break;
  } catch (err) {
    if (attempt > 120) throw err;
    await sleep(500);
  }
}
console.log('[preview-init] postgres is up.');

// ------------------------------------------------------------ schema + seed
const migrationTable = await client.query(
  `SELECT to_regclass('public.schema_migrations') AS table`,
);
if (!migrationTable.rows[0].table) {
  console.log('[preview-init] applying migrations…');
  await applyMigrations(DATABASE_URL);
}

const products = await client.query(`SELECT count(*)::int AS n FROM products`);
if (products.rows[0].n === 0) {
  console.log('[preview-init] seeding catalog…');
  await seed(DATABASE_URL);
}

// ------------------------------------------------------------ demo accounts
await client.query(`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS password_hash text`);

const DEMO_USERS = [
  { email: 'admin@urbancart.demo', password: 'Admin#12345', name: 'Ava Admin', isAdmin: true },
  { email: 'demo@urbancart.demo', password: 'Demo#12345', name: 'Demo Customer', isAdmin: false },
];

for (const user of DEMO_USERS) {
  const existing = await client.query(`SELECT id FROM auth.users WHERE email = $1`, [user.email]);
  if (existing.rows.length > 0) continue;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = `scrypt:${salt}:${crypto.scryptSync(user.password, salt, 64).toString('hex')}`;
  await client.query(
    `INSERT INTO auth.users (email, password_hash, raw_user_meta_data)
     VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (email) DO NOTHING`,
    [user.email, hash, JSON.stringify({ full_name: user.name })],
  );
  console.log(`[preview-init] demo account ready: ${user.email}`);
}

// The handle_new_user trigger has now created profiles; promote the admin.
await client.query(
  `UPDATE profiles SET is_admin = true WHERE email = 'admin@urbancart.demo' AND is_admin = false`,
);

const summary = await client.query(
  `SELECT (SELECT count(*)::int FROM products) AS products,
          (SELECT count(*)::int FROM profiles) AS profiles`,
);
console.log(
  `[preview-init] done — ${summary.rows[0].products} products, ${summary.rows[0].profiles} profiles.`,
);
await client.end();
