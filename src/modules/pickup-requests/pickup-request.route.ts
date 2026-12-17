import { Router } from 'express';
import {
  approveAdminPickupRequestHandler,
  createPickupRequestHandler,
  deleteAdminPickupRequestHandler,
  getAdminPickupRequestByIdHandler,
  getCustomerPickupRequestByIdHandler,
  getOperatorPickupRequestByIdHandler,
  listAdminPickupRequestsHandler,
  listCustomerPickupRequestsHandler,
  listOperatorPickupRequestsHandler,
  reassignAdminPickupRequestHandler,
  rejectAdminPickupRequestHandler,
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
pickupRequestAdminRoutes.patch('/:id/approve', approveAdminPickupRequestHandler);
pickupRequestAdminRoutes.patch('/:id/reject', rejectAdminPickupRequestHandler);
pickupRequestAdminRoutes.patch('/:id/reassign', reassignAdminPickupRequestHandler);
pickupRequestAdminRoutes.delete('/:id', deleteAdminPickupRequestHandler);

/**
 * Operator pickup request routes.
 * Mounted behind requireAuth + requireRole('operator') in routes/index.ts.
 */
export const pickupRequestOperatorRoutes = Router();
pickupRequestOperatorRoutes.get('/', listOperatorPickupRequestsHandler);
pickupRequestOperatorRoutes.get('/:id', getOperatorPickupRequestByIdHandler);
