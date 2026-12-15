import { getCategories, getProductBySlug, keywordSearch, searchProducts } from '../productService.js';
import { query } from '../../db/pool.js';
import { AppError } from '../../utils/AppError.js';

/**
 * The tool layer bridges Gemini function calling to REAL database queries.
 * The model can only see the catalog through these functions — it has no way
 * to invent products, prices or stock levels.
 */

// ---------------------------------------------------------------------------
// Small in-process caches for catalog facts the assistant asks for constantly.
// Categories change rarely (admin edits), so a short TTL keeps AI answers fast
// without ever going stale for long.
// ---------------------------------------------------------------------------

const CATEGORY_CACHE_TTL_MS = 60_000;
let categoryCache: { at: number; value: Awaited<ReturnType<typeof getCategories>> } | null = null;

async function getCategoriesCached(): Promise<Awaited<ReturnType<typeof getCategories>>> {
  if (categoryCache && Date.now() - categoryCache.at < CATEGORY_CACHE_TTL_MS) return categoryCache.value;
  const value = await getCategories();
  categoryCache = { at: Date.now(), value };
  return value;
}


// ---------------------------------------------------------------------------
// Declarations (plain JSON Schema, as consumed by ai.interactions.create)
// ---------------------------------------------------------------------------

export interface ToolDeclaration {
  type: 'function';
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export const AI_TOOLS: ToolDeclaration[] = [
  {
    type: 'function',
    name: 'search_catalog',
    description:
      'Search the Urban Cart product catalog. Use for any product request — keywords, budget ranges, ' +
      'categories, brands, ratings or availability. Always call this before recommending products.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free-text keywords, e.g. "noise cancelling headphones" or "gaming".' },
        category: {
          type: 'string',
          description: 'Category slug, e.g. "audio", "computers", "gaming". Use list_categories to discover them.',
        },
        brand: { type: 'string', description: 'Exact brand name, e.g. "Sonique".' },
        max_price: { type: 'number', description: 'Maximum price in USD (inclusive).' },
        min_price: { type: 'number', description: 'Minimum price in USD (inclusive).' },
        min_rating: { type: 'number', description: 'Minimum average rating, 1–5.' },
        in_stock_only: { type: 'boolean', description: 'Only include products currently in stock. Use for alternatives.' },
        limit: { type: 'number', description: 'Max results (1–8). Default 6.' },
      },
      required: [],
    },
  },
  {
    type: 'function',
    name: 'get_product_details',
    description:
      'Get full details for ONE product: description, specifications, price, discount, rating and stock. ' +
      'Accepts the product slug (e.g. "sonique-halo-pro") or its exact name.',
    parameters: {
      type: 'object',
      properties: {
        identifier: { type: 'string', description: 'Product slug or exact name.' },
      },
      required: ['identifier'],
    },
  },
  {
    type: 'function',
    name: 'compare_products',
    description:
      'Compare 2–4 products side by side using real specifications, prices, ratings and stock. ' +
      'Provide slugs (preferred) or exact names.',
    parameters: {
      type: 'object',
      properties: {
        identifiers: {
          type: 'array',
          items: { type: 'string' },
          description: 'Product slugs or exact names (2–4 items).',
        },
      },
      required: ['identifiers'],
    },
  },
  {
    type: 'function',
    name: 'check_availability',
    description: 'Check current stock for one product. Use whenever the customer asks if something is available.',
    parameters: {
      type: 'object',
      properties: {
        identifier: { type: 'string', description: 'Product slug or exact name.' },
      },
      required: ['identifier'],
    },
  },
  {
    type: 'function',
    name: 'list_categories',
    description: 'List the store categories with product counts, for navigation help.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
];

// ---------------------------------------------------------------------------
// Resolvers
// ---------------------------------------------------------------------------

interface ProductRef {
  slug: string;
  name: string;
  brand: string;
  price: number;
  base_price: number;
  discount_percentage: number;
  rating: number;
  review_count: number;
  stock_quantity: number;
  in_stock: boolean;
  category: { name: string; slug: string };
  description?: string;
  specs?: { label: string; value: string }[];
  image_url: string | null;
}

async function resolveProduct(identifier: string): Promise<ProductRef> {
  // 1) exact slug
  try {
    const detail = await getProductBySlug(identifier.trim().toLowerCase());
    return {
      slug: detail.slug,
      name: detail.name,
      brand: detail.brand,
      price: detail.price,
      base_price: detail.basePrice,
      discount_percentage: detail.discountPercentage,
      rating: detail.rating,
      review_count: detail.reviewCount,
      stock_quantity: detail.stockQuantity,
      in_stock: detail.inStock,
      category: { name: detail.categoryName, slug: detail.categorySlug },
      description: detail.description,
      specs: detail.specs,
      image_url: detail.imageUrl,
    };
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
  }

  // 2) best keyword match
  const matches = await keywordSearch(identifier, 1);
  if (matches.length === 0) throw AppError.notFound(`No product found for "${identifier}".`);
  const best = matches[0];
  const detail = await getProductBySlug(best.slug);
  return {
    slug: detail.slug,
    name: detail.name,
    brand: detail.brand,
    price: detail.price,
    base_price: detail.basePrice,
    discount_percentage: detail.discountPercentage,
    rating: detail.rating,
    review_count: detail.reviewCount,
    stock_quantity: detail.stockQuantity,
    in_stock: detail.inStock,
    category: { name: detail.categoryName, slug: detail.categorySlug },
    description: detail.description,
    specs: detail.specs,
    image_url: detail.imageUrl,
  };
}

// ---------------------------------------------------------------------------
// Executors
// ---------------------------------------------------------------------------

