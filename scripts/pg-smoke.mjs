// Smoke test: can embedded-postgres initialise, start and run SQL?
import EmbeddedPostgres from 'embedded-postgres';
import { rmSync } from 'node:fs';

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

const client = pg.getPgClient();
await client.connect();
const { rows } = await client.query('SELECT version(), current_user');
console.log('POSTGRES OK:', rows[0].current_user);
const ext = await client.query('SELECT count(*)::int AS n FROM pg_available_extensions WHERE name = $1', ['pg_trgm']);
console.log('pg_trgm available:', ext.rows[0].n === 1);
await client.end();
await pg.stop();
console.log('SMOKE TEST PASSED');
