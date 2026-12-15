import { query } from '../src/db/pool.js';
import { asAdmin, asAlice, asBob, asGuest } from './harness';

async function getProductId(slug: string): Promise<string> {
  const res = await query<{ id: string }>(`SELECT id FROM products WHERE slug = $1`, [slug]);
  return res.rows[0].id;
}

async function getStock(productId: string): Promise<number> {
  const res = await query<{ stock_quantity: number }>(
    `SELECT stock_quantity FROM inventory WHERE product_id = $1`,
    [productId],
  );
  return res.rows[0].stock_quantity;
}

async function getSalesCount(productId: string): Promise<number> {
  const res = await query<{ sales_count: number }>(
    `SELECT sales_count FROM products WHERE id = $1`,
    [productId],
  );
  return res.rows[0].sales_count;
}

const SHIPPING = {
  contactName: 'Alice Customer',
  contactEmail: 'alice@urbancart.test',
  contactPhone: '+1 555 010 1000',
  line1: '55 Test Lane',
  city: 'Testville',
  state: 'NY',
  postalCode: '10001',
  country: 'United States',
};

describe('Cart → checkout → order journey', () => {
  let haloPro: string;
  let arcLite: string;

  beforeAll(async () => {
    haloPro = await getProductId('sonique-halo-pro-anc-headphones');
    arcLite = await getProductId('volt-arc-lite-gaming-headset');
    // Clean slate for the alice cart (other test files may have touched it).
    await asAlice().delete('/api/cart');
  });

  it('adds items to the cart', async () => {
    const res = await asAlice().post('/api/cart/items', { productId: haloPro, quantity: 2 });
    expect(res.status).toBe(201);
    const cart = res.body.data;
    expect(cart.itemCount).toBe(2);
    expect(cart.items[0].name).toBe('Sonique Halo Pro ANC Headphones');
    expect(cart.subtotal).toBeCloseTo(223.2 * 2, 2);
    expect(cart.items[0].available).toBe(true);
  });

  it('rejects adding an unknown product', async () => {
    const res = await asAlice().post('/api/cart/items', {
      productId: '11111111-2222-4333-8444-555555555555',
      quantity: 1,
    });
    expect(res.status).toBe(404);
  });

  it('rejects quantities above stock', async () => {
    // Lumenor M2 is seeded with 7 units — 50 passes schema validation but
    // exceeds stock, so the service must refuse with 409.
    const lumenor = await getProductId('lumenor-m2-mirrorless');
    const res = await asAlice().post('/api/cart/items', { productId: lumenor, quantity: 50 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/stock/i);
  });

  it('updates cart item quantity', async () => {
    const cartBefore = await asAlice().get('/api/cart');
    const itemId = cartBefore.body.data.items[0].itemId;

    const res = await asAlice().patch(`/api/cart/items/${itemId}`, { quantity: 1 });
    expect(res.status).toBe(200);
    expect(res.body.data.itemCount).toBe(1);
    expect(res.body.data.subtotal).toBeCloseTo(223.2, 2);
  });

  it('merges a guest cart into the account cart', async () => {
    const res = await asAlice().post('/api/cart/merge', {
      items: [{ productId: arcLite, quantity: 1 }],
    });
    expect(res.status).toBe(201);
    const cart = res.body.data;
    expect(cart.itemCount).toBe(2);
    expect(cart.items.map((i: { name: string }) => i.name)).toContain(
      'Volt Arc Lite Gaming Headset',
    );
  });

  it('keeps carts private between users', async () => {
    const bobCart = await asBob().get('/api/cart');
    expect(bobCart.body.data.itemCount).toBe(0);
  });

  it('places an order with server-side price and stock validation', async () => {
    const stockBefore = await getStock(haloPro);
    const salesBefore = await getSalesCount(haloPro);

    const res = await asAlice().post('/api/orders', {
      items: [
        { productId: haloPro, quantity: 1 },
        { productId: arcLite, quantity: 2 },
      ],
      shipping: SHIPPING,
      paymentMethod: 'cod',
      notes: 'Ring the bell twice',
    });
    expect(res.status).toBe(201);
    const order = res.body.data;
    expect(order.orderNumber).toMatch(/^UC-\d{6}-[A-F0-9]{6}$/);

    const expectedSubtotal = 223.2 * 1 + 89 * 2;
    expect(order.subtotal).toBeCloseTo(expectedSubtotal, 2);
    expect(order.shippingFee).toBe(0); // subtotal well over the $75 free-shipping line
    expect(order.total).toBeCloseTo(expectedSubtotal, 2);

    // Stock decremented and sales counted atomically.
    expect(await getStock(haloPro)).toBe(stockBefore - 1);
    expect(await getSalesCount(haloPro)).toBe(salesBefore + 1);

    // Ordered products removed from the cart.
    const cart = await asAlice().get('/api/cart');
    expect(cart.body.data.itemCount).toBe(0);
  });

  it('charges the flat shipping fee below the free-shipping threshold', async () => {
    const slatePen = await getProductId('kiro-slate-pen');
    const res = await asBob().post('/api/orders', {
      items: [{ productId: slatePen, quantity: 1 }], // $59 — under $75
      shipping: {
        ...SHIPPING,
        contactName: 'Bob Buyer',
        contactEmail: 'bob@urbancart.test',
      },
      paymentMethod: 'cod',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.subtotal).toBeCloseTo(59, 2);
    expect(res.body.data.shippingFee).toBe(6.99);
    expect(res.body.data.total).toBeCloseTo(65.99, 2);
  });

  it('refuses orders that exceed stock', async () => {
    const res = await asAlice().post('/api/orders', {
      items: [{ productId: await getProductId('lumenor-m2-mirrorless'), quantity: 50 }],
      shipping: SHIPPING,
      paymentMethod: 'cod',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/stock/i);
  });

  it('refuses orders with tampered quantities', async () => {
    const res = await asAlice().post('/api/orders', {
      items: [{ productId: haloPro, quantity: 0 }],
      shipping: SHIPPING,
      paymentMethod: 'cod',
    });
    expect(res.status).toBe(400);
  });

  it('lists order history for the owner only', async () => {
    const aliceOrders = await asAlice().get('/api/orders');
    expect(aliceOrders.status).toBe(200);
    expect(aliceOrders.body.data.length).toBeGreaterThanOrEqual(1);
    const order = aliceOrders.body.data.find(
      (o: { itemCount: number }) => o.itemCount === 3,
    );
    expect(order).toBeTruthy();
    expect(order.status).toBe('confirmed');

    // Bob's history never contains Alice's orders.
    const bobOrders = await asBob().get('/api/orders');
    const bobNumbers = bobOrders.body.data.map((o: { orderNumber: string }) => o.orderNumber);
    expect(bobNumbers).not.toContain(order.orderNumber);

    // Bob cannot fetch Alice's order by id either.
    const direct = await asBob().get(`/api/orders/${order.id}`);
    expect(direct.status).toBe(404);
  });

  it('returns full order detail with items and shipping snapshot', async () => {
    const orders = await asAlice().get('/api/orders');
    const order = orders.body.data.find((o: { itemCount: number }) => o.itemCount === 3);
    const res = await asAlice().get(`/api/orders/number/${order.orderNumber}`);
    expect(res.status).toBe(200);
    const detail = res.body.data;
    expect(detail.items.length).toBe(2);
    expect(detail.items[0].name).toBe('Sonique Halo Pro ANC Headphones');
    expect(detail.items[0].unitPrice).toBeCloseTo(223.2, 2);
    expect(detail.shipping.city).toBe('Testville');
    expect(detail.notes).toBe('Ring the bell twice');
    expect(detail.contactEmail).toBe('alice@urbancart.test');
  });

  it('lets an admin update order status and see it in stats', async () => {
    const orders = await asAlice().get('/api/orders');
    const order = orders.body.data.find((o: { itemCount: number }) => o.itemCount === 3);
    const orderId = order.id;

    const patch = await asAdmin().patch(`/api/admin/orders/${orderId}/status`, {
      status: 'shipped',
    });
    expect(patch.status).toBe(200);

    const detail = await asAlice().get(`/api/orders/${orderId}`);
    expect(detail.body.data.status).toBe('shipped');

    const overview = await asAdmin().get('/api/admin/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.data.totalOrders).toBeGreaterThanOrEqual(2);
    expect(overview.body.data.totalRevenue).toBeGreaterThan(0);
    expect(overview.body.data.recentOrders[0].orderNumber).toBeTruthy();
  });

  it('rejects invalid order statuses', async () => {
    const orders = await asAlice().get('/api/orders');
    const orderId = orders.body.data[0].id;
    const res = await asAdmin().patch(`/api/admin/orders/${orderId}/status`, {
      status: 'teleported',
    });
    expect(res.status).toBe(400);
  });

  it('requires authentication for carts', async () => {
    const res = await asGuest().get('/api/cart');
    expect(res.status).toBe(401);
  });
});
