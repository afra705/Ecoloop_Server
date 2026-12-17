import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError.js';

/**
 * Role-based authorization middleware placeholder.
 * Will enforce user roles once authentication is implemented.
 */
export const requireRole = (..._roles: string[]) => {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    next(new ApiError(501, 'Role authorization middleware is not implemented yet.'));
  };
};
