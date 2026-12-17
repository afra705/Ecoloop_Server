import crypto from 'node:crypto';
import { Filter, ObjectId } from 'mongodb';
import { getDB } from '../../config/db.js';
import { AuthUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../utils/ApiError.js';
import { requireActiveAreaSnapshot } from '../areas/area.service.js';
import { getCategoriesCollection } from '../categories/category.model.js';
import {
  createManyNotifications,
  createNotification,
  type CreateNotificationInput,
} from '../notifications/notification.service.js';
import { getUsersCollection } from '../operators/operator.model.js';
import {
  AssignedOperatorSnapshot,
  getPickupRequestsCollection,
  PickupRequestDocument,
  PickupRequestDTO,
  PickupRequestItemSnapshot,
  PickupRequestStatus,
  PickupRequestTimelineEntry,
  toPickupRequestDTO,
} from './pickup-request.model.js';
import {
  AdminRequestQueryInput,
  CreatePickupRequestInput,
  OperatorRequestQueryInput,
} from './pickup-request.validation.js';

const COLLECTION_STARTED_STATUSES: PickupRequestStatus[] = [
  'COLLECTED',
  'COMPLETED',
];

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

const findActiveOperator = async (
  operatorId: string
): Promise<AssignedOperatorSnapshot> => {
  const usersCol = getUsersCollection();
  const idFilter = ObjectId.isValid(operatorId)
    ? { $in: [new ObjectId(operatorId), operatorId] }
    : operatorId;

  const doc = await usersCol.findOne({ _id: idFilter });
  if (!doc) {
    throw new ApiError(404, 'Selected operator account was not found.');
  }

  if (doc.role !== 'operator') {
    throw new ApiError(400, 'Selected user does not have the operator role.');
  }

  if (doc.banned) {
    throw new ApiError(
      400,
      `Operator "${doc.name}" is currently inactive and cannot be assigned.`
    );
  }

  return {
    id: typeof doc._id === 'string' ? doc._id : doc._id.toHexString(),
    name: doc.name,
    email: doc.email,
    ...(doc.phone ? { phone: doc.phone } : {}),
  };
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

  const initialTimeline: PickupRequestTimelineEntry[] = [
    {
      action: 'REQUESTED',
      actorId: customerUser.id,
      actorName: customerUser.name,
      actorRole: 'customer',
      note: 'Pickup request submitted by customer.',
      timestamp: now.toISOString(),
    },
  ];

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
    timeline: initialTimeline,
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

export const listAdminPickupRequests = async (
  filters: AdminRequestQueryInput
): Promise<{
  requests: PickupRequestDTO[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}> => {
  const requestsCol = getPickupRequestsCollection();
  const query: Filter<PickupRequestDocument> = {};

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.paymentStatus) {
    query.paymentStatus = filters.paymentStatus;
  }

  if (filters.search) {
    const pattern = escapeRegex(filters.search);
    query.$or = [
      { requestNumber: { $regex: pattern, $options: 'i' } },
      { 'customer.name': { $regex: pattern, $options: 'i' } },
    ];
  }

  const sortDirection = filters.sortOrder === 'asc' ? 1 : -1;
  const skip = (filters.page - 1) * filters.limit;

  const [total, docs] = await Promise.all([
    requestsCol.countDocuments(query),
    requestsCol
      .find(query)
      .sort({ [filters.sortBy]: sortDirection })
      .skip(skip)
      .limit(filters.limit)
      .toArray(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / filters.limit));

  return {
    requests: docs.map(toPickupRequestDTO),
    pagination: {
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages,
    },
  };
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

export const approveAdminPickupRequest = async (
  requestId: string,
  operatorId: string,
  adminUser: AuthUser
): Promise<PickupRequestDTO> => {
  const objectId = parseObjectId(requestId, 'pickup request ID');
  const requestsCol = getPickupRequestsCollection();

  const existing = await requestsCol.findOne({ _id: objectId });
  if (!existing) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  if (existing.status === 'REJECTED') {
    throw new ApiError(400, 'Cannot approve a rejected collection request.');
  }

  if (existing.status !== 'REQUESTED') {
    throw new ApiError(
      400,
      `Cannot approve a request with status "${existing.status}". Only REQUESTED requests can be approved.`
    );
  }

  const operator = await findActiveOperator(operatorId);
  const now = new Date();
  const timelineEntry: PickupRequestTimelineEntry = {
    action: 'APPROVED',
    actorId: adminUser.id,
    actorName: adminUser.name,
    actorRole: 'admin',
    note: `Approved and assigned to operator ${operator.name}.`,
    timestamp: now.toISOString(),
  };

  await requestsCol.updateOne(
    { _id: objectId },
    {
      $set: {
        status: 'APPROVED',
        operatorId: operator.id,
        assignedOperator: operator,
        approvedBy: {
          id: adminUser.id,
          name: adminUser.name,
          email: adminUser.email,
          at: now.toISOString(),
        },
        updatedAt: now,
      },
      $push: {
        timeline: timelineEntry,
      },
    }
  );

  const reqIdStr = objectId.toHexString();
  await createManyNotifications([
    {
      userId: existing.customerId,
      recipientRole: 'customer',
      type: 'REQUEST_APPROVED',
      title: 'Pickup Request Approved',
      message: `Your request ${existing.requestNumber} was approved and assigned to ${operator.name}.`,
      relatedRequestId: reqIdStr,
      requestNumber: existing.requestNumber,
    },
    {
      userId: operator.id,
      recipientRole: 'operator',
      type: 'REQUEST_ASSIGNED',
      title: 'New Pickup Assigned',
      message: `You have been assigned collection request ${existing.requestNumber} in ${existing.areaSnapshot.areaName}.`,
      relatedRequestId: reqIdStr,
      requestNumber: existing.requestNumber,
    },
  ]);

  const updated = await requestsCol.findOne({ _id: objectId });
  if (!updated) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  return toPickupRequestDTO(updated);
};

export const rejectAdminPickupRequest = async (
  requestId: string,
  reason: string,
  adminUser: AuthUser
): Promise<PickupRequestDTO> => {
  const objectId = parseObjectId(requestId, 'pickup request ID');
  const requestsCol = getPickupRequestsCollection();

  const existing = await requestsCol.findOne({ _id: objectId });
  if (!existing) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  if (existing.status === 'REJECTED') {
    throw new ApiError(400, 'This collection request has already been rejected.');
  }

  if (
    COLLECTION_STARTED_STATUSES.includes(existing.status) ||
    existing.status === 'CANCELLED'
  ) {
    throw new ApiError(
      400,
      `Cannot reject a request after collection has reached "${existing.status}".`
    );
  }

  const now = new Date();
  const timelineEntry: PickupRequestTimelineEntry = {
    action: 'REJECTED',
    actorId: adminUser.id,
    actorName: adminUser.name,
    actorRole: 'admin',
    note: reason,
    timestamp: now.toISOString(),
  };

  await requestsCol.updateOne(
    { _id: objectId },
    {
      $set: {
        status: 'REJECTED',
        rejectionReason: reason,
        rejectedBy: {
          id: adminUser.id,
          name: adminUser.name,
          email: adminUser.email,
          at: now.toISOString(),
        },
        updatedAt: now,
      },
      $push: {
        timeline: timelineEntry,
      },
    }
  );

  await createNotification({
    userId: existing.customerId,
    recipientRole: 'customer',
    type: 'REQUEST_REJECTED',
    title: 'Pickup Request Rejected',
    message: `Your request ${existing.requestNumber} was rejected: ${reason}`,
    relatedRequestId: objectId.toHexString(),
    requestNumber: existing.requestNumber,
  });

  const updated = await requestsCol.findOne({ _id: objectId });
  if (!updated) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  return toPickupRequestDTO(updated);
};

export const reassignAdminPickupRequest = async (
  requestId: string,
  operatorId: string,
  adminUser: AuthUser
): Promise<PickupRequestDTO> => {
  const objectId = parseObjectId(requestId, 'pickup request ID');
  const requestsCol = getPickupRequestsCollection();

  const existing = await requestsCol.findOne({ _id: objectId });
  if (!existing) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  if (
    !['APPROVED', 'ASSIGNED', 'SCHEDULED'].includes(existing.status)
  ) {
    throw new ApiError(
      400,
      `Cannot reassign operator when request status is "${existing.status}".`
    );
  }

  const newOperator = await findActiveOperator(operatorId);
  const previousOperator = existing.assignedOperator;

  if (existing.operatorId === newOperator.id) {
    throw new ApiError(
      400,
      `Operator "${newOperator.name}" is already assigned to this request.`
    );
  }

  const now = new Date();
  const timelineEntry: PickupRequestTimelineEntry = {
    action: 'REASSIGNED',
    actorId: adminUser.id,
    actorName: adminUser.name,
    actorRole: 'admin',
    note: previousOperator
      ? `Reassigned from ${previousOperator.name} to ${newOperator.name}.`
      : `Assigned to ${newOperator.name}.`,
    timestamp: now.toISOString(),
  };

  await requestsCol.updateOne(
    { _id: objectId },
    {
      $set: {
        operatorId: newOperator.id,
        assignedOperator: newOperator,
        updatedAt: now,
      },
      $push: {
        timeline: timelineEntry,
      },
    }
  );

  const reqIdStr = objectId.toHexString();
  const notificationsToSend: CreateNotificationInput[] = [
    {
      userId: newOperator.id,
      recipientRole: 'operator',
      type: 'REQUEST_ASSIGNED',
      title: 'Pickup Request Assigned',
      message: `You have been assigned collection request ${existing.requestNumber} in ${existing.areaSnapshot.areaName}.`,
      relatedRequestId: reqIdStr,
      requestNumber: existing.requestNumber,
    },
  ];

  if (previousOperator?.id) {
    notificationsToSend.push({
      userId: previousOperator.id,
      recipientRole: 'operator',
      type: 'REQUEST_REASSIGNED',
      title: 'Pickup Request Reassigned',
      message: `Collection request ${existing.requestNumber} has been reassigned to another operator.`,
      relatedRequestId: reqIdStr,
      requestNumber: existing.requestNumber,
    });
  }

  await createManyNotifications(notificationsToSend);

  const updated = await requestsCol.findOne({ _id: objectId });
  if (!updated) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  return toPickupRequestDTO(updated);
};

export const deleteAdminPickupRequest = async (
  requestId: string
): Promise<{ deletedId: string }> => {
  const objectId = parseObjectId(requestId, 'pickup request ID');
  const requestsCol = getPickupRequestsCollection();

  const existing = await requestsCol.findOne({ _id: objectId });
  if (!existing) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  if (
    COLLECTION_STARTED_STATUSES.includes(existing.status) ||
    existing.paymentStatus === 'PAID'
  ) {
    throw new ApiError(
      409,
      'Cannot delete a request that has already been collected, completed, or paid.'
    );
  }

  const db = getDB();
  const idStr = objectId.toHexString();
  const relatedFilter = {
    $or: [
      { pickupRequestId: idStr },
      { pickupRequestId: objectId },
      { requestId: idStr },
      { requestId: objectId },
    ],
  };

  const [recyclingCount, paymentCount] = await Promise.all([
    db.collection('recycling_records').countDocuments(relatedFilter),
    db.collection('payments').countDocuments(relatedFilter),
  ]);

  if (recyclingCount > 0 || paymentCount > 0) {
    throw new ApiError(
      409,
      'Cannot delete this request because associated collection or payment records exist.'
    );
  }

  await requestsCol.deleteOne({ _id: objectId });
  return { deletedId: idStr };
};

const buildOperatorOwnershipFilter = (
  operatorId: string
): Filter<PickupRequestDocument> => {
  const candidates: Array<string | ObjectId> = [operatorId];
  if (ObjectId.isValid(operatorId)) {
    candidates.push(new ObjectId(operatorId));
  }

  return {
    $or: [
      { operatorId: { $in: candidates as string[] } },
      { 'assignedOperator.id': operatorId },
    ],
  };
};

export const listOperatorPickupRequests = async (
  operatorId: string,
  filters: OperatorRequestQueryInput
): Promise<{
  requests: PickupRequestDTO[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}> => {
  const requestsCol = getPickupRequestsCollection();
  const andConditions: Filter<PickupRequestDocument>[] = [
    buildOperatorOwnershipFilter(operatorId),
  ];

  if (filters.status) {
    andConditions.push({ status: filters.status });
  }

  if (filters.search) {
    const pattern = escapeRegex(filters.search);
    andConditions.push({
      $or: [
        { requestNumber: { $regex: pattern, $options: 'i' } },
        { 'customer.name': { $regex: pattern, $options: 'i' } },
      ],
    });
  }

  const query: Filter<PickupRequestDocument> =
    andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

  const sortDirection = filters.sortOrder === 'asc' ? 1 : -1;
  const skip = (filters.page - 1) * filters.limit;

  const [total, docs] = await Promise.all([
    requestsCol.countDocuments(query),
    requestsCol
      .find(query)
      .sort({ [filters.sortBy]: sortDirection })
      .skip(skip)
      .limit(filters.limit)
      .toArray(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / filters.limit));

  return {
    requests: docs.map(toPickupRequestDTO),
    pagination: {
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages,
    },
  };
};

export const getOperatorPickupRequestById = async (
  operatorId: string,
  requestId: string
): Promise<PickupRequestDTO> => {
  const objectId = parseObjectId(requestId, 'pickup request ID');
  const requestsCol = getPickupRequestsCollection();

  const doc = await requestsCol.findOne({ _id: objectId });
  if (!doc) {
    throw new ApiError(404, 'Pickup request not found.');
  }

  const assignedId = doc.operatorId
    ? String(doc.operatorId)
    : doc.assignedOperator?.id;
  if (!assignedId || assignedId !== operatorId) {
    throw new ApiError(
      403,
      'You do not have permission to view this collection request.'
    );
  }

  return toPickupRequestDTO(doc);
};
