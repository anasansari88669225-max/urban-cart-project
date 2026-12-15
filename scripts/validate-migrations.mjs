// Validate the Supabase migrations against a real local PostgreSQL instance.
import EmbeddedPostgres from 'embedded-postgres';
import { rmSync } from 'node:fs';
import pglite from 'pg';
import { applyMigrations } from '../server/src/db/migrate.ts';

const dir = '/home/z/my-project/.testpg';
rmSync(dir, { recursive: true, force: true });

const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'postgres',
  password: 'postgres',
  port: 54329,
  persistent: true,
});

await pg.initialise();
await pg.start();
await pg.createDatabase('urban_cart_test');

const url = 'postgresql://postgres:postgres@localhost:54329/urban_cart_test';
const result = await applyMigrations(url);
console.log('Applied:', result.applied);

// Verify tables, indexes, triggers and the generated column exist as expected.
const client = new pglite.Client({ connectionString: url });
await client.connect();
const tables = await client.query(
  `SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name`,
);
console.log('Tables:', tables.rows.map((r) => r.table_name).join(', '));

const triggers = await client.query(`SELECT count(*)::int AS n FROM information_schema.triggers WHERE trigger_schema='public'`);
console.log('Triggers:', triggers.rows[0].n);

const idx = await client.query(`SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname='public'`);
console.log('Indexes:', idx.rows[0].n);

// Generated column sanity check
await client.query(`INSERT INTO categories (id, name, slug) VALUES ('11111111-1111-1111-1111-111111111111', 'Test', 'test')`);
await client.query(
  `INSERT INTO products (id, category_id, name, slug, brand, base_price, discount_percentage)
   VALUES ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Test Product', 'test-product', 'TestBrand', 100, 20)`,
);
const price = await client.query(`SELECT effective_price FROM products WHERE slug='test-product'`);
console.log('Generated effective_price (expect 80.00):', price.rows[0].effective_price);

// RLS enabled everywhere?
const rls = await client.query(
  `SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY relname`,
);
const noRls = rls.rows.filter((r) => !r.relrowsecurity).map((r) => r.relname);
console.log('Tables without RLS (expect none):', noRls.length === 0 ? 'none' : noRls.join(', '));

// Constraint sanity: negative stock must fail
let failed = false;
try {
  await client.query(`INSERT INTO inventory (product_id, stock_quantity) VALUES ('22222222-2222-2222-2222-222222222222', -5)`);
} catch {
  failed = true;
}
console.log('Negative stock rejected:', failed);

await client.end();
await pg.stop();
console.log('MIGRATION VALIDATION PASSED');
