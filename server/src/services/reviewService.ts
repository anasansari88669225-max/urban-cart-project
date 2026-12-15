import { query, toNumber } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import type { ProductReview } from '../types.js';

export async function createReview(
  userId: string,
  productId: string,
  input: { rating: number; title: string; body: string; authorName: string },
): Promise<{ review: ProductReview; productRating: number; productReviewCount: number }> {
  const product = await query<{ name: string }>(
    `SELECT name FROM products WHERE id = $1::uuid AND is_active`,
    [productId],
  );
  if (product.rows.length === 0) throw AppError.notFound('Product not found.');

  const verified = await query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = $1 AND oi.product_id = $2::uuid
         AND o.status <> 'cancelled'
     ) AS exists`,
    [userId, productId],
  );

  try {
    const inserted = await query<{
      id: string;
      rating: number;
      title: string;
      body: string;
      verified_purchase: boolean;
      created_at: Date;
    }>(
      `INSERT INTO reviews (product_id, user_id, author_name, rating, title, body, verified_purchase)
       VALUES ($1::uuid, $2, $3, $4, $5, $6, $7)
       RETURNING id, rating, title, body, verified_purchase, created_at`,
      [productId, userId, input.authorName, input.rating, input.title, input.body, verified.rows[0].exists],
    );
    const productStats = await query<{ rating: string; review_count: number }>(
      `SELECT rating, review_count FROM products WHERE id = $1::uuid`,
      [productId],
    );
    const row = inserted.rows[0];
    return {
      review: {
        id: row.id,
        authorName: input.authorName,
        rating: row.rating,
        title: row.title,
        body: row.body,
        verifiedPurchase: row.verified_purchase,
        createdAt: row.created_at.toISOString(),
      },
      productRating: toNumber(productStats.rows[0].rating),
      productReviewCount: productStats.rows[0].review_count,
    };
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw AppError.conflict('You have already reviewed this product.');
    }
    throw err;
  }
}

export async function adminListReviews(filter: { productId?: string; page: number; limit: number }) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const push = (v: unknown): string => {
    params.push(v);
    return `$${params.length}`;
  };
  if (filter.productId) conditions.push(`r.product_id = ${push(filter.productId)}::uuid`);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(100, Math.max(1, filter.limit));
  const offset = (Math.max(1, filter.page) - 1) * limit;

  const result = await query<{
    id: string;
    product_name: string;
    product_slug: string;
    author_name: string;
    rating: number;
    title: string;
    body: string;
    is_approved: boolean;
    created_at: Date;
    total_count: number;
  }>(
    `SELECT r.id, p.name AS product_name, p.slug AS product_slug, r.author_name, r.rating,
            r.title, r.body, r.is_approved, r.created_at, COUNT(*) OVER() AS total_count
     FROM reviews r JOIN products p ON p.id = r.product_id
     ${where}
     ORDER BY r.created_at DESC
     LIMIT ${push(limit)} OFFSET ${push(offset)}`,
    params,
  );
  const total = result.rows.length ? Number(result.rows[0].total_count ?? 0) : 0;
  return {
    items: result.rows.map((r) => ({
      id: r.id,
      productName: r.product_name,
      productSlug: r.product_slug,
      authorName: r.author_name,
      rating: r.rating,
      title: r.title,
      body: r.body,
      isApproved: r.is_approved,
      createdAt: r.created_at.toISOString(),
    })),
    total,
    page: Math.max(1, filter.page),
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function adminSetReviewApproval(reviewId: string, approved: boolean): Promise<void> {
  const result = await query(`UPDATE reviews SET is_approved = $2 WHERE id = $1::uuid RETURNING id`, [reviewId, approved]);
  if (result.rows.length === 0) throw AppError.notFound('Review not found.');
}

export async function adminDeleteReview(reviewId: string): Promise<void> {
  const result = await query(`DELETE FROM reviews WHERE id = $1::uuid RETURNING id`, [reviewId]);
  if (result.rows.length === 0) throw AppError.notFound('Review not found.');
}
