import { fromNodeHeaders } from 'better-auth/node';
import { NextFunction, Request, Response, Router } from 'express';
import { getAuth } from '../config/auth.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { uploadCategoryImage } from '../middlewares/upload.middleware.js';
import { categoryAdminRoutes } from '../modules/categories/category.route.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { toApiError } from '../utils/authError.js';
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

/** Only admins can create operator accounts. */
router.post(
  '/operators',
  requireAuth,
  requireRole('admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, email, password, phone } = req.body as Record<string, unknown>;
      if (
        typeof name !== 'string' ||
        !name.trim() ||
        typeof email !== 'string' ||
        !email.trim() ||
        typeof password !== 'string' ||
        !password ||
        typeof phone !== 'string' ||
        !phone.trim()
      ) {
        throw new ApiError(400, 'Name, email, password, and phone are required.');
      }

      const result = await getAuth().api.createUser({
        body: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          role: 'operator',
          data: { phone: phone.trim() },
        },
        headers: fromNodeHeaders(req.headers),
      });

      res.status(201).json({
        success: true,
        message: 'Operator account created.',
        data: {
          user: {
            id: result.user.id,
            name: result.user.name,
            email: result.user.email,
            role: result.user.role,
          },
        },
      });
    } catch (error) {
      next(toApiError(error, 'Unable to create operator account.'));
    }
  }
);

export default router;
