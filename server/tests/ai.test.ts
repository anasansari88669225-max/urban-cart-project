import { query } from '../src/db/pool.js';
import { executeToolCall, slugsToIds } from '../src/services/ai/tools.js';
import { asAdmin, asAlice, asGuest } from './harness';

const SESSION_A = 'sess-aaaaaaaaaa';
const SESSION_B = 'sess-bbbbbbbbbb';

async function getProductId(slug: string): Promise<string> {
  const res = await query<{ id: string }>(`SELECT id FROM products WHERE slug = $1`, [slug]);
  return res.rows[0].id;
}

describe('AI shopping assistant', () => {
  it('reports its status honestly when no API key is set', async () => {
    const res = await asGuest().get('/api/ai/status');
    expect(res.status).toBe(200);
    expect(res.body.data.aiEnabled).toBe(false);
    expect(res.body.data.model).toBeNull();
  });

  it('answers guest chats in keyword fallback mode and returns real products', async () => {
    const res = await asGuest().post('/api/ai/chat', {
      message: 'I need headphones for gaming under 100 dollars',
      sessionId: SESSION_A,
    });
    expect(res.status).toBe(201);
    const data = res.body.data;
    expect(data.mode).toBe('fallback-no-key');
    expect(data.conversationId).toBeTruthy();
    expect(data.reply).toContain('Gemini API key');
    // The fallback still returns REAL catalog rows, not invented products.
    expect(data.products.length).toBeGreaterThan(0);
    for (const product of data.products) {
      expect(typeof product.price).toBe('number');
      expect(product.imageUrl).toBeTruthy();
    }
  });

  it('persists conversations and enforces session ownership', async () => {
    const first = await asGuest().post('/api/ai/chat', {
      message: 'show me smartwatches',
      sessionId: SESSION_A,
    });
    const conversationId = first.body.data.conversationId;

    const history = await asGuest().get(
      `/api/ai/conversations/${conversationId}?sessionId=${SESSION_A}`,
    );
    expect(history.status).toBe(200);
    expect(history.body.data.length).toBe(2);
    expect(history.body.data[0].role).toBe('user');
    expect(history.body.data[1].role).toBe('assistant');

    // A different session id cannot read the conversation.
    const stolen = await asGuest().get(
      `/api/ai/conversations/${conversationId}?sessionId=${SESSION_B}`,
    );
    expect(stolen.status).toBe(403);

    const list = await asGuest().get(`/api/ai/conversations?sessionId=${SESSION_A}`);
    expect(list.body.data.length).toBe(2); // two chats in this session
  });

  it('requires a session id for guests', async () => {
    const res = await asGuest().post('/api/ai/chat', { message: 'hello' });
    expect(res.status).toBe(400);
  });

  it('rejects bad session ids', async () => {
    const res = await asGuest().post('/api/ai/chat', {
      message: 'hello',
      sessionId: 'bad session!id',
    });
    expect(res.status).toBe(400);
  });

  it('deletes a conversation for its owner', async () => {
    const created = await asGuest().post('/api/ai/chat', {
      message: 'delete me',
      sessionId: SESSION_B,
    });
    const conversationId = created.body.data.conversationId;
    const removed = await asGuest().delete(`/api/ai/conversations/${conversationId}?sessionId=${SESSION_B}`);
    expect(removed.status).toBe(200);
    const gone = await asGuest().get(`/api/ai/conversations/${conversationId}?sessionId=${SESSION_B}`);
    expect(gone.status).toBe(404);
  });

  it('keeps user conversations attached to the account', async () => {
    const res = await asAlice().post('/api/ai/chat', { message: 'best laptop for work' });
    expect(res.status).toBe(201);
    const conversations = await asAlice().get('/api/ai/conversations');
    expect(conversations.body.data.length).toBeGreaterThanOrEqual(1);
    // Guest sessions cannot see the account conversation.
    const guestList = await asGuest().get('/api/ai/conversations');
    expect(guestList.status).toBe(200);
    expect(guestList.body.data.length).toBe(0);
  });
});

