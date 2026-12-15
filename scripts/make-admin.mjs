// Promote (or demote) an Urban Cart account to administrator.
// Usage:  npm run make-admin -- you@example.com
//         npm run make-admin -- you@example.com --revoke
//
// The account must have signed in at least once (a profile row exists).
import pg from 'pg';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Usage: npm run make-admin -- you@example.com [--revoke]');
  process.exit(1);
}
const revoke = process.argv.includes('--revoke');

// Load the root .env if present (real environment wins).
const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set. Configure .env first (see .env.example).');
  process.exit(1);
}

const host = (() => {
  try {
    return new URL(databaseUrl.replace(/^postgres:\/\//, 'http://')).hostname;
  } catch {
    return '';
  }
})();

const client = new pg.Client({
  connectionString: databaseUrl,
  ssl: ['localhost', '127.0.0.1', '::1', ''].includes(host) ? false : { rejectUnauthorized: false },
});

await client.connect();
const result = await client.query(
  `UPDATE profiles SET is_admin = $2 WHERE email = $1 RETURNING email, full_name, is_admin`,
  [email, !revoke],
);

if (result.rows.length === 0) {
  console.error(`No account found for ${email}.`);
  console.error('The person must sign in to the app at least once before they can be promoted.');
  await client.end();
  process.exit(1);
}

const row = result.rows[0];
console.log(
  `✔ ${row.email} (${row.full_name ?? 'no name'}) is ${row.is_admin ? 'now an administrator' : 'no longer an administrator'}.`,
);
await client.end();
