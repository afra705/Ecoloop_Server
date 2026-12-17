import { NextFunction, Request, Response } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import {
  listUserNotifications,
  markNotificationRead,
} from './notification.service.js';

export const listMyNotificationsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const notifications = await listUserNotifications(user.id);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { notifications },
          'Notifications retrieved successfully.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const markNotificationReadHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { user } = req as AuthenticatedRequest;
    const notification = await markNotificationRead(
      user.id,
      String(req.params.id)
    );

    res
      .status(200)
      .json(
        new ApiResponse(200, { notification }, 'Notification marked as read.')
      );
  } catch (error) {
    next(error);
  }
};
