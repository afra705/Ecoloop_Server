import { NextFunction, Request, Response, Router } from 'express';
import { getDB } from '../config/db.js';

const router = Router();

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
