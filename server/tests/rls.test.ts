import pg from 'pg';
import { query } from '../src/db/pool.js';
import { asAdmin, asAlice, asGuest } from './harness';

const TEST_DATABASE_URL = 'postgresql://postgres:postgres@localhost:54330/urban_cart_test';

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL, max: 4 });

afterAll(async () => {
  await pool.end();
});

/**
 * RLS tests run the SAME migration SQL as production against a real Postgres,
 * then exercise policies exactly like PostgREST would: SET ROLE + a JWT claims
 * variable. The setting must be session-scoped (is_local = false) so it
 * survives across statements; it is reset in the finally block.
 */
async function asRole(
  role: 'anon' | 'authenticated',
  claims: Record<string, unknown>,
  fn: (client: pg.PoolClient) => Promise<void>,
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`SET ROLE ${role}`);
    await client.query(`SELECT set_config('request.jwt.claims', $1, false)`, [
      JSON.stringify({ ...claims, role }),
    ]);
    await fn(client);
  } finally {
    await client.query('RESET request.jwt.claims');
    await client.query('RESET ROLE');
    client.release();
  }
}

describe('Row Level Security', () => {
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    const users = await query<{ id: string; email: string }>(
      `SELECT id, email FROM profiles WHERE email IN ('alice@urbancart.test', 'bob@urbancart.test')`,
    );
    aliceId = users.rows.find((u) => u.email.includes('alice'))!.id;
    bobId = users.rows.find((u) => u.email.includes('bob'))!.id;
  });

  it('anon can read active products but nothing private', async () => {
      await asRole('anon', {}, async (c) => {
        const products = await c.query(`SELECT count(*)::int AS n FROM products WHERE is_active`);
        expect(products.rows[0].n).toBe(31);

        // Carts exist in the table (other tests created them) but anon sees none.
        const carts = await c.query(`SELECT count(*)::int AS n FROM carts`);
        expect(carts.rows[0].n).toBe(0);

        const orders = await c.query(`SELECT count(*)::int AS n FROM orders`);
        expect(orders.rows[0].n).toBe(0);

        const profiles = await c.query(`SELECT count(*)::int AS n FROM profiles`);
        expect(profiles.rows[0].n).toBe(0);

        const subscribers = await c.query(`SELECT count(*)::int AS n FROM newsletter_subscribers`);
        expect(subscribers.rows[0].n).toBe(0);

        const contact = await c.query(`SELECT count(*)::int AS n FROM contact_messages`);
        expect(contact.rows[0].n).toBe(0);
      });
  });

  it('authenticated users see only their own cart', async () => {
      await asRole('authenticated', { sub: aliceId }, async (c) => {
        const carts = await c.query(`SELECT user_id FROM carts`);
        expect(carts.rows.length).toBeGreaterThan(0);
        for (const row of carts.rows) {
          expect(row.user_id).toBe(aliceId);
        }
        // Alice cannot even select Bob's cart directly.
        const bobs = await c.query(`SELECT count(*)::int AS n FROM carts WHERE user_id = $1`, [bobId]);
        expect(bobs.rows[0].n).toBe(0);
      });
  });

  it('authenticated users see only their own orders', async () => {
      await asRole('authenticated', { sub: bobId }, async (c) => {
        // Bob may have his own orders (created by the cart journey suite) —
        // the RLS property is that ONLY his own rows are ever visible.
        const orders = await c.query<{ user_id: string }>(`SELECT user_id FROM orders`);
        expect(orders.rows.length).toBeGreaterThanOrEqual(1);
        for (const row of orders.rows) {
          expect(row.user_id).toBe(bobId);
        }
        const aliceOrders = await c.query<{ id: string }>(
          `SELECT id FROM orders WHERE user_id = $1`,
          [aliceId],
        );
        expect(aliceOrders.rows.length).toBe(0);
      });
  });

  it('admin users can read orders and manage products', async () => {
    const adminId = (
      await query<{ id: string }>(`SELECT id FROM profiles WHERE email = 'admin@urbancart.test'`)
    ).rows[0].id;
      await asRole('authenticated', { sub: adminId }, async (c) => {
        const orders = await c.query(`SELECT count(*)::int AS n FROM orders`);
        expect(orders.rows[0].n).toBeGreaterThanOrEqual(1);

        // Admin write path: create + delete a category.
        const created = await c.query(
          `INSERT INTO categories (name, slug, position) VALUES ('RLS Test', 'rls-test', 99) RETURNING id`,
        );
        await c.query(`DELETE FROM categories WHERE id = $1`, [created.rows[0].id]);
      });
  });

  it('customers cannot escalate themselves to admin (trigger guard)', async () => {
      await expect(
        asRole('authenticated', { sub: aliceId }, async (c) => {
          await c.query(`UPDATE profiles SET is_admin = true WHERE id = $1`, [aliceId]);
        }),
      ).rejects.toThrow(/administrator/i);
  });

  it('customers cannot write products, inventory or orders', async () => {
    await expect(
      asRole('authenticated', { sub: aliceId }, async (c) => {
        await c.query(
          `INSERT INTO products (name, slug, brand, category_id) VALUES ('Hack', 'hack', 'Hack', (SELECT id FROM categories LIMIT 1))`,
        );
      }),
    ).rejects.toThrow();

    // UPDATEs without a matching policy silently affect zero rows.
    await asRole('authenticated', { sub: aliceId }, async (c) => {
      const inventory = await c.query(`UPDATE inventory SET stock_quantity = 0`);
      expect(inventory.rowCount).toBe(0);
      const orders = await c.query(`UPDATE orders SET status = 'delivered'`);
      expect(orders.rowCount).toBe(0);
      const products = await c.query(`UPDATE products SET base_price = 1`);
      expect(products.rowCount).toBe(0);
    });
  });});

describe('Admin API authorization (HTTP layer)', () => {
  it('rejects customers from admin endpoints', async () => {
    const res = await asAlice().get('/api/admin/overview');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects invalid bearer tokens', async () => {
    const res = await asGuest().get('/api/cart').set('Authorization', 'Bearer garbage-token');
    expect(res.status).toBe(401);
  });

  it('rejects unknown-user tokens', async () => {
    const res = await asGuest()
      .get('/api/cart')
      .set('Authorization', 'Bearer test-token-99999999-9999-4999-8999-999999999999');
    expect(res.status).toBe(401);
  });
});
