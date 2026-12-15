import { Router } from 'express';
import { z } from 'zod';
import { created, ok } from '../utils/api.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createAddress, deleteAddress, listAddresses, setDefaultAddress } from '../services/addressService.js';

export const addressesRouter = Router();

addressesRouter.use(requireAuth);

const addressSchema = z.object({
  label: z.string().trim().min(1).max(60).default('Home'),
  recipientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().or(z.literal('')),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(100).default('United States'),
  isDefault: z.coerce.boolean().default(false),
});

addressesRouter.get('/', async (req, res) => {
  ok(res, await listAddresses(req.user!.id));
});

addressesRouter.post('/', validate(addressSchema, 'body'), async (req, res) => {
  const body = req.validated!.body as z.infer<typeof addressSchema>;
  created(res, await createAddress(req.user!.id, { ...body, line2: body.line2 || undefined }));
});

addressesRouter.patch('/:id/default', async (req, res) => {
  await setDefaultAddress(req.user!.id, req.params.id);
  ok(res, await listAddresses(req.user!.id));
});

addressesRouter.delete('/:id', async (req, res) => {
  await deleteAddress(req.user!.id, req.params.id);
  ok(res, await listAddresses(req.user!.id));
});
