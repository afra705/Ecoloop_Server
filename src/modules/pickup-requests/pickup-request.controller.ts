import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as pickupRequestService from './pickup-request.service.js';
import { validateCreatePickupRequest } from './pickup-request.validation.js';

export const createPickupRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const input = validateCreatePickupRequest(
      (req.body ?? {}) as Record<string, unknown>
    );
    const request = await pickupRequestService.createPickupRequest(user, input);

    res
      .status(201)
      .json(
        new ApiResponse(
          201,
          { request },
          'Waste collection request submitted successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const listCustomerPickupRequestsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const requests = await pickupRequestService.listCustomerPickupRequests(
      user.id
    );

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { requests },
          'Your pickup requests retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const getCustomerPickupRequestByIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const request = await pickupRequestService.getCustomerPickupRequestById(
      user.id,
      String(req.params.id)
    );

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { request },
          'Pickup request details retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const listAdminPickupRequestsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search : undefined;
    const status =
      typeof req.query.status === 'string' ? req.query.status : undefined;

    const requests = await pickupRequestService.listAdminPickupRequests({
      search,
      status,
    });

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { requests },
          'Collection requests retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const getAdminPickupRequestByIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const request = await pickupRequestService.getAdminPickupRequestById(
      String(req.params.id)
    );

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { request },
          'Collection request details retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};
