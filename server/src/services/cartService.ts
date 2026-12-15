import { query, toNumber } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import type { CartLine, CartSummary } from '../types.js';

async function getOrCreateCartId(userId: string): Promise<string> {
  const existing = await query<{ id: string }>(`SELECT id FROM carts WHERE user_id = $1`, [userId]);
  if (existing.rows.length > 0) return existing.rows[0].id;
  const inserted = await query<{ id: string }>(
    `INSERT INTO carts (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO UPDATE SET updated_at = now()
     RETURNING id`,
    [userId],
  );
  return inserted.rows[0].id;
}

interface CartItemRow {
  item_id: string;
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  base_price: string;
  effective_price: string;
  quantity: number;
  stock_quantity: number;
  is_active: boolean;
  image_url: string | null;
}

const CART_ITEMS_SQL = `
  SELECT ci.id AS item_id, p.id AS product_id, p.slug, p.name, p.brand,
         p.base_price, p.effective_price, ci.quantity,
         COALESCE(i.stock_quantity, 0) AS stock_quantity, p.is_active,
         (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.position ASC LIMIT 1) AS image_url
  FROM cart_items ci
  JOIN carts c ON c.id = ci.cart_id
  JOIN products p ON p.id = ci.product_id
  LEFT JOIN inventory i ON i.product_id = p.id
  WHERE c.user_id = $1
  ORDER BY ci.created_at ASC
`;

function mapCart(rows: CartItemRow[]): CartSummary {
  const items: CartLine[] = rows.map((r) => {
    const unitPrice = toNumber(r.effective_price);
    return {
      itemId: r.item_id,
      productId: r.product_id,
      slug: r.slug,
      name: r.name,
      brand: r.brand,
      imageUrl: r.image_url,
      unitPrice,
      basePrice: toNumber(r.base_price),
      quantity: r.quantity,
      stockQuantity: r.stock_quantity,
      lineTotal: Math.round(unitPrice * r.quantity * 100) / 100,
      available: r.is_active && r.stock_quantity > 0,
    };
  });
  const subtotalCents = items.reduce((sum, it) => sum + Math.round(it.unitPrice * 100) * it.quantity, 0);
  return {
    items,
    itemCount: items.reduce((sum, it) => sum + it.quantity, 0),
    subtotal: subtotalCents / 100,
    availableCount: items.filter((it) => it.available).length,
  };
}

export async function getCart(userId: string): Promise<CartSummary> {
  const result = await query<CartItemRow>(CART_ITEMS_SQL, [userId]);
  return mapCart(result.rows);
}

export async function addToCart(userId: string, productId: string, quantity: number): Promise<CartSummary> {
  const product = await query<{ stock_quantity: number; is_active: boolean }>(
    `SELECT COALESCE(i.stock_quantity, 0) AS stock_quantity, p.is_active
     FROM products p LEFT JOIN inventory i ON i.product_id = p.id
     WHERE p.id = $1`,
    [productId],
  );
  if (product.rows.length === 0) throw AppError.notFound('Product not found.');
  const { stock_quantity: stock, is_active: active } = product.rows[0];
  if (!active || stock <= 0) {
    throw AppError.conflict('That product is currently out of stock.');
  }

  const cartId = await getOrCreateCartId(userId);
  const existing = await query<{ quantity: number }>(
    `SELECT quantity FROM cart_items WHERE cart_id = $1 AND product_id = $2`,
    [cartId, productId],
  );
  const current = existing.rows.length > 0 ? existing.rows[0].quantity : 0;
  const wanted = current + quantity;
  if (wanted > stock) {
    throw AppError.conflict(`Only ${stock} left in stock.`, { productId, available: stock });
  }
  if (wanted > 99) {
    throw AppError.conflict('At most 99 units per product.', { productId, available: stock });
  }

  await query(
    `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, product_id) DO UPDATE SET quantity = $3`,
    [cartId, productId, wanted],
  );
  await query(`UPDATE carts SET updated_at = now() WHERE id = $1`, [cartId]);
  return getCart(userId);
}

export async function updateCartItem(userId: string, itemId: string, quantity: number): Promise<CartSummary> {
  const item = await query<{ cart_id: string; product_id: string; stock_quantity: number }>(
    `SELECT ci.cart_id, ci.product_id, COALESCE(i.stock_quantity, 0) AS stock_quantity
     FROM cart_items ci
     JOIN carts c ON c.id = ci.cart_id
     LEFT JOIN inventory i ON i.product_id = ci.product_id
     WHERE ci.id = $1 AND c.user_id = $2`,
    [itemId, userId],
  );
  if (item.rows.length === 0) throw AppError.notFound('Cart item not found.');
  const { stock_quantity: stock, product_id: productId, cart_id: cartId } = item.rows[0];

  if (quantity > stock) {
    throw AppError.conflict(`Only ${stock} left in stock.`, { productId, available: stock });
  }
  await query(`UPDATE cart_items SET quantity = $1 WHERE id = $2`, [quantity, itemId]);
  await query(`UPDATE carts SET updated_at = now() WHERE id = $1`, [cartId]);
  return getCart(userId);
}

export async function removeCartItem(userId: string, itemId: string): Promise<CartSummary> {
  const result = await query(
    `DELETE FROM cart_items ci USING carts c
     WHERE ci.id = $1 AND ci.cart_id = c.id AND c.user_id = $2`,
    [itemId, userId],
  );
  if (result.rowCount === 0) throw AppError.notFound('Cart item not found.');
  return getCart(userId);
}

export async function clearCart(userId: string): Promise<CartSummary> {
  await query(
    `DELETE FROM cart_items ci USING carts c
     WHERE ci.cart_id = c.id AND c.user_id = $1`,
    [userId],
  );
  return getCart(userId);
}

/** Merge a guest (localStorage) cart into the account cart after sign-in. */
export async function mergeGuestCart(
  userId: string,
  items: { productId: string; quantity: number }[],
): Promise<CartSummary> {
  for (const item of items) {
    const product = await query<{ is_active: boolean; stock_quantity: number }>(
      `SELECT p.is_active, COALESCE(i.stock_quantity, 0) AS stock_quantity
       FROM products p LEFT JOIN inventory i ON i.product_id = p.id
       WHERE p.id = $1`,
      [item.productId],
    );
    if (product.rows.length === 0 || !product.rows[0].is_active) continue;
    const stock = product.rows[0].stock_quantity;
    if (stock <= 0) continue;
    const cartId = await getOrCreateCartId(userId);
    const existing = await query<{ quantity: number }>(
      `SELECT quantity FROM cart_items WHERE cart_id = $1 AND product_id = $2`,
      [cartId, item.productId],
    );
    const current = existing.rows.length > 0 ? existing.rows[0].quantity : 0;
    const target = Math.min(current + item.quantity, stock, 99);
    if (target <= 0) continue;
    await query(
      `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, product_id) DO UPDATE SET quantity = $3`,
      [cartId, item.productId, target],
    );
  }
  return getCart(userId);
}
