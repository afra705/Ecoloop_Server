import { Collection, ObjectId } from 'mongodb';
import { getDB } from '../../config/db.js';
import { AreaSnapshot } from '../areas/area.model.js';

export type PickupRequestStatus =
  | 'REQUESTED'
  | 'ASSIGNED'
  | 'SCHEDULED'
  | 'COLLECTED'
  | 'COMPLETED'
  | 'CANCELLED';

export type PaymentStatus = 'UNPAID' | 'PAID';

export interface PickupRequestItemSnapshot {
  categoryId: string;
  categoryName: string;
  categoryImage: string;
  estimatedWeightKg: number;
  pricePerKg: number;
  estimatedFee: number;
  description?: string;
  wasteImageUrl?: string;
}

export interface CustomerSnapshot {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
}

export interface PickupRequestDocument {
  _id?: ObjectId;
  requestNumber: string;
  customerId: string;
  customer: CustomerSnapshot;
  items: PickupRequestItemSnapshot[];
  totalEstimatedWeightKg: number;
  totalEstimatedFee: number;
  areaSnapshot: AreaSnapshot;
  pickupAddress: string;
  preferredDate: string;
  timeSlot: string;
  instructions?: string;
  status: PickupRequestStatus;
  paymentStatus: PaymentStatus;
  operatorId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PickupRequestDTO {
  id: string;
  requestNumber: string;
  customerId: string;
  customer: CustomerSnapshot;
  items: PickupRequestItemSnapshot[];
  totalEstimatedWeightKg: number;
  totalEstimatedFee: number;
  areaSnapshot: AreaSnapshot;
  pickupAddress: string;
  preferredDate: string;
  timeSlot: string;
  instructions?: string;
  status: PickupRequestStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export const PICKUP_REQUESTS_COLLECTION = 'pickup_requests';

export const getPickupRequestsCollection = (): Collection<PickupRequestDocument> => {
  return getDB().collection<PickupRequestDocument>(PICKUP_REQUESTS_COLLECTION);
};

const toIsoString = (value: unknown): string => {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
};

export const toPickupRequestDTO = (
  doc: PickupRequestDocument & { _id: ObjectId }
): PickupRequestDTO => ({
  id: doc._id.toHexString(),
  requestNumber: doc.requestNumber,
  customerId: doc.customerId,
  customer: doc.customer,
  items: doc.items ?? [],
  totalEstimatedWeightKg: Number(doc.totalEstimatedWeightKg ?? 0),
  totalEstimatedFee: Number(doc.totalEstimatedFee ?? 0),
  areaSnapshot: doc.areaSnapshot,
  pickupAddress: doc.pickupAddress,
  preferredDate: doc.preferredDate,
  timeSlot: doc.timeSlot,
  ...(doc.instructions ? { instructions: doc.instructions } : {}),
  status: doc.status ?? 'REQUESTED',
  paymentStatus: doc.paymentStatus ?? 'UNPAID',
  createdAt: toIsoString(doc.createdAt),
  updatedAt: toIsoString(doc.updatedAt),
});
