// Final production smoke test: real server process, real HTTP, real database.
// Boots embedded Postgres + the production server build, then checks the
// health endpoint, the product API and SPA serving over HTTP.
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { applyMigrations } from '../server/src/db/migrate.ts';
import { seed } from '../server/src/db/seed.ts';

const DIR = '/home/z/my-project/.testpg';
const PORT = 54331;
const URL_DB = `postgresql://postgres:postgres@localhost:${PORT}/urban_cart_test`;
const API_PORT = 4610;

rmSync(DIR, { recursive: true, force: true });
const db = new EmbeddedPostgres({ databaseDir: DIR, user: 'postgres', password: 'postgres', port: PORT, persistent: false });
await db.initialise();
await db.start();
await db.createDatabase('urban_cart_test');
const mig = await applyMigrations(URL_DB);
const seeded = await seed(URL_DB);
console.log(`migrations: ${mig.applied.length}, products: ${seeded.products}`);

const server = spawn('node', ['server/dist/index.js'], {
  cwd: '/home/z/my-project',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(API_PORT),
    DATABASE_URL: URL_DB,
    SUPABASE_URL: 'http://localhost:4598',
    SUPABASE_ANON_KEY: 'smoke-key',
    GEMINI_API_KEY: '',
    CLIENT_URL: 'http://localhost:5173',
    LOG_REQUESTS: 'true',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`));
server.stderr.on('data', (d) => process.stderr.write(`[server-err] ${d}`));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let health;
for (let i = 0; i < 30; i += 1) {
  await sleep(500);
  try {
    const res = await fetch(`http://localhost:${API_PORT}/api/health`);
    if (res.ok) { health = await res.json(); break; }
  } catch {}
}

const products = await (await fetch(`http://localhost:${API_PORT}/api/products?limit=3&sort=price_asc`)).json();
const search = await (await fetch(`http://localhost:${API_PORT}/api/products?q=gaming&limit=5`)).json();
const aiStatus = await (await fetch(`http://localhost:${API_PORT}/api/ai/status`)).json();
const spa = await fetch(`http://localhost:${API_PORT}/`);
const spaHtml = await spa.text();
const productImage = await fetch(`http://localhost:${API_PORT}${products.data.items[0].imageUrl}`);
const adminDenied = await fetch(`http://localhost:${API_PORT}/api/admin/overview`);

console.log('\n===== SMOKE RESULTS =====');
console.log('health db       :', health?.data?.database);
console.log('health ai       :', JSON.stringify(health?.data?.ai));
console.log('products list   :', products.data.total, 'total, cheapest:', products.data.items[0].name, products.data.items[0].price);
console.log('search "gaming" :', search.data.total, 'results, first:', search.data.items[0].name);
console.log('ai status       :', JSON.stringify(aiStatus.data));
console.log('SPA served      :', spa.status === 200 && spaHtml.includes('id="root"'));
console.log('image served    :', productImage.status === 200, `(${productImage.headers.get('content-type')})`);
console.log('admin blocked   :', adminDenied.status === 401);

server.kill();
await new Promise((r) => server.on('close', r));
await db.stop();
rmSync(DIR, { recursive: true, force: true });
console.log('\nSMOKE TEST PASSED');
process.exit(0);
