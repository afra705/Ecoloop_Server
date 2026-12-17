import crypto from 'node:crypto';
import { Filter, ObjectId } from 'mongodb';
import { AuthUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../utils/ApiError.js';
import { requireActiveAreaSnapshot } from '../areas/area.service.js';
import { getCategoriesCollection } from '../categories/category.model.js';
import {
  getPickupRequestsCollection,
  PickupRequestDocument,
  PickupRequestDTO,
  PickupRequestItemSnapshot,
  toPickupRequestDTO,
} from './pickup-request.model.js';
import { CreatePickupRequestInput } from './pickup-request.validation.js';

const parseObjectId = (id: string, label = 'ID'): ObjectId => {
  if (!ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
  return new ObjectId(id);
};

const generateRequestNumber = (): string => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ECO-${datePart}-${randomPart}`;
};

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

export const createPickupRequest = async (
  customerUser: AuthUser,
  input: CreatePickupRequestInput
): Promise<PickupRequestDTO> => {
  const categoryIds = input.items.map((item) =>
    parseObjectId(item.categoryId, 'category ID')
  );

  const categoriesCol = getCategoriesCollection();
  const categoryDocs = await categoriesCol
    .find({ _id: { $in: categoryIds } })
    .toArray();

  const categoryMap = new Map(
    categoryDocs.map((doc) => [doc._id.toHexString(), doc])
  );

  const itemSnapshots: PickupRequestItemSnapshot[] = [];
  let totalEstimatedWeightKg = 0;
  let totalEstimatedFee = 0;

  for (const item of input.items) {
    const categoryDoc = categoryMap.get(item.categoryId) as
      | ((typeof categoryDocs)[number] & { image?: string })
      | undefined;

    if (!categoryDoc) {
      throw new ApiError(404, 'One or more selected categories were not found.');
    }

    if (categoryDoc.status !== 'active') {
      throw new ApiError(
        400,
        `Category "${categoryDoc.name}" is currently inactive and cannot be selected.`
      );
    }

    const pricePerKg = Number(categoryDoc.pricePerKg ?? 0);
    if (!Number.isFinite(pricePerKg) || pricePerKg <= 0) {
      throw new ApiError(
        400,
        `Category "${categoryDoc.name}" does not have a valid unit price.`
      );
    }

    const estimatedFee =
      Math.round(item.estimatedWeightKg * pricePerKg * 100) / 100;

    totalEstimatedWeightKg += item.estimatedWeightKg;
    totalEstimatedFee += estimatedFee;

    itemSnapshots.push({
      categoryId: categoryDoc._id.toHexString(),
      categoryName: categoryDoc.name,
      categoryImage: categoryDoc.imageUrl || categoryDoc.image || '',
      estimatedWeightKg: item.estimatedWeightKg,
      pricePerKg,
      estimatedFee,
      ...(item.description ? { description: item.description } : {}),
      ...(item.wasteImageUrl ? { wasteImageUrl: item.wasteImageUrl } : {}),
    });
  }

  const areaSnapshot = await requireActiveAreaSnapshot(input.areaId);

  const requestsCol = getPickupRequestsCollection();
  const now = new Date();

  const doc: PickupRequestDocument = {
    requestNumber: generateRequestNumber(),
    customerId: customerUser.id,
    customer: {
      id: customerUser.id,
      name: customerUser.name,
      email: customerUser.email,
      ...(customerUser.phone ? { phone: customerUser.phone } : {}),
    },
    items: itemSnapshots,
    totalEstimatedWeightKg: Math.round(totalEstimatedWeightKg * 100) / 100,
    totalEstimatedFee: Math.round(totalEstimatedFee * 100) / 100,
    areaSnapshot,
    pickupAddress: input.pickupAddress,
    preferredDate: input.preferredDate,
    timeSlot: input.timeSlot,
    ...(input.instructions ? { instructions: input.instructions } : {}),
    status: 'REQUESTED',
    paymentStatus: 'UNPAID',
    createdAt: now,
    updatedAt: now,
  };

  const result = await requestsCol.insertOne(doc);
  return toPickupRequestDTO({ ...doc, _id: result.insertedId });
};

export const listCustomerPickupRequests = async (
  customerId: string
): Promise<PickupRequestDTO[]> => {
  const requestsCol = getPickupRequestsCollection();
  const docs = await requestsCol
    .find({ customerId })
    .sort({ createdAt: -1 })
    .toArray();

  return docs.map(toPickupRequestDTO);
};

export const getCustomerPickupRequestById = async (
  customerId: string,
  requestId: string
): Promise<PickupRequestDTO> => {
  const objectId = parseObjectId(requestId, 'pickup request ID');
  const requestsCol = getPickupRequestsCollection();

  const doc = await requestsCol.findOne({ _id: objectId });
  if (!doc) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  if (doc.customerId !== customerId) {
    throw new ApiError(403, 'You do not have permission to view this request.');
  }

  return toPickupRequestDTO(doc);
};

export const listAdminPickupRequests = async (filters: {
  search?: string;
  status?: string;
}): Promise<PickupRequestDTO[]> => {
  const requestsCol = getPickupRequestsCollection();
  const query: Filter<PickupRequestDocument> = {};

  if (filters.status && filters.status !== 'all') {
    query.status = filters.status as PickupRequestDocument['status'];
  }

  if (filters.search && filters.search.trim()) {
    const pattern = escapeRegex(filters.search.trim());
    query.$or = [
      { requestNumber: { $regex: pattern, $options: 'i' } },
      { 'customer.name': { $regex: pattern, $options: 'i' } },
      { 'customer.email': { $regex: pattern, $options: 'i' } },
      { 'areaSnapshot.areaName': { $regex: pattern, $options: 'i' } },
      { 'items.categoryName': { $regex: pattern, $options: 'i' } },
    ];
  }

  const docs = await requestsCol.find(query).sort({ createdAt: -1 }).toArray();
  return docs.map(toPickupRequestDTO);
};

export const getAdminPickupRequestById = async (
  requestId: string
): Promise<PickupRequestDTO> => {
  const objectId = parseObjectId(requestId, 'pickup request ID');
  const requestsCol = getPickupRequestsCollection();
  const doc = await requestsCol.findOne({ _id: objectId });

  if (!doc) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  return toPickupRequestDTO(doc);
};
