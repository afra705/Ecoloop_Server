import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError.js';

/**
 * Authentication middleware placeholder.
 * Will verify Better Auth / JWT sessions once the auth module is implemented.
 */
export const requireAuth = (
  _req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new ApiError(501, 'Authentication middleware is not implemented yet.'));
};
