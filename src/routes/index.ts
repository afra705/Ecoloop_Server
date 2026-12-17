import { NextFunction, Request, Response, Router } from 'express';
import { getDB } from '../config/db.js';
import { categoryPublicRoutes } from '../modules/categories/category.route.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/categories', categoryPublicRoutes);

router.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to EcoLoop API v1',
    endpoints: {
      health: '/api/v1/health',
    },
  });
});

router.get('/health', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const db = getDB();
    await db.command({ ping: 1 });

    res.status(200).json({
      success: true,
      message: 'EcoLoop API is healthy',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
