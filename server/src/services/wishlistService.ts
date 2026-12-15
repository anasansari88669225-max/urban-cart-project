import { query, toNumber } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import type { ProductCard, WishlistProduct } from '../types.js';

interface WishlistCardRow {
  product_id: string;
  added_at: Date;
  slug: string;
  name: string;
  brand: string;
  base_price: string;
  discount_percentage: string;
  effective_price: string;
  rating: string;
  review_count: number;
  sales_count: number;
  stock_quantity: number;
  is_featured: boolean;
  is_trending: boolean;
  is_best_seller: boolean;
  is_new_arrival: boolean;
  category_name: string;
  category_slug: string;
  image_url: string | null;
  tags: string[];
}

async function getOrCreateWishlistId(userId: string): Promise<string> {
  const existing = await query<{ id: string }>(`SELECT id FROM wishlists WHERE user_id = $1`, [userId]);
  if (existing.rows.length > 0) return existing.rows[0].id;
  const inserted = await query<{ id: string }>(
    `INSERT INTO wishlists (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING RETURNING id`,
    [userId],
  );
  if (inserted.rows.length > 0) return inserted.rows[0].id;
  const retry = await query<{ id: string }>(`SELECT id FROM wishlists WHERE user_id = $1`, [userId]);
  return retry.rows[0].id;
}

export async function getWishlist(userId: string): Promise<WishlistProduct[]> {
  const result = await query<WishlistCardRow>(
    `SELECT wi.product_id, wi.created_at AS added_at, p.slug, p.name, p.brand,
            p.base_price, p.discount_percentage, p.effective_price, p.rating,
            p.review_count, p.sales_count,
            COALESCE(i.stock_quantity, 0) AS stock_quantity,
            p.is_featured, p.is_trending, p.is_best_seller, p.is_new_arrival,
            c.name AS category_name, c.slug AS category_slug,
            (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.position ASC LIMIT 1) AS image_url,
            p.tags
     FROM wishlist_items wi
     JOIN wishlists w ON w.id = wi.wishlist_id
     JOIN products p ON p.id = wi.product_id
     LEFT JOIN inventory i ON i.product_id = p.id
     JOIN categories c ON c.id = p.category_id
     WHERE w.user_id = $1 AND p.is_active
     ORDER BY wi.created_at DESC`,
    [userId],
  );
  return result.rows.map((r) => {
    const card: ProductCard = {
      id: r.product_id,
      slug: r.slug,
      name: r.name,
      brand: r.brand,
      basePrice: toNumber(r.base_price),
      discountPercentage: toNumber(r.discount_percentage),
      price: toNumber(r.effective_price),
      rating: toNumber(r.rating),
      reviewCount: r.review_count,
      salesCount: r.sales_count,
      stockQuantity: r.stock_quantity,
      inStock: r.stock_quantity > 0,
      isFeatured: r.is_featured,
      isTrending: r.is_trending,
      isBestSeller: r.is_best_seller,
      isNewArrival: r.is_new_arrival,
      categoryName: r.category_name,
      categorySlug: r.category_slug,
      imageUrl: r.image_url,
      tags: r.tags ?? [],
    };
    return { productId: r.product_id, addedAt: r.added_at.toISOString(), product: card };
  });
}

/** Toggle a product in the wishlist; returns the new state. */
export async function toggleWishlist(userId: string, productId: string): Promise<{ inWishlist: boolean }> {
  const product = await query(`SELECT id FROM products WHERE id = $1 AND is_active`, [productId]);
  if (product.rows.length === 0) throw AppError.notFound('Product not found.');

  const wishlistId = await getOrCreateWishlistId(userId);
  const existing = await query<{ id: string }>(
    `SELECT id FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2`,
    [wishlistId, productId],
  );
  if (existing.rows.length > 0) {
    await query(`DELETE FROM wishlist_items WHERE id = $1`, [existing.rows[0].id]);
    return { inWishlist: false };
  }
  await query(
    `INSERT INTO wishlist_items (wishlist_id, product_id) VALUES ($1, $2)
     ON CONFLICT (wishlist_id, product_id) DO NOTHING`,
    [wishlistId, productId],
  );
  return { inWishlist: true };
}
