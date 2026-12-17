import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { uploadImageToImgBB } from '../../utils/imgbb.js';
import { CategoryStatus } from './category.model.js';
import * as categoryService from './category.service.js';
import {
  validateCreateCategory,
  validateUpdateCategory,
} from './category.validation.js';

const getUploadedImageUrl = async (
  req: Request
): Promise<string | undefined> => {
  if (!req.file) return undefined;
  return uploadImageToImgBB(
    req.file.buffer,
    req.file.originalname,
    req.file.mimetype
  );
};

export const createCategoryHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const input = validateCreateCategory(
      (req.body ?? {}) as Record<string, unknown>
    );
    const uploadedImageUrl = await getUploadedImageUrl(req);
    const category = await categoryService.createCategory(input, uploadedImageUrl);

    res
      .status(201)
      .json(
        new ApiResponse(201, { category }, 'Waste category created successfully.')
      );
  } catch (error) {
    next(error);
  }
};

export const getAdminCategoriesHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search : undefined;
    const rawStatus = req.query.status;

    let status: CategoryStatus | undefined;
    if (rawStatus === 'active' || rawStatus === 'inactive') {
      status = rawStatus;
    } else if (rawStatus !== undefined && rawStatus !== '' && rawStatus !== 'all') {
      throw new ApiError(400, 'Invalid status filter.');
    }

    const categories = await categoryService.getAdminCategories({
      search,
      status,
    });

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { categories },
          'Waste categories retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const getActiveCategoriesHandler = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const categories = await categoryService.getActiveCategories();

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { categories },
          'Active waste categories retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const getCategoryByIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const category = await categoryService.getCategoryById(String(req.params.id));

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { category },
          'Waste category retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const updateCategoryHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const input = validateUpdateCategory(
      (req.body ?? {}) as Record<string, unknown>
    );
    const uploadedImageUrl = await getUploadedImageUrl(req);
    const category = await categoryService.updateCategory(
      String(req.params.id),
      input,
      uploadedImageUrl
    );

    res
      .status(200)
      .json(
        new ApiResponse(200, { category }, 'Waste category updated successfully.')
      );
  } catch (error) {
    next(error);
  }
};

export const deleteCategoryHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await categoryService.deleteCategory(String(req.params.id));

    res
      .status(200)
      .json(
        new ApiResponse(200, result, 'Waste category deleted successfully.')
      );
  } catch (error) {
    next(error);
  }
};
