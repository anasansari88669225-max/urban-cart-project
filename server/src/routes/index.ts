import { Router } from 'express';
import { productsRouter } from './products.js';
import { categoriesRouter } from './categories.js';
import { cartRouter } from './cart.js';
import { wishlistRouter } from './wishlist.js';
import { ordersRouter } from './orders.js';
import { reviewsRouter } from './reviews.js';
import { addressesRouter } from './addresses.js';
import { authRouter } from './auth.js';
import { aiRouter } from './ai.js';
import { newsletterRouter } from './newsletter.js';
import { contactRouter } from './contact.js';
import { adminRouter } from './admin.js';

export const apiRouter = Router();

apiRouter.use('/products', productsRouter);
apiRouter.use('/categories', categoriesRouter);
apiRouter.use('/cart', cartRouter);
apiRouter.use('/wishlist', wishlistRouter);
apiRouter.use('/orders', ordersRouter);
apiRouter.use('/reviews', reviewsRouter);
apiRouter.use('/addresses', addressesRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/ai', aiRouter);
apiRouter.use('/newsletter', newsletterRouter);
apiRouter.use('/contact', contactRouter);
apiRouter.use('/admin', adminRouter);
