import { Router } from 'express';
import { created, ok } from '../utils/api.js';
import { requireAuth } from '../middleware/auth.js';
import { getWishlist, toggleWishlist } from '../services/wishlistService.js';

export const wishlistRouter = Router();

wishlistRouter.use(requireAuth);

wishlistRouter.get('/', async (req, res) => {
  ok(res, await getWishlist(req.user!.id));
});

wishlistRouter.post('/toggle/:productId', async (req, res) => {
  created(res, await toggleWishlist(req.user!.id, req.params.productId));
});
