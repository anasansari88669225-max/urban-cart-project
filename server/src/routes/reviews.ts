import { Router } from 'express';
import { z } from 'zod';
import { created } from '../utils/api.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createReview } from '../services/reviewService.js';

export const reviewsRouter = Router();

const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).default(''),
  body: z.string().trim().min(4).max(2000),
});

reviewsRouter.post('/product/:productId', requireAuth, validate(createReviewSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof createReviewSchema>;
  const authorName =
    req.user!.fullName?.trim() || req.user!.email.split('@')[0];
  const result = await createReview(req.user!.id, req.params.productId, {
    rating: body.rating,
    title: body.title,
    body: body.body,
    authorName,
  });
  created(res, result);
});
