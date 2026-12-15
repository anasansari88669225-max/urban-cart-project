import { Router } from 'express';
import { z } from 'zod';
import { created, ok } from '../utils/api.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getOrderById, getOrderByNumber, listOrders, placeOrder } from '../services/orderService.js';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50),
  shipping: z.object({
    contactName: z.string().trim().min(2).max(120),
    contactEmail: z.string().trim().email().max(200),
    contactPhone: z.string().trim().min(6).max(30),
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional().or(z.literal('')),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().min(3).max(20),
    country: z.string().trim().min(2).max(100).default('United States'),
  }),
  paymentMethod: z.literal('cod'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

ordersRouter.post('/', validate(checkoutSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof checkoutSchema>;
  const order = await placeOrder(
    req.user!.id,
    body.items,
    { ...body.shipping, line2: body.shipping.line2 || undefined },
    body.notes || undefined,
  );
  // 201: the order has really been persisted and stock decremented.
  created(res, order);
});

ordersRouter.get('/', async (req, res) => {
  ok(res, await listOrders(req.user!.id));
});

ordersRouter.get('/number/:orderNumber', async (req, res) => {
  ok(res, await getOrderByNumber(req.user!.id, req.params.orderNumber));
});

ordersRouter.get('/:id', async (req, res) => {
  ok(res, await getOrderById(req.user!.id, req.params.id));
});
