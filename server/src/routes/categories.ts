import { Router } from 'express';
import { ok } from '../utils/api.js';
import { getCategories } from '../services/productService.js';

export const categoriesRouter = Router();

categoriesRouter.get('/', async (_req, res) => {
  ok(res, await getCategories());
});
