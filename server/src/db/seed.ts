import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { CATALOG_CATEGORIES, CATALOG_PRODUCTS } from './catalog.js';

const { Client } = pg;

/**
 * Seeds the store catalog (categories, products, images, inventory, reviews)
 * from the curated starter catalog. Safe to re-run: it replaces the catalog
 * while leaving customer data (accounts, orders, conversations) untouched.
 */
async function seed(databaseUrl: string): Promise<{ products: number; reviews: number }> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query('BEGIN');

    // Replace the catalog. Cart/wishlist rows for deleted products cascade away;
    // orders keep their price/name snapshots.
    await client.query(`DELETE FROM products`);
    await client.query(`DELETE FROM categories`);

    const categoryIds = new Map<string, string>();
    for (const category of CATALOG_CATEGORIES) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO categories (name, slug, description, image_url, position)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [
          category.name,
          category.slug,
          category.description,
          `/images/categories/${category.slug}.jpg`,
          category.position,
        ],
      );
      categoryIds.set(category.slug, inserted.rows[0].id);
    }

    let reviewCount = 0;
    for (const product of CATALOG_PRODUCTS) {
      const categoryId = categoryIds.get(product.categorySlug);
      if (!categoryId) throw new Error(`Unknown category ${product.categorySlug}`);

      const productRow = await client.query<{ id: string }>(
        `INSERT INTO products (name, slug, brand, description, category_id, base_price,
                              discount_percentage, is_active, is_featured, is_trending,
                              is_best_seller, is_new_arrival, specs, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, $9, $10, $11, $12::jsonb, $13)
         RETURNING id`,
        [
          product.name,
          product.slug,
          product.brand,
          product.description,
          categoryId,
          product.basePrice.toFixed(2),
          product.discountPercentage.toFixed(2),
          product.isFeatured,
          product.isTrending,
          product.isBestSeller,
          product.isNewArrival,
          JSON.stringify(product.specs),
          product.tags,
        ],
      );
      const productId = productRow.rows[0].id;

      // Every product registers up to 3 gallery images. The image pipeline
      // guarantees these files exist in client/public/images/products/.
      const views = ['front view', 'detail view', 'in use'];
      for (let i = 0; i < views.length; i += 1) {
        await client.query(
          `INSERT INTO product_images (product_id, url, alt_text, position)
           VALUES ($1, $2, $3, $4)`,
          [
            productId,
            `/images/products/${product.slug}-${i + 1}.jpg`,
            `${product.name} by ${product.brand} — ${views[i]}`,
            i,
          ],
        );
      }

      await client.query(
        `INSERT INTO inventory (product_id, stock_quantity, low_stock_threshold)
         VALUES ($1, $2, $3)`,
        [productId, product.stockQuantity, product.lowStockThreshold],
      );

      for (const review of product.reviews) {
        await client.query(
          `INSERT INTO reviews (product_id, user_id, author_name, rating, title, body, verified_purchase, is_approved)
           VALUES ($1, NULL, $2, $3, $4, $5, FALSE, TRUE)`,
          [productId, review.author, review.rating, review.title, review.body],
        );
        reviewCount += 1;
      }
    }

    await client.query('COMMIT');
    return { products: CATALOG_PRODUCTS.length, reviews: reviewCount };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env and configure it.');
    process.exit(1);
  }
  console.log('Seeding Urban Cart catalog…');
  const result = await seed(databaseUrl);
  console.log(`✔ ${result.products} products, ${result.reviews} reviews, ${CATALOG_CATEGORIES.length} categories seeded.`);
  console.log('Tip: promote your account to admin with  npm run make-admin -- your@email.com');
}

// Run when executed directly (npm run db:seed).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

export { seed };
