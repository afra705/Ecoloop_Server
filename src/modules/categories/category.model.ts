import { Collection, ObjectId } from 'mongodb';
import { getDB } from '../../config/db.js';

export type CategoryStatus = 'active' | 'inactive';

export interface CategoryDocument {
  _id?: ObjectId;
  name: string;
  description: string;
  imageUrl: string;
  pricePerKg: number;
  status: CategoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryDTO {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  pricePerKg: number;
  status: CategoryStatus;
  usageCount: number;
  isUsed: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Immutable snapshot stored inside collection requests when created,
 * ensuring category edits or deactivations never alter historical requests.
 */
export interface CategorySnapshot {
  categoryId: string;
  categoryName: string;
  pricePerKg: number;
}

export const CATEGORIES_COLLECTION = 'categories';
export const PICKUP_REQUESTS_COLLECTION = 'pickup_requests';

export const getCategoriesCollection = (): Collection<CategoryDocument> => {
  return getDB().collection<CategoryDocument>(CATEGORIES_COLLECTION);
};

export const getPickupRequestsCollection = () => {
  return getDB().collection<Record<string, unknown>>(PICKUP_REQUESTS_COLLECTION);
};

export const toCategorySnapshot = (
  category: Pick<CategoryDTO, 'id' | 'name' | 'pricePerKg'>
): CategorySnapshot => ({
  categoryId: category.id,
  categoryName: category.name,
  pricePerKg: category.pricePerKg,
});

export const toCategoryDTO = (
  doc: CategoryDocument & { _id: ObjectId },
  usageCount = 0
): CategoryDTO => ({
  id: doc._id.toHexString(),
  name: doc.name,
  description: doc.description,
  imageUrl: doc.imageUrl,
  pricePerKg: doc.pricePerKg,
  status: doc.status,
  usageCount,
  isUsed: usageCount > 0,
  createdAt: doc.createdAt.toISOString(),
  updatedAt: doc.updatedAt.toISOString(),
});
