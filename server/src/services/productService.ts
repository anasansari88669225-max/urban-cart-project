import { query, toNumber, withTransaction, type Queryable } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import type { Category, ProductCard, ProductDetail, ProductReview } from '../types.js';

/** Column list shared by all product card queries. */
const CARD_COLUMNS = `
  p.id, p.slug, p.name, p.brand, p.base_price, p.discount_percentage,
  p.effective_price, p.rating, p.review_count, p.sales_count,
  COALESCE(i.stock_quantity, 0) AS stock_quantity,
  p.is_featured, p.is_trending, p.is_best_seller, p.is_new_arrival,
  c.name AS category_name, c.slug AS category_slug,
  (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.position ASC LIMIT 1) AS image_url,
  p.tags
`;

/** FROM clause shared by all product card queries. */
const CARD_FROM = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN inventory i ON i.product_id = p.id
`;

const SORTS = {
  featured: 'base.is_featured DESC, base.sales_count DESC, base.rating DESC',
  newest: 'base.created_at DESC',
  price_asc: 'base.effective_price ASC',
  price_desc: 'base.effective_price DESC',
  rating: 'base.rating DESC, base.review_count DESC',
  bestselling: 'base.sales_count DESC, base.rating DESC',
  /** In-stock products first, then by rating — used by the AI layer. */
  smart: 'CASE WHEN base.stock_quantity > 0 THEN 0 ELSE 1 END, base.rating DESC, base.sales_count DESC',
} as const;

export type SortKey = keyof typeof SORTS;
export const SORT_KEYS = Object.keys(SORTS) as SortKey[];

export interface ProductSearchFilters {
  q?: string;
  category?: string;
  brands?: string[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  sort?: SortKey;
  page?: number;
  limit?: number;
  /** true = rows matching ANY keyword (recall, used by the AI layer); false = ALL keywords. */
  anyKeyword?: boolean;
}

/** Words ignored when tokenizing natural-language queries. */
const QUERY_STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'under', 'over', 'need', 'want',
  'looking', 'please', 'can', 'you', 'show', 'find', 'get', 'me', 'my', 'best',
  'good', 'some', 'any', 'that', 'this', 'have', 'has', 'are', 'is', 'it',
  'recommend', 'recommendations', 'something', 'about', 'would', 'like',
]);

export function tokenizeQuery(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 2 && !QUERY_STOPWORDS.has(word));
}

export interface ProductSearchResult {
  items: ProductCard[];
  total: number;
  page: number;
  pages: number;
}

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  brand: string;
  base_price: string;
  discount_percentage: string;
  effective_price: string;
  rating: string;
  review_count: number;
  sales_count: number;
  stock_quantity: number | null;
  is_featured: boolean;
  is_trending: boolean;
  is_best_seller: boolean;
  is_new_arrival: boolean;
  category_name: string;
  category_slug: string;
  image_url: string | null;
  tags: string[];
  total_count?: number;
}

function mapCard(row: ProductRow): ProductCard {
  const stockQuantity = row.stock_quantity ?? 0;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    basePrice: toNumber(row.base_price),
    discountPercentage: toNumber(row.discount_percentage),
    price: toNumber(row.effective_price),
    rating: toNumber(row.rating),
    reviewCount: row.review_count,
    salesCount: row.sales_count,
    stockQuantity,
    inStock: stockQuantity > 0,
    isFeatured: row.is_featured,
    isTrending: row.is_trending,
    isBestSeller: row.is_best_seller,
    isNewArrival: row.is_new_arrival,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    imageUrl: row.image_url,
    tags: row.tags ?? [],
  };
}

export async function searchProducts(filters: ProductSearchFilters): Promise<ProductSearchResult> {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(48, Math.max(1, filters.limit ?? 12));
  const offset = (page - 1) * limit;

  const conditions: string[] = ['p.is_active = TRUE'];
  const params: unknown[] = [];
  const push = (value: unknown): string => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.q && filters.q.trim().length > 0) {
    const tokens = tokenizeQuery(filters.q);
    if (tokens.length > 0) {
      const tokenConditions = tokens.map((token) => {
        const like = push(`%${token}%`);
        return (
          `(p.name ILIKE ${like} OR p.brand ILIKE ${like} OR p.description ILIKE ${like}` +
          ` OR c.name ILIKE ${like}` +
          ` OR EXISTS (SELECT 1 FROM unnest(p.tags) t WHERE t ILIKE ${like}))`
        );
      });
      const joiner = filters.anyKeyword ? ' OR ' : ' AND ';
      conditions.push(`(${tokenConditions.join(joiner)})`);
    }
  }
  if (filters.category) {
    conditions.push(`c.slug = ${push(filters.category)}`);
  }
  if (filters.brands && filters.brands.length > 0) {
    conditions.push(`p.brand = ANY(${push(filters.brands)}::text[])`);
  }
  if (filters.minPrice !== undefined) {
    conditions.push(`p.effective_price >= ${push(filters.minPrice)}::numeric`);
  }
  if (filters.maxPrice !== undefined) {
    conditions.push(`p.effective_price <= ${push(filters.maxPrice)}::numeric`);
  }
  if (filters.minRating !== undefined) {
    conditions.push(`p.rating >= ${push(filters.minRating)}::numeric`);
  }
  if (filters.inStock) {
    conditions.push(`COALESCE(i.stock_quantity, 0) > 0`);
  }

  const sort = SORTS[filters.sort ?? 'featured'];
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT base.*, COUNT(*) OVER() AS total_count
    FROM (
      SELECT ${CARD_COLUMNS}, p.created_at ${CARD_FROM} ${where}
    ) AS base
    ORDER BY ${sort}
    LIMIT ${push(limit)} OFFSET ${push(offset)}
  `;

  const result = await query<ProductRow>(sql, params);
  const total = result.rows.length > 0 ? Number(result.rows[0].total_count ?? 0) : 0;
  return {
    items: result.rows.map(mapCard),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getHomepageCollections(): Promise<{
  featured: ProductCard[];
  trending: ProductCard[];
  bestSellers: ProductCard[];
  newArrivals: ProductCard[];
}> {
  const fetchFlagged = async (flag: string): Promise<ProductCard[]> => {
    const result = await query<ProductRow>(
      `SELECT ${CARD_COLUMNS} ${CARD_FROM}
       WHERE p.is_active = TRUE AND p.${flag} = TRUE
       ORDER BY p.rating DESC, p.sales_count DESC
       LIMIT 8`,
    );
    return result.rows.map(mapCard);
  };
  const [featured, trending, bestSellers, newArrivals] = await Promise.all([
    fetchFlagged('is_featured'),
    fetchFlagged('is_trending'),
    fetchFlagged('is_best_seller'),
    fetchFlagged('is_new_arrival'),
  ]);
  return { featured, trending, bestSellers, newArrivals };
}

export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  const products = await query<ProductRow & { description: string; specs: unknown }>(
    `SELECT ${CARD_COLUMNS}, p.description, p.specs ${CARD_FROM}
     WHERE p.slug = $1 AND p.is_active = TRUE`,
    [slug],
  );
  if (products.rows.length === 0) throw AppError.notFound('Product not found.');
  const row = products.rows[0];

  const [imageRows, reviewRows, relatedRows] = await Promise.all([
    query<{ url: string; alt_text: string }>(
      `SELECT url, alt_text FROM product_images WHERE product_id = $1 ORDER BY position ASC`,
      [row.id],
    ),
    query<{ id: string; author_name: string; rating: number; title: string; body: string; verified_purchase: boolean; created_at: Date }>(
      `SELECT id, author_name, rating, title, body, verified_purchase, created_at
       FROM reviews
       WHERE product_id = $1 AND is_approved
       ORDER BY created_at DESC
       LIMIT 30`,
      [row.id],
    ),
    query<ProductRow>(
      `SELECT ${CARD_COLUMNS} ${CARD_FROM}
       WHERE p.is_active = TRUE AND p.category_id = (SELECT category_id FROM products WHERE id = $1)
         AND p.id <> $1
       ORDER BY COALESCE(i.stock_quantity, 0) > 0 DESC, p.rating DESC
       LIMIT 4`,
      [row.id],
    ),
  ]);

  const specs = Array.isArray(row.specs) ? (row.specs as { label: string; value: string }[]) : [];

  return {
    ...mapCard(row),
    description: row.description,
    specs,
    images: imageRows.rows.map((img) => ({ url: img.url, alt: img.alt_text })),
    reviews: reviewRows.rows.map(
      (r): ProductReview => ({
        id: r.id,
        authorName: r.author_name,
        rating: r.rating,
        title: r.title,
        body: r.body,
        verifiedPurchase: r.verified_purchase,
        createdAt: r.created_at.toISOString(),
      }),
    ),
    related: relatedRows.rows.map(mapCard),
  };
}

