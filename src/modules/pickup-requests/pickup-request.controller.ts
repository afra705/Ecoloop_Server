import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as pickupRequestService from './pickup-request.service.js';
import {
  validateAdminRequestQuery,
  validateAssignOperatorBody,
  validateCreatePickupRequest,
  validateOperatorRequestQuery,
  validateRejectRequestBody,
} from './pickup-request.validation.js';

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
    const query = validateAdminRequestQuery(
      (req.query ?? {}) as Record<string, unknown>
    );
    const result = await pickupRequestService.listAdminPickupRequests(query);

    res
      .status(200)
      .json(
        new ApiResponse(200, result, 'Collection requests retrieved successfully.')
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

export const approveAdminPickupRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const operatorId = validateAssignOperatorBody(
      (req.body ?? {}) as Record<string, unknown>
    );
    const request = await pickupRequestService.approveAdminPickupRequest(
      String(req.params.id),
      operatorId,
      user
    );

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { request },
          'Collection request approved and operator assigned.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const rejectAdminPickupRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const reason = validateRejectRequestBody(
      (req.body ?? {}) as Record<string, unknown>
    );
    const request = await pickupRequestService.rejectAdminPickupRequest(
      String(req.params.id),
      reason,
      user
    );

    res
      .status(200)
      .json(
        new ApiResponse(200, { request }, 'Collection request rejected.')
      );
  } catch (error) {
    next(error);
  }
};

export const reassignAdminPickupRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const operatorId = validateAssignOperatorBody(
      (req.body ?? {}) as Record<string, unknown>
    );
    const request = await pickupRequestService.reassignAdminPickupRequest(
      String(req.params.id),
      operatorId,
      user
    );

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { request },
          'Operator reassigned successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const deleteAdminPickupRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await pickupRequestService.deleteAdminPickupRequest(
      String(req.params.id)
    );

    res
      .status(200)
      .json(
        new ApiResponse(200, result, 'Collection request deleted successfully.')
      );
  } catch (error) {
    next(error);
  }
};

export const listOperatorPickupRequestsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const query = validateOperatorRequestQuery(
      (req.query ?? {}) as Record<string, unknown>
    );
    const result = await pickupRequestService.listOperatorPickupRequests(
      user.id,
      query
    );

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          result,
          'Assigned collection requests retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const getOperatorPickupRequestByIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const request = await pickupRequestService.getOperatorPickupRequestById(
      user.id,
      String(req.params.id)
    );

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { request },
          'Assigned collection request details retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};