describe('AI tool layer (executed against the real database)', () => {
  it('search_catalog returns live products with real prices and stock', async () => {
    const outcome = await executeToolCall('search_catalog', {
      query: 'gaming headphones',
      max_price: 100,
      in_stock_only: true,
    });
    const result = outcome.result as {
      products: { slug: string; name: string; price_usd: number; in_stock: boolean }[];
      total_matches: number;
    };
    expect(result.total_matches).toBeGreaterThan(0);
    const arc = result.products.find((p) => p.slug === 'volt-arc-lite-gaming-headset');
    expect(arc).toBeTruthy();
    expect(arc!.price_usd).toBe(89);
    expect(arc!.in_stock).toBe(true);
    for (const product of result.products) {
      expect(product.price_usd).toBeLessThanOrEqual(100);
      expect(product.in_stock).toBe(true);
    }
  });

  it('get_product_details resolves a slug and returns database specs', async () => {
    const outcome = await executeToolCall('get_product_details', {
      identifier: 'kiro-pulse-watch-2',
    });
    const result = outcome.result as {
      name: string;
      price_usd: number;
      specifications: Record<string, string>;
      in_stock: boolean;
    };
    expect(result.name).toBe('Kiro Pulse Watch 2');
    expect(result.price_usd).toBeCloseTo(229 * 0.82, 2);
    expect(result.specifications['Battery']).toContain('14 days');
    expect(result.in_stock).toBe(true);
  });

  it('compare_products builds a real spec comparison', async () => {
    const outcome = await executeToolCall('compare_products', {
      identifiers: ['nexora-book-air-13', 'nexora-book-pro-15'],
    });
    const result = outcome.result as {
      comparison: Record<string, { name: string; specs: Record<string, string> }>;
    };
    const entries = Object.values(result.comparison);
    expect(entries.length).toBe(2);
    expect(entries[0].specs['Memory']).toBeTruthy();
    expect(entries[0].specs['Memory']).not.toBe('—');
  });

  it('check_availability reports actual inventory', async () => {
    const outcome = await executeToolCall('check_availability', {
      identifier: 'Lumenor M2 Mirrorless',
    });
    const result = outcome.result as { slug: string; stock_quantity: number; in_stock: boolean };
    expect(result.slug).toBe('lumenor-m2-mirrorless');
    const db = await query<{ stock_quantity: number }>(
      `SELECT stock_quantity FROM inventory i JOIN products p ON p.id = i.product_id WHERE p.slug = $1`,
      [result.slug],
    );
    expect(result.stock_quantity).toBe(db.rows[0].stock_quantity);
  });

  it('list_categories returns the catalog categories', async () => {
    const outcome = await executeToolCall('list_categories', {});
    const result = outcome.result as { categories: { slug: string; products: number }[] };
    expect(result.categories.length).toBe(7);
    expect(result.categories.find((c) => c.slug === 'audio')!.products).toBe(5);
  });

  it('resolves product slugs to database ids', async () => {
    const ids = await slugsToIds(['volt-arc-lite-gaming-headset']);
    expect(ids.length).toBe(1);
    expect(ids[0]).toBe(await getProductId('volt-arc-lite-gaming-headset'));
  });
});

describe('Newsletter & contact', () => {
  it('subscribes, detects duplicates and reactivates', async () => {
    const first = await asGuest().post('/api/newsletter/subscribe', {
      email: 'reader@urbancart.test',
    });
    expect(first.status).toBe(201);
    expect(first.body.data.status).toBe('subscribed');

    const again = await asGuest().post('/api/newsletter/subscribe', {
      email: 'reader@urbancart.test',
    });
    expect(again.body.data.status).toBe('already-subscribed');

    const row = await query<{ unsubscribed_at: string | null }>(
      `UPDATE newsletter_subscribers SET unsubscribed_at = now() WHERE email = $1 RETURNING unsubscribed_at`,
      ['reader@urbancart.test'],
    );
    expect(row.rows[0].unsubscribed_at).not.toBeNull();

    const back = await asGuest().post('/api/newsletter/subscribe', {
      email: 'reader@urbancart.test',
    });
    expect(back.body.data.status).toBe('reactivated');
  });

  it('stores contact messages for the admin inbox', async () => {
    const res = await asGuest().post('/api/contact', {
      name: 'Curious Visitor',
      email: 'curious@urbancart.test',
      subject: 'Do you ship internationally?',
      message: 'Hello! Do you deliver outside the United States?',
    });
    expect(res.status).toBe(201);

    const inbox = await asAdmin().get('/api/admin/contact-messages');
    expect(inbox.status).toBe(200);
    const found = inbox.body.data.items.find(
      (m: { email: string }) => m.email === 'curious@urbancart.test',
    );
    expect(found).toBeTruthy();

    const mark = await asAdmin().patch(`/api/admin/contact-messages/${found.id}`, {
      status: 'read',
    });
    expect(mark.status).toBe(200);
  });

  it('validates contact form payloads', async () => {
    const res = await asGuest().post('/api/contact', {
      name: 'X',
      email: 'not-an-email',
      subject: 'hi',
      message: 'short',
    });
    expect(res.status).toBe(400);
  });
});