export interface CatalogFacets {
  brands: string[];
  priceRange: { min: number; max: number };
}

export async function getFacets(): Promise<CatalogFacets> {
  const [brands, range] = await Promise.all([
    query<{ brand: string }>(
      `SELECT DISTINCT brand FROM products WHERE is_active = TRUE ORDER BY brand ASC`,
    ),
    query<{ min: string | null; max: string | null }>(
      `SELECT MIN(effective_price)::text AS min, MAX(effective_price)::text AS max
       FROM products WHERE is_active = TRUE`,
    ),
  ]);
  return {
    brands: brands.rows.map((r) => r.brand),
    priceRange: {
      min: toNumber(range.rows[0]?.min),
      max: toNumber(range.rows[0]?.max),
    },
  };
}

export async function getCategories(): Promise<Category[]> {
  const result = await query<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    image_url: string | null;
    position: number;
    product_count: number;
  }>(
    `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.position,
            (SELECT COUNT(*)::int FROM products p WHERE p.category_id = c.id AND p.is_active) AS product_count
     FROM categories c
     ORDER BY c.position ASC, c.name ASC`,
  );
  return result.rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    imageUrl: r.image_url,
    position: r.position,
    productCount: r.product_count,
  }));
}

/** Products referenced by the AI assistant and compare — with specs included. */
export async function getProductsByIds(ids: string[]) {
  if (ids.length === 0) return [];
  const result = await query<ProductRow & { specs: unknown }>(
    `SELECT ${CARD_COLUMNS}, p.specs ${CARD_FROM}
     WHERE p.id = ANY($1::uuid[]) AND p.is_active = TRUE`,
    [ids],
  );
  return result.rows.map((row) => ({
    ...mapCard(row),
    specs: Array.isArray(row.specs) ? (row.specs as { label: string; value: string }[]) : [],
  }));
}

