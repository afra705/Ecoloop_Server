import { Router } from 'express';
import {
  cancelCheckoutSessionHandler,
  createCheckoutSessionHandler,
  getCustomerPaymentByIdHandler,
  getCustomerRequestPaymentStatusHandler,
  listCustomerPaymentsHandler,
} from './payment.controller.js';

/**
 * Customer payment routes.
 * Mounted at /api/v1/payments behind requireAuth + requireRole('customer').
 * Note: POST /api/v1/payments/webhook is mounted directly in server.ts before express.json().
 */
export const paymentCustomerRoutes = Router();

paymentCustomerRoutes.post(
  '/create-checkout-session',
  createCheckoutSessionHandler
);
paymentCustomerRoutes.post(
  '/session/:sessionId/cancel',
  cancelCheckoutSessionHandler
);
paymentCustomerRoutes.get(
  '/request/:requestId/status',
  getCustomerRequestPaymentStatusHandler
);
paymentCustomerRoutes.get('/', listCustomerPaymentsHandler);
paymentCustomerRoutes.get('/:id', getCustomerPaymentByIdHandler);
