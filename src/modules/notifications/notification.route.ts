import { Router } from 'express';
import {
  listMyNotificationsHandler,
  markNotificationReadHandler,
} from './notification.controller.js';

export const notificationRoutes = Router();

notificationRoutes.get('/', listMyNotificationsHandler);
notificationRoutes.patch('/:id/read', markNotificationReadHandler);
