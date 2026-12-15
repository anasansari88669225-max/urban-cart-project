import crypto from 'node:crypto';
import { query, toNumber, withTransaction } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import type { OrderDetail, OrderSummaryRow } from '../types.js';

/** Free shipping above this subtotal (cents); flat fee below it. */
export const FREE_SHIPPING_THRESHOLD_CENTS = 7500;
export const FLAT_SHIPPING_FEE_CENTS = 699;

export interface ShippingInfo {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CheckoutItem {
  productId: string;
  quantity: number;
}

interface LockedProduct {
  id: string;
  name: string;
  slug: string;
  unit_price: string;
  stock_quantity: number;
  is_active: boolean;
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  subtotal: number;
  shippingFee: number;
  total: number;
}

function generateOrderNumber(): string {
  const date = new Date();
  const stamp = `${date.getFullYear()}`.slice(2) +
    `${date.getMonth() + 1}`.padStart(2, '0') +
    `${date.getDate()}`.padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `UC-${stamp}-${suffix}`;
}

/**
 * Place an order. Everything is validated and written inside a single
 * transaction: stock rows are locked with SELECT … FOR UPDATE so concurrent
 * checkouts can never oversell, prices are read from the database (never
 * trusted from the client) and inventory is decremented atomically.
 */
export async function placeOrder(
  userId: string,
  items: CheckoutItem[],
  shipping: ShippingInfo,
  notes?: string,
): Promise<PlacedOrder> {
  if (items.length === 0) throw AppError.badRequest('Your cart is empty.');
  if (items.length > 50) throw AppError.badRequest('Too many distinct items in one order.');

  const productIds = [...new Set(items.map((i) => i.productId))];
  const quantityByProduct = new Map<string, number>();
  for (const item of items) {
    const next = (quantityByProduct.get(item.productId) ?? 0) + item.quantity;
    if (next > 99) throw AppError.badRequest('At most 99 units per product.');
    quantityByProduct.set(item.productId, next);
  }

  return withTransaction(async (client): Promise<PlacedOrder> => {
    const locked = await client.query<LockedProduct>(
      `SELECT p.id, p.name, p.slug, p.effective_price AS unit_price,
              COALESCE(i.stock_quantity, 0) AS stock_quantity, p.is_active
       FROM products p
       JOIN inventory i ON i.product_id = p.id
       WHERE p.id = ANY($1::uuid[])
       FOR UPDATE OF i`,
      [productIds],
    );

    const byId = new Map(locked.rows.map((row) => [row.id, row]));
    for (const id of productIds) {
      const row = byId.get(id);
      if (!row || !row.is_active) {
        throw AppError.conflict('One of the products in your cart is no longer available.', { productId: id });
      }
      const wanted = quantityByProduct.get(id) ?? 0;
      if (row.stock_quantity < wanted) {
        throw AppError.conflict(`Only ${row.stock_quantity} × ${row.name} left in stock.`, {
          productId: id,
          product: row.name,
          available: row.stock_quantity,
        });
      }
    }

    // Totals are computed from database prices only, in integer cents.
    let subtotalCents = 0;
    const lines = productIds.map((id) => {
      const row = byId.get(id)!;
      const quantity = quantityByProduct.get(id)!;
      const unitCents = Math.round(toNumber(row.unit_price) * 100);
      subtotalCents += unitCents * quantity;
      return { row, quantity, unitCents };
    });
    const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_FEE_CENTS;
    const totalCents = subtotalCents + shippingCents;

    // Insert the order (retry on the (unlikely) order number collision).
    let orderId = '';
    let orderNumber = '';
    for (let attempt = 0; attempt < 3; attempt += 1) {
      orderNumber = generateOrderNumber();
      try {
        const inserted = await client.query<{ id: string; order_number: string }>(
          `INSERT INTO orders (order_number, user_id, status, payment_method, subtotal, shipping_fee, total,
                              contact_name, contact_email, contact_phone,
                              ship_line1, ship_line2, ship_city, ship_state, ship_postal_code, ship_country, notes)
           VALUES ($1, $2, 'confirmed', 'cod', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           RETURNING id, order_number`,
          [
            orderNumber, userId,
            (subtotalCents / 100).toFixed(2), (shippingCents / 100).toFixed(2), (totalCents / 100).toFixed(2),
            shipping.contactName, shipping.contactEmail, shipping.contactPhone,
            shipping.line1, shipping.line2 ?? null, shipping.city, shipping.state,
            shipping.postalCode, shipping.country, notes ?? null,
          ],
        );
        orderId = inserted.rows[0].id;
        break;
      } catch (err) {
        if ((err as { code?: string }).code === '23505' && attempt < 2) continue;
        throw err;
      }
    }

    for (const line of lines) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, product_slug, unit_price, quantity, line_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          orderId, line.row.id, line.row.name, line.row.slug,
          (line.unitCents / 100).toFixed(2), line.quantity,
          ((line.unitCents * line.quantity) / 100).toFixed(2),
        ],
      );
      await client.query(
        `UPDATE inventory SET stock_quantity = stock_quantity - $2, updated_at = now()
         WHERE product_id = $1`,
        [line.row.id, line.quantity],
      );
      await client.query(
        `UPDATE products SET sales_count = sales_count + $2, updated_at = now() WHERE id = $1`,
        [line.row.id, line.quantity],
      );
    }

