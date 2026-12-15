import { Router } from 'express';
import { z } from 'zod';
import { created } from '../utils/api.js';
import { validate } from '../middleware/validate.js';
import { contactLimiter } from '../middleware/rateLimiters.js';
import { createContactMessage } from '../services/newsletterService.js';

export const contactRouter = Router();

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(10).max(4000),
});

contactRouter.post('/', contactLimiter, validate(contactSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof contactSchema>;
  await createContactMessage(body);
  created(res, { message: 'Thanks for reaching out — our team will reply within one business day.' });
});
