import { Router } from 'express';
import { z } from 'zod';
import { created, ok } from '../utils/api.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { addToCart, clearCart, getCart, mergeGuestCart, removeCartItem, updateCartItem } from '../services/cartService.js';

export const cartRouter = Router();

cartRouter.use(requireAuth);

const uuid = z.string().uuid();

cartRouter.get('/', async (req, res) => {
  ok(res, await getCart(req.user!.id));
});

const addItemSchema = z.object({
  productId: uuid,
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

cartRouter.post('/items', validate(addItemSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof addItemSchema>;
  created(res, await addToCart(req.user!.id, body.productId, body.quantity));
});

cartRouter.patch('/items/:itemId', validate(z.object({ quantity: z.coerce.number().int().min(1).max(99) }), 'body'), async (req, res) => {
  const body = req.validated!.body as { quantity: number };
  ok(res, await updateCartItem(req.user!.id, req.params.itemId, body.quantity));
});

cartRouter.delete('/items/:itemId', async (req, res) => {
  ok(res, await removeCartItem(req.user!.id, req.params.itemId));
});

cartRouter.delete('/', async (req, res) => {
  ok(res, await clearCart(req.user!.id));
});

const mergeSchema = z.object({
  items: z
    .array(z.object({ productId: uuid, quantity: z.coerce.number().int().min(1).max(99) }))
    .max(50),
});

cartRouter.post('/merge', validate(mergeSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof mergeSchema>;
  created(res, await mergeGuestCart(req.user!.id, body.items));
});