    // Remove the ordered products from the user's server-side cart.
    await client.query(
      `DELETE FROM cart_items ci USING carts c
       WHERE ci.cart_id = c.id AND c.user_id = $1 AND ci.product_id = ANY($2::uuid[])`,
      [userId, productIds],
    );

    return {
      id: orderId,
      orderNumber,
      subtotal: subtotalCents / 100,
      shippingFee: shippingCents / 100,
      total: totalCents / 100,
    };
  });
}

interface OrderRow {
  id: string;
  order_number: string;
  status: string;
  total: string;
  placed_at: Date;
  item_count: number;
}

export async function listOrders(userId: string): Promise<OrderSummaryRow[]> {
  const result = await query<OrderRow>(
    `SELECT o.id, o.order_number, o.status, o.total, o.placed_at,
            (SELECT COALESCE(SUM(quantity), 0)::int FROM order_items oi WHERE oi.order_id = o.id) AS item_count
     FROM orders o
     WHERE o.user_id = $1
     ORDER BY o.placed_at DESC`,
    [userId],
  );
  return result.rows.map((r) => ({
    id: r.id,
    orderNumber: r.order_number,
    status: r.status,
    total: toNumber(r.total),
    itemCount: r.item_count,
    placedAt: r.placed_at.toISOString(),
  }));
}

interface OrderDetailRow {
  id: string;
  order_number: string;
  status: string;
  payment_method: string;
  subtotal: string;
  shipping_fee: string;
  total: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  ship_line1: string;
  ship_line2: string | null;
  ship_city: string;
  ship_state: string;
  ship_postal_code: string;
  ship_country: string;
  notes: string | null;
  placed_at: Date;
}

export async function getOrderById(userId: string, orderId: string): Promise<OrderDetail> {
  const result = await query<OrderDetailRow>(
    `SELECT * FROM orders WHERE id = $1::uuid AND user_id = $2`,
    [orderId, userId],
  );
  if (result.rows.length === 0) throw AppError.notFound('Order not found.');
  return buildDetail(result.rows[0]);
}

export async function getOrderByNumber(userId: string, orderNumber: string): Promise<OrderDetail> {
  const result = await query<OrderDetailRow>(
    `SELECT * FROM orders WHERE order_number = $1 AND user_id = $2`,
    [orderNumber, userId],
  );
  if (result.rows.length === 0) throw AppError.notFound('Order not found.');
  return buildDetail(result.rows[0]);
}