/**
 * Recall-oriented keyword search used by the AI tool layer and as the graceful
 * fallback when the Gemini API is not configured or fails. Natural language is
 * tokenized and rows matching ANY keyword are returned (in-stock first).
 */
export async function keywordSearch(text: string, limit = 6): Promise<ProductCard[]> {
  const tokens = tokenizeQuery(text);
  if (tokens.length === 0) return [];

  const result = await searchProducts({
    q: text,
    anyKeyword: true,
    sort: 'smart',
    page: 1,
    limit,
  });
  return result.items;
}

// ---------------------------------------------------------------------------
// Admin operations
// ---------------------------------------------------------------------------

export interface ProductInput {
  name: string;
  slug: string;
  brand: string;
  description: string;
  categoryId: string;
  basePrice: number;
  discountPercentage: number;
  isActive: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  specs: { label: string; value: string }[];
  tags: string[];
  images: { url: string; alt?: string }[];
  stockQuantity: number;
  lowStockThreshold: number;
}

export async function adminListProducts(search: { q?: string; category?: string; page: number; limit: number }) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const push = (v: unknown): string => {
    params.push(v);
    return `$${params.length}`;
  };
  if (search.q && search.q.trim()) {
    const like = push(`%${search.q.trim()}%`);
    conditions.push(`(p.name ILIKE ${like} OR p.brand ILIKE ${like} OR p.slug ILIKE ${like})`);
  }
  if (search.category) {
    conditions.push(`p.category_id = ${push(search.category)}::uuid`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(100, Math.max(1, search.limit));
  const offset = (Math.max(1, search.page) - 1) * limit;

  const result = await query<ProductRow & {
    is_active: boolean;
    category_id: string;
    specs: unknown;
    total_count: number;
  }>(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
            COALESCE(i.stock_quantity, 0) AS stock_quantity,
            (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.position ASC LIMIT 1) AS image_url,
            COUNT(*) OVER() AS total_count
     FROM products p
     JOIN categories c ON c.id = p.category_id
     LEFT JOIN inventory i ON i.product_id = p.id
     ${where}
     ORDER BY p.created_at DESC
     LIMIT ${push(limit)} OFFSET ${push(offset)}`,
    params,
  );
  const total = result.rows.length ? Number(result.rows[0].total_count ?? 0) : 0;
  return {
    items: result.rows.map((r) => ({
      ...mapCard(r),
      isActive: r.is_active,
      categoryId: r.category_id,
    })),
    total,
    page: Math.max(1, search.page),
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

async function assertCategoryExists(categoryId: string): Promise<void> {
  const result = await query('SELECT 1 FROM categories WHERE id = $1', [categoryId]);
  if (result.rows.length === 0) {
    throw AppError.badRequest('The selected category does not exist.');
  }
}

export async function createProduct(input: ProductInput): Promise<string> {
  await assertCategoryExists(input.categoryId);
  return withTransaction(async (client) => {
    let productId: string;
    try {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO products (name, slug, brand, description, category_id, base_price,
                              discount_percentage, is_active, is_featured, is_trending,
                              is_best_seller, is_new_arrival, specs, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14)
         RETURNING id`,
        [
          input.name,
          input.slug,
          input.brand,
          input.description,
          input.categoryId,
          input.basePrice.toFixed(2),
          input.discountPercentage.toFixed(2),
          input.isActive,
          input.isFeatured,
          input.isTrending,
          input.isBestSeller,
          input.isNewArrival,
          JSON.stringify(input.specs),
          input.tags,
        ],
      );
      productId = inserted.rows[0].id;
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw AppError.conflict('A product with that slug already exists.');
      }
      throw err;
    }

    await insertImages(client, productId, input);
    await client.query(
      `INSERT INTO inventory (product_id, stock_quantity, low_stock_threshold) VALUES ($1, $2, $3)`,
      [productId, input.stockQuantity, input.lowStockThreshold],
    );
    return productId;
  });
}

