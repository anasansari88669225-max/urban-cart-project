import { Router } from 'express';
import { z } from 'zod';
import { created } from '../utils/api.js';
import { validate } from '../middleware/validate.js';
import { newsletterLimiter } from '../middleware/rateLimiters.js';
import { subscribeToNewsletter } from '../services/newsletterService.js';

export const newsletterRouter = Router();

const subscribeSchema = z.object({
  email: z.string().trim().email().max(200).toLowerCase(),
});

newsletterRouter.post(
  '/subscribe',
  newsletterLimiter,
  validate(subscribeSchema, 'body'),
  async (req, res) => {
    const body = req.validated!.body as z.infer<typeof subscribeSchema>;
    const status = await subscribeToNewsletter(body.email);
    created(res, {
      status,
      message:
        status === 'subscribed'
          ? 'Welcome aboard! Check your inbox for your 10% welcome code.'
          : status === 'reactivated'
            ? 'Welcome back — you are subscribed again.'
            : 'You are already on the list. Keep an eye on your inbox.',
    });
  },
);
