import { Router } from 'express';
import { z } from 'zod';
import { ok } from '../utils/api.js';
import { validate } from '../middleware/validate.js';
import {
  getCategories,
  getFacets,
  getHomepageCollections,
  getProductsByIds,
  getProductBySlug,
  searchProducts,
  SORT_KEYS,
} from '../services/productService.js';

export const productsRouter = Router();

const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  brands: z
    .string()
    .max(400)
    .optional()
    .transform((v) =>
      v ? v.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20) : undefined,
    ),
  minPrice: z.coerce.number().min(0).max(100000).optional(),
  maxPrice: z.coerce.number().min(0).max(100000).optional(),
  minRating: z.coerce.number().min(1).max(5).optional(),
  inStock: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  sort: z.enum(SORT_KEYS as [string, ...string[]]).optional().default('featured'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(48).optional().default(12),
});

productsRouter.get('/', validate(listQuerySchema, 'query'), async (req, res) => {
  const q = req.validated!.query as z.infer<typeof listQuerySchema>;
  const result = await searchProducts({
    q: q.q,
    category: q.category,
    brands: q.brands,
    minPrice: q.minPrice,
    maxPrice: q.maxPrice,
    minRating: q.minRating,
    inStock: q.inStock,
    sort: q.sort as (typeof SORT_KEYS)[number],
    page: q.page,
    limit: q.limit,
  });
  ok(res, result);
});

productsRouter.get('/facets', async (_req, res) => {
  const [facets, categories] = await Promise.all([getFacets(), getCategories()]);
  ok(res, { brands: facets.brands, priceRange: facets.priceRange, categories });
});

productsRouter.get('/home', async (_req, res) => {
  const collections = await getHomepageCollections();
  ok(res, collections);
});

/**
 * Batch lookup for client-side state that only stores product ids
 * (guest cart, compare tray). Public read-only catalog data.
 */
const batchSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(60) });
productsRouter.post('/batch', validate(batchSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof batchSchema>;
  ok(res, await getProductsByIds(body.ids));
});

productsRouter.get('/:slug', async (req, res) => {
  const product = await getProductBySlug(req.params.slug);
  ok(res, product);
});
