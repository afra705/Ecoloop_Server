import { ObjectId } from 'mongodb';
import { ApiError } from '../../utils/ApiError.js';
import {
  PAYMENT_STATUSES,
  PaymentStatus,
} from '../pickup-requests/pickup-request.model.js';

export interface CreateCheckoutSessionInput {
  requestId: string;
}

export interface ListPaymentsQueryInput {
  status?: PaymentStatus;
}

export const validateCreateCheckoutSessionBody = (
  body: Record<string, unknown>
): CreateCheckoutSessionInput => {
  const requestId =
    typeof body.requestId === 'string' ? body.requestId.trim() : '';

  if (!requestId || !ObjectId.isValid(requestId)) {
    throw new ApiError(400, 'A valid pickup request ID is required.');
  }

  return { requestId };
};

export const validateListPaymentsQuery = (
  query: Record<string, unknown>
): ListPaymentsQueryInput => {
  let status: PaymentStatus | undefined;

  if (
    query.status !== undefined &&
    query.status !== '' &&
    query.status !== 'all'
  ) {
    if (
      typeof query.status !== 'string' ||
      !PAYMENT_STATUSES.includes(query.status as PaymentStatus)
    ) {
      throw new ApiError(
        400,
        'Invalid payment status filter. Allowed values: UNPAID, PENDING, PAID, FAILED.'
      );
    }
    status = query.status as PaymentStatus;
  }

  return { ...(status ? { status } : {}) };
};
