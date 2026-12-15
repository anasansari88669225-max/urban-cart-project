import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { applyMigrations } from './migrate.js';
import { seed } from './seed.js';

const { Client } = pg;

/**
 * Full data reset: empties every business table (keeping the schema), re-runs
 * pending migrations and re-seeds the catalog. Requires the explicit
 * RESET_CONFIRM=yes flag so it cannot be triggered accidentally.
 *
 *   RESET_CONFIRM=yes npm run db:reset
 */
async function main(): Promise<void> {
  if (process.env.RESET_CONFIRM !== 'yes') {
    console.error('This will DELETE all data (accounts, orders, chats) and re-seed the demo catalog.');
    console.error('Set RESET_CONFIRM=yes to confirm, e.g.  RESET_CONFIRM=yes npm run db:reset');
    process.exit(1);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  await client.query(`
    TRUNCATE TABLE
      ai_messages, ai_conversations,
      order_items, orders,
      reviews, cart_items, carts,
      wishlist_items, wishlists,
      addresses, inventory, product_images, products, categories,
      newsletter_subscribers, contact_messages, profiles
    RESTART IDENTITY CASCADE
  `);
  await client.end();
  console.log('✔ All data truncated.');

  const migrationResult = await applyMigrations(databaseUrl);
  for (const file of migrationResult.applied) console.log(`✔ applied   ${file}`);

  const seedResult = await seed(databaseUrl);
  console.log(`✔ ${seedResult.products} products, ${seedResult.reviews} reviews seeded.`);
  console.log('\nReminder: profiles were truncated — sign in once, then re-promote your admin:');
  console.log('  npm run make-admin -- your@email.com');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
