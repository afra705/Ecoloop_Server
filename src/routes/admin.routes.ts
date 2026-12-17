import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { uploadCategoryImage } from '../middlewares/upload.middleware.js';
import { categoryAdminRoutes } from '../modules/categories/category.route.js';
import { operatorAdminRoutes } from '../modules/operators/operator.route.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { uploadImageToImgBB } from '../utils/imgbb.js';

const router = Router();

router.post(
  '/uploads/image',
  requireAuth,
  requireRole('admin'),
  uploadCategoryImage,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new ApiError(400, 'Please select an image file to upload.');
      }

      const imageUrl = await uploadImageToImgBB(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );

      res
        .status(201)
        .json(
          new ApiResponse(201, { imageUrl }, 'Image uploaded successfully.')
        );
    } catch (error) {
      next(error);
    }
  }
);

router.use('/categories', requireAuth, requireRole('admin'), categoryAdminRoutes);
router.use('/operators', requireAuth, requireRole('admin'), operatorAdminRoutes);

export default router;
