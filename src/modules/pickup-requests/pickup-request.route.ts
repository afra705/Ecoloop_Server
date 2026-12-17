import { Router } from 'express';
import {
  createPickupRequestHandler,
  getAdminPickupRequestByIdHandler,
  getCustomerPickupRequestByIdHandler,
  listAdminPickupRequestsHandler,
  listCustomerPickupRequestsHandler,
} from './pickup-request.controller.js';

/**
 * Customer-only pickup request routes.
 * Mounted behind requireAuth + requireRole('customer') in routes/index.ts.
 */
export const pickupRequestCustomerRoutes = Router();
pickupRequestCustomerRoutes.post('/', createPickupRequestHandler);
pickupRequestCustomerRoutes.get('/my', listCustomerPickupRequestsHandler);
pickupRequestCustomerRoutes.get('/:id', getCustomerPickupRequestByIdHandler);

/**
 * Admin pickup request routes.
 * Mounted behind requireAuth + requireRole('admin') in routes/admin.routes.ts.
 */
export const pickupRequestAdminRoutes = Router();
pickupRequestAdminRoutes.get('/', listAdminPickupRequestsHandler);
pickupRequestAdminRoutes.get('/:id', getAdminPickupRequestByIdHandler);
