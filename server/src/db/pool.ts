import pg from 'pg';
import { config } from '../config.js';

export type Queryable = pg.PoolClient | pg.Pool;

const { Pool } = pg;

/**
 * Supabase (and any hosted Postgres) requires TLS while local development
 * databases do not. We enable SSL with a lenient certificate check for remote
 * hosts only.
 */
export function sslForConnectionString(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  const host = (() => {
    try {
      return new URL(connectionString.replace(/^postgres:\/\//, 'http://')).hostname;
    } catch {
      return '';
    }
  })();
  const isLocal = ['localhost', '127.0.0.1', '::1', ''].includes(host);
  return isLocal ? false : { rejectUnauthorized: false };
}

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: config.DB_POOL_MAX,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: sslForConnectionString(config.DATABASE_URL),
    });
    pool.on('error', (err) => {
      console.error('[db] idle client error:', err.message);
    });
  }
  return pool;
}

export function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  params: readonly unknown[] = [],
): Promise<pg.QueryResult<T>> {
  return getPool().query<T>(sql, params as unknown[]);
}

/**
 * Run a function inside a transaction. All statements inside `fn` use the same
 * client; on any thrown error the transaction rolls back.
 */
export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* connection already broken */
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Map a Postgres numeric (returned by pg as a string, e.g. "249.00") to a JS
 * number. Currency is stored as numeric in Postgres and handled as cents in
 * application code, so values never accumulate float drift.
 */
export function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number' ? value : parseFloat(value);
}
