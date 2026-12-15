import { Router } from 'express';
import { z } from 'zod';
import { ok } from '../utils/api.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getProfile, updateProfile } from '../services/profileService.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, async (req, res) => {
  ok(res, await getProfile(req.user!.id));
});

const updateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
});

authRouter.patch('/me', requireAuth, validate(updateSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof updateSchema>;
  ok(res, await updateProfile(req.user!.id, body));
});