export interface ToolOutcome {
  /** Product slugs touched by this call — the orchestrator resolves them to ids. */
  productSlugs: string[];
  result: unknown;
}

export async function executeToolCall(name: string, args: Record<string, unknown>): Promise<ToolOutcome> {
  switch (name) {
    case 'search_catalog': {
      let categorySlug: string | undefined;
      const categoryInput = typeof args.category === 'string' ? args.category.trim() : undefined;
      if (categoryInput) {
        const categories = await getCategoriesCached();
        const match = categories.find(
          (c) => c.slug === categoryInput.toLowerCase() || c.name.toLowerCase() === categoryInput.toLowerCase(),
        );
        categorySlug = match?.slug ?? categoryInput.toLowerCase();
      }

      const results = await searchProducts({
        q: typeof args.query === 'string' && args.query.trim() ? args.query.trim() : undefined,
        category: categorySlug,
        brands: typeof args.brand === 'string' && args.brand.trim() ? [args.brand.trim()] : undefined,
        minPrice: typeof args.min_price === 'number' ? args.min_price : undefined,
        maxPrice: typeof args.max_price === 'number' ? args.max_price : undefined,
        minRating: typeof args.min_rating === 'number' ? args.min_rating : undefined,
        inStock: args.in_stock_only === true,
        anyKeyword: true,
        sort: 'smart',
        limit: Math.min(8, Math.max(1, typeof args.limit === 'number' ? Math.round(args.limit) : 6)),
        page: 1,
      });

      return {
        productSlugs: results.items.map((p) => p.slug),
        result: {
          total_matches: results.total,
          products: results.items.map((p) => ({
            slug: p.slug,
            name: p.name,
            brand: p.brand,
            price_usd: p.price,
            list_price_usd: p.basePrice > p.price ? p.basePrice : undefined,
            rating: p.rating,
            reviews: p.reviewCount,
            in_stock: p.inStock,
            stock_quantity: p.stockQuantity,
            category: p.categorySlug,
            on_sale: p.price < p.basePrice,
            is_new: p.isNewArrival,
            best_seller: p.isBestSeller,
          })),
        },
      };
    }

    case 'get_product_details': {
      const identifier = String(args.identifier ?? '');
      const product = await resolveProduct(identifier);
      return {
        productSlugs: [product.slug], 
        result: {
          slug: product.slug,
          name: product.name,
          brand: product.brand,
          price_usd: product.price,
          list_price_usd: product.base_price > product.price ? product.base_price : undefined,
          discount_percent: product.discount_percentage > 0 ? product.discount_percentage : undefined,
          rating: product.rating,
          reviews: product.review_count,
          in_stock: product.in_stock,
          stock_quantity: product.stock_quantity,
          category: product.category.slug,
          description: product.description,
          specifications: (product.specs ?? []).reduce<Record<string, string>>((acc, s) => {
            acc[s.label] = s.value;
            return acc;
          }, {}),
        },
      };
    }

    case 'compare_products': {
      const identifiers = Array.isArray(args.identifiers) ? args.identifiers.map(String) : [];
      if (identifiers.length < 2 || identifiers.length > 4) {
        return { productSlugs: [], result: { error: 'Provide 2 to 4 products to compare.' } };
      }
      const products: ProductRef[] = [];
      const slugs: string[] = [];
      for (const identifier of identifiers) {
        try {
          const product = await resolveProduct(identifier);
          products.push(product);
          slugs.push(product.slug);
        } catch (err) {
          if (!(err instanceof AppError)) throw err;
        }
      }
      if (products.length < 2) {
        return { productSlugs: [], result: { error: 'Could not find at least two of those products.' } };
      }

      // Union of spec labels for the comparison table.
      const allLabels = new Set<string>();
      for (const p of products) for (const s of p.specs ?? []) allLabels.add(s.label);

      const comparison: Record<string, unknown> = {};
      for (const p of products) {
        const specMap: Record<string, string> = {};
        for (const s of p.specs ?? []) specMap[s.label] = s.value;
        comparison[p.slug] = {
          name: p.name,
          brand: p.brand,
          price_usd: p.price,
          rating: p.rating,
          reviews: p.review_count,
          in_stock: p.in_stock,
          specs: Object.fromEntries([...allLabels].map((label) => [label, specMap[label] ?? '—'])),
        };
      }
      return { productSlugs: slugs, result: { comparison } };
    }

    case 'check_availability': {
      const identifier = String(args.identifier ?? '');
      const product = await resolveProduct(identifier);
      return {
        productSlugs: [product.slug],
        result: {
          slug: product.slug,
          name: product.name,
          price_usd: product.price,
          in_stock: product.in_stock,
          stock_quantity: product.stock_quantity,
          note: product.in_stock
            ? product.stock_quantity <= 5 ? 'Low stock' : 'In stock'
            : 'Out of stock',
        },
      };
    }

    case 'list_categories': {
      const categories = await getCategoriesCached();
      return {
        productSlugs: [],
        result: {
          categories: categories.map((c) => ({
            slug: c.slug,
            name: c.name,
            products: c.productCount,
            description: c.description,
          })),
        },
      };
    }

    default:
      return { productSlugs: [], result: { error: `Unknown tool "${name}".` } };
  }
}

/** Translate slugs (returned by resolve helpers) into concrete product ids. */
export async function slugsToIds(slugs: string[]): Promise<string[]> {
  if (slugs.length === 0) return [];
  const result = await query<{ id: string; slug: string }>(
    `SELECT id, slug FROM products WHERE slug = ANY($1::text[])`,
    [slugs],
  );
  const bySlug = new Map(result.rows.map((r) => [r.slug, r.id]));
  return slugs.map((s) => bySlug.get(s)).filter((id): id is string => Boolean(id));
}
