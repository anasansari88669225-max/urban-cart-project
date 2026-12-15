import { Router } from 'express';
import { z } from 'zod';
import { created, ok } from '../utils/api.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getAdminOverview, adminGetCustomer, adminListCustomers } from '../services/adminService.js';
import {
  adminListProducts,
  createProduct,
  deleteProduct,
  updateProduct,
  adminUpdateInventory,
  createCategory,
  deleteCategory,
  updateCategory,
  getCategories,
  type ProductInput,
} from '../services/productService.js';
import { adminListOrders, adminGetOrder, adminUpdateOrderStatus, ORDER_STATUSES } from '../services/orderService.js';
import { adminListReviews, adminSetReviewApproval, adminDeleteReview } from '../services/reviewService.js';
import { adminListSubscribers, adminListContactMessages, adminSetMessageStatus } from '../services/newsletterService.js';

export const adminRouter = Router();

// Everything under /api/admin requires a signed-in administrator. The check
// is enforced server-side (profile.is_admin); customers cannot reach these
// endpoints even by crafting requests.
adminRouter.use(requireAuth, requireAdmin);

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

// --------------------------- Overview ----------------------------------------
adminRouter.get('/overview', async (_req, res) => {
  ok(res, await getAdminOverview());
});

// --------------------------- Products ----------------------------------------
const productQuery = pageQuery.extend({
  q: z.string().trim().max(120).optional(),
  category: z.string().uuid().optional(),
});

adminRouter.get('/products', validate(productQuery, 'query'), async (req, res) => {
  const q = req.validated!.query as z.infer<typeof productQuery>;
  ok(res, await adminListProducts({ q: q.q, category: q.category, page: q.page, limit: q.limit }));
});

const specSchema = z.object({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(200),
});

const productBodySchema = z.object({
  name: z.string().trim().min(2).max(200),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(220)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes.'),
  brand: z.string().trim().min(1).max(100),
  description: z.string().trim().min(10).max(4000),
  categoryId: z.string().uuid(),
  basePrice: z.coerce.number().min(0.01).max(100000),
  discountPercentage: z.coerce.number().min(0).max(95).default(0),
  isActive: z.coerce.boolean().default(true),
  isFeatured: z.coerce.boolean().default(false),
  isTrending: z.coerce.boolean().default(false),
  isBestSeller: z.coerce.boolean().default(false),
  isNewArrival: z.coerce.boolean().default(false),
  specs: z.array(specSchema).max(30).default([]),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1).max(500),
        alt: z.string().trim().max(200).optional(),
      }),
    )
    .min(1)
    .max(8),
  stockQuantity: z.coerce.number().int().min(0).max(100000),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).default(5),
});

function toProductInput(body: z.infer<typeof productBodySchema>): ProductInput {
  return {
    name: body.name,
    slug: body.slug,
    brand: body.brand,
    description: body.description,
    categoryId: body.categoryId,
    basePrice: body.basePrice,
    discountPercentage: body.discountPercentage,
    isActive: body.isActive,
    isFeatured: body.isFeatured,
    isTrending: body.isTrending,
    isBestSeller: body.isBestSeller,
    isNewArrival: body.isNewArrival,
    specs: body.specs,
    tags: body.tags,
    images: body.images,
    stockQuantity: body.stockQuantity,
    lowStockThreshold: body.lowStockThreshold,
  };
}

adminRouter.post('/products', validate(productBodySchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof productBodySchema>;
  const id = await createProduct(toProductInput(body));
  created(res, { id });
});

adminRouter.put('/products/:id', validate(productBodySchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof productBodySchema>;
  await updateProduct(req.params.id, toProductInput(body));
  ok(res, { updated: true });
});

adminRouter.delete('/products/:id', async (req, res) => {
  await deleteProduct(req.params.id);
  ok(res, { deleted: true });
});

// --------------------------- Inventory ---------------------------------------
const inventorySchema = z.object({
  stockQuantity: z.coerce.number().int().min(0).max(100000),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
});

adminRouter.patch('/inventory/:productId', validate(inventorySchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof inventorySchema>;
  await adminUpdateInventory(req.params.productId, body.stockQuantity, body.lowStockThreshold);
  ok(res, { updated: true });
});