async function buildDetail(row: OrderDetailRow): Promise<OrderDetail> {
  const items = await query<{
    id: string;
    product_id: string | null;
    product_name: string;
    product_slug: string;
    unit_price: string;
    quantity: number;
    line_total: string;
  }>(`SELECT id, product_id, product_name, product_slug, unit_price, quantity, line_total
       FROM order_items WHERE order_id = $1`, [row.id]);

  return {
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    paymentMethod: row.payment_method,
    subtotal: toNumber(row.subtotal),
    shippingFee: toNumber(row.shipping_fee),
    total: toNumber(row.total),
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    shipping: {
      line1: row.ship_line1,
      line2: row.ship_line2,
      city: row.ship_city,
      state: row.ship_state,
      postalCode: row.ship_postal_code,
      country: row.ship_country,
    },
    notes: row.notes,
    placedAt: row.placed_at.toISOString(),
    items: items.rows.map((it) => ({
      id: it.id,
      productId: it.product_id,
      name: it.product_name,
      slug: it.product_slug,
      unitPrice: toNumber(it.unit_price),
      quantity: it.quantity,
      lineTotal: toNumber(it.line_total),
    })),
  };
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as const;

export async function adminListOrders(filter: { status?: string; q?: string; page: number; limit: number }) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const push = (v: unknown): string => {
    params.push(v);
    return `$${params.length}`;
  };
  if (filter.status && ORDER_STATUSES.includes(filter.status as (typeof ORDER_STATUSES)[number])) {
    conditions.push(`o.status = ${push(filter.status)}::order_status`);
  }
  if (filter.q && filter.q.trim()) {
    const like = push(`%${filter.q.trim()}%`);
    conditions.push(`(o.order_number ILIKE ${like} OR o.contact_name ILIKE ${like} OR o.contact_email ILIKE ${like})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(100, Math.max(1, filter.limit));
  const offset = (Math.max(1, filter.page) - 1) * limit;

  const result = await query<OrderRow & { contact_name: string; total_count: number }>(
    `SELECT o.id, o.order_number, o.status, o.total, o.placed_at, o.contact_name,
            (SELECT COALESCE(SUM(quantity), 0)::int FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
            COUNT(*) OVER() AS total_count
     FROM orders o ${where}
     ORDER BY o.placed_at DESC
     LIMIT ${push(limit)} OFFSET ${push(offset)}`,
    params,
  );
  const total = result.rows.length ? Number(result.rows[0].total_count ?? 0) : 0;
  return {
    items: result.rows.map((r) => ({
      id: r.id,
      orderNumber: r.order_number,
      status: r.status,
      total: toNumber(r.total),
      contactName: r.contact_name,
      itemCount: r.item_count,
      placedAt: r.placed_at.toISOString(),
    })),
    total,
    page: Math.max(1, filter.page),
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function adminGetOrder(orderId: string): Promise<OrderDetail & { customerEmail: string | null }> {
  const result = await query<OrderDetailRow & { user_email: string | null }>(
    `SELECT o.*, p.email AS user_email
     FROM orders o LEFT JOIN profiles p ON p.id = o.user_id
     WHERE o.id = $1::uuid`,
    [orderId],
  );
  if (result.rows.length === 0) throw AppError.notFound('Order not found.');
  const detail = await buildDetail(result.rows[0]);
  return { ...detail, customerEmail: result.rows[0].user_email };
}

export async function adminUpdateOrderStatus(orderId: string, status: string): Promise<void> {
  if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
    throw AppError.badRequest('Unknown order status.');
  }
  const result = await query(
    `UPDATE orders SET status = $2::order_status, updated_at = now()
     WHERE id = $1::uuid RETURNING id`,
    [orderId, status],
  );
  if (result.rows.length === 0) throw AppError.notFound('Order not found.');
}