export async function updateProduct(productId: string, input: ProductInput): Promise<void> {
  await assertCategoryExists(input.categoryId);
  await withTransaction(async (client) => {
    const updated = await client.query<{ id: string }>(
      `UPDATE products SET
         name = $2, slug = $3, brand = $4, description = $5, category_id = $6,
         base_price = $7, discount_percentage = $8, is_active = $9, is_featured = $10,
         is_trending = $11, is_best_seller = $12, is_new_arrival = $13,
         specs = $14::jsonb, tags = $15, updated_at = now()
       WHERE id = $1
       RETURNING id`,
      [
        productId,
        input.name,
        input.slug,
        input.brand,
        input.description,
        input.categoryId,
        input.basePrice.toFixed(2),
        input.discountPercentage.toFixed(2),
        input.isActive,
        input.isFeatured,
        input.isTrending,
        input.isBestSeller,
        input.isNewArrival,
        JSON.stringify(input.specs),
        input.tags,
      ],
    );
    if (updated.rows.length === 0) throw AppError.notFound('Product not found.');

    await client.query(`DELETE FROM product_images WHERE product_id = $1`, [productId]);
    await insertImages(client, productId, input);

    const inv = await client.query(
      `INSERT INTO inventory (product_id, stock_quantity, low_stock_threshold)
       VALUES ($1, $2, $3)
       ON CONFLICT (product_id) DO UPDATE
         SET stock_quantity = $2, low_stock_threshold = $3, updated_at = now()`,
      [productId, input.stockQuantity, input.lowStockThreshold],
    );
    void inv;
  });
}

async function insertImages(client: Queryable, productId: string, input: ProductInput): Promise<void> {
  let position = 0;
  for (const image of input.images) {
    await client.query(
      `INSERT INTO product_images (product_id, url, alt_text, position) VALUES ($1, $2, $3, $4)`,
      [productId, image.url, image.alt ?? input.name, position],
    );
    position += 1;
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const result = await query(`DELETE FROM products WHERE id = $1 RETURNING id`, [productId]);
  if (result.rows.length === 0) throw AppError.notFound('Product not found.');
}

// ---------------------------------------------------------------------------
// Category administration
// ---------------------------------------------------------------------------

export interface CategoryInput {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  position: number;
}

export async function createCategory(input: CategoryInput): Promise<string> {
  try {
    const result = await query<{ id: string }>(
      `INSERT INTO categories (name, slug, description, image_url, position)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [input.name, input.slug, input.description ?? null, input.imageUrl ?? null, input.position],
    );
    return result.rows[0].id;
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw AppError.conflict('A category with that slug already exists.');
    }
    throw err;
  }
}

export async function updateCategory(categoryId: string, input: CategoryInput): Promise<void> {
  try {
    const result = await query(
      `UPDATE categories SET name = $2, slug = $3, description = $4, image_url = $5, position = $6
       WHERE id = $1 RETURNING id`,
      [categoryId, input.name, input.slug, input.description ?? null, input.imageUrl ?? null, input.position],
    );
    if (result.rows.length === 0) throw AppError.notFound('Category not found.');
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw AppError.conflict('A category with that slug already exists.');
    }
    throw err;
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const inUse = await query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM products WHERE category_id = $1`,
    [categoryId],
  );
  if (inUse.rows[0].count > 0) {
    throw AppError.conflict(
      `This category still has ${inUse.rows[0].count} product(s). Move or delete them first.`,
    );
  }
  const result = await query(`DELETE FROM categories WHERE id = $1 RETURNING id`, [categoryId]);
  if (result.rows.length === 0) throw AppError.notFound('Category not found.');
}

export async function adminUpdateInventory(
  productId: string,
  stockQuantity: number,
  lowStockThreshold?: number,
): Promise<void> {
  const product = await query(`SELECT id FROM products WHERE id = $1::uuid`, [productId]);
  if (product.rows.length === 0) throw AppError.notFound('Product not found.');
  await query(
    `INSERT INTO inventory (product_id, stock_quantity, low_stock_threshold)
     VALUES ($1::uuid, $2, $3)
     ON CONFLICT (product_id) DO UPDATE
       SET stock_quantity = $2,
           low_stock_threshold = COALESCE($3, inventory.low_stock_threshold),
           updated_at = now()`,
    [productId, stockQuantity, lowStockThreshold ?? null],
  );
}