// --------------------------- Categories --------------------------------------
adminRouter.get('/categories', async (_req, res) => {
  ok(res, await getCategories());
});

const categoryBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes.'),
  description: z.string().trim().max(500).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  position: z.coerce.number().int().min(0).max(999).default(0),
});

adminRouter.post('/categories', validate(categoryBodySchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof categoryBodySchema>;
  created(res, { id: await createCategory(body) });
});

adminRouter.put('/categories/:id', validate(categoryBodySchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof categoryBodySchema>;
  await updateCategory(req.params.id, body);
  ok(res, { updated: true });
});

adminRouter.delete('/categories/:id', async (req, res) => {
  await deleteCategory(req.params.id);
  ok(res, { deleted: true });
});

// --------------------------- Orders ------------------------------------------
const ordersQuery = pageQuery.extend({
  status: z.enum(ORDER_STATUSES as unknown as [string, ...string[]]).optional(),
  q: z.string().trim().max(120).optional(),
});

adminRouter.get('/orders', validate(ordersQuery, 'query'), async (req, res) => {
  const q = req.validated!.query as z.infer<typeof ordersQuery>;
  ok(res, await adminListOrders({ status: q.status, q: q.q, page: q.page, limit: q.limit }));
});

adminRouter.get('/orders/:id', async (req, res) => {
  ok(res, await adminGetOrder(req.params.id));
});

adminRouter.patch(
  '/orders/:id/status',
  validate(z.object({ status: z.enum(ORDER_STATUSES as unknown as [string, ...string[]]) }), 'body'),
  async (req, res) => {
    const body = req.validated!.body as { status: string };
    await adminUpdateOrderStatus(req.params.id, body.status);
    ok(res, { updated: true });
  },
);

// --------------------------- Customers ---------------------------------------
adminRouter.get(
  '/customers',
  validate(pageQuery.extend({ q: z.string().trim().max(120).optional() }), 'query'),
  async (req, res) => {
    const q = req.validated!.query as z.infer<typeof pageQuery> & { q?: string };
    ok(res, await adminListCustomers(q.q, q.page, q.limit));
  },
);

adminRouter.get('/customers/:id', async (req, res) => {
  ok(res, await adminGetCustomer(req.params.id));
});

// --------------------------- Reviews -----------------------------------------
adminRouter.get(
  '/reviews',
  validate(pageQuery.extend({ productId: z.string().uuid().optional() }), 'query'),
  async (req, res) => {
    const q = req.validated!.query as z.infer<typeof pageQuery> & { productId?: string };
    ok(res, await adminListReviews({ productId: q.productId, page: q.page, limit: q.limit }));
  },
);

adminRouter.patch(
  '/reviews/:id',
  validate(z.object({ isApproved: z.coerce.boolean() }), 'body'),
  async (req, res) => {
    const body = req.validated!.body as { isApproved: boolean };
    await adminSetReviewApproval(req.params.id, body.isApproved);
    ok(res, { updated: true });
  },
);

adminRouter.delete('/reviews/:id', async (req, res) => {
  await adminDeleteReview(req.params.id);
  ok(res, { deleted: true });
});

// --------------------------- Newsletter & messages ---------------------------
adminRouter.get('/newsletter', validate(pageQuery, 'query'), async (req, res) => {
  const q = req.validated!.query as z.infer<typeof pageQuery>;
  ok(res, await adminListSubscribers(q.page, q.limit));
});

adminRouter.get('/contact-messages', validate(pageQuery, 'query'), async (req, res) => {
  const q = req.validated!.query as z.infer<typeof pageQuery>;
  ok(res, await adminListContactMessages(q.page, q.limit));
});

adminRouter.patch(
  '/contact-messages/:id',
  validate(z.object({ status: z.enum(['new', 'read', 'archived']) }), 'body'),
  async (req, res) => {
    const body = req.validated!.body as { status: 'new' | 'read' | 'archived' };
    await adminSetMessageStatus(req.params.id, body.status);
    ok(res, { updated: true });
  },
);
