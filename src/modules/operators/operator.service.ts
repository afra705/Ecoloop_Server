import { fromNodeHeaders } from 'better-auth/node';
import { IncomingHttpHeaders } from 'node:http';
import { Filter, ObjectId } from 'mongodb';
import { getAuth } from '../../config/auth.js';
import { ApiError } from '../../utils/ApiError.js';
import { toApiError } from '../../utils/authError.js';
import {
  getPickupRequestsCollection,
  getUsersCollection,
  OperatorAccountStatus,
  OperatorAssignedRequestDTO,
  OperatorDetailDTO,
  OperatorDTO,
  OperatorStats,
  toOperatorDTO,
  UserDocument,
} from './operator.model.js';
import {
  CreateOperatorInput,
  UpdateOperatorInput,
} from './operator.validation.js';

const buildUserIdFilter = (id: string): Filter<UserDocument> => {
  if (ObjectId.isValid(id)) {
    return { _id: { $in: [new ObjectId(id), id] }, role: 'operator' };
  }
  return { _id: id, role: 'operator' };
};

const buildOperatorRequestFilter = (operatorId: string) => {
  const candidates: Array<string | ObjectId> = [operatorId];
  if (ObjectId.isValid(operatorId)) {
    candidates.push(new ObjectId(operatorId));
  }
  return {
    $or: [
      { operatorId: { $in: candidates } },
      { assignedOperatorId: { $in: candidates } },
    ],
  };
};

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

export const getOperatorStats = async (
  operatorId: string
): Promise<OperatorStats> => {
  const requestsCollection = getPickupRequestsCollection();
  const filter = buildOperatorRequestFilter(operatorId);

  const [assignedRequests, completedCollections, pendingCollections] =
    await Promise.all([
      requestsCollection.countDocuments(filter),
      requestsCollection.countDocuments({
        ...filter,
        status: { $in: ['completed', 'COMPLETED'] },
      }),
      requestsCollection.countDocuments({
        ...filter,
        status: {
          $in: [
            'pending',
            'assigned',
            'scheduled',
            'collected',
            'REQUESTED',
            'APPROVED',
            'ASSIGNED',
            'SCHEDULED',
            'COLLECTED',
            'AWAITING_PAYMENT',
            'PAID',
            'RECYCLING',
          ],
        },
      }),
    ]);

  return {
    assignedRequests,
    completedCollections,
    pendingCollections,
  };
};

export const listOperators = async (filters: {
  search?: string;
  status?: 'all' | OperatorAccountStatus;
}): Promise<OperatorDTO[]> => {
  const usersCollection = getUsersCollection();
  const query: Filter<UserDocument> = { role: 'operator' };

  if (filters.status === 'active') {
    query.banned = { $ne: true };
  } else if (filters.status === 'inactive') {
    query.banned = true;
  }

  if (filters.search && filters.search.trim()) {
    const pattern = escapeRegex(filters.search.trim());
    query.$or = [
      { name: { $regex: pattern, $options: 'i' } },
      { email: { $regex: pattern, $options: 'i' } },
      { phone: { $regex: pattern, $options: 'i' } },
    ];
  }

  const docs = await usersCollection
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();

  return Promise.all(
    docs.map(async (doc) => {
      const id = typeof doc._id === 'string' ? doc._id : doc._id.toHexString();
      const stats = await getOperatorStats(id);
      return toOperatorDTO(doc, stats);
    })
  );
};

export const getOperatorById = async (
  id: string
): Promise<OperatorDetailDTO> => {
  const usersCollection = getUsersCollection();
  const doc = await usersCollection.findOne(buildUserIdFilter(id));

  if (!doc) {
    throw new ApiError(404, 'Operator account not found.');
  }

  const operatorId =
    typeof doc._id === 'string' ? doc._id : doc._id.toHexString();
  const stats = await getOperatorStats(operatorId);

  const requestsCollection = getPickupRequestsCollection();
  const rawRequests = await requestsCollection
    .find(buildOperatorRequestFilter(operatorId))
    .sort({ createdAt: -1 })
    .limit(25)
    .toArray();

  const requests: OperatorAssignedRequestDTO[] = rawRequests.map((reqDoc) => {
    const snapshot = reqDoc.categorySnapshot as
      | { categoryName?: string }
      | undefined;
    const rawId = reqDoc._id;
    const reqId =
      rawId instanceof ObjectId ? rawId.toHexString() : String(rawId ?? '');

    const createdAtVal = reqDoc.createdAt;
    const createdAt =
      createdAtVal instanceof Date
        ? createdAtVal.toISOString()
        : typeof createdAtVal === 'string'
        ? createdAtVal
        : new Date().toISOString();

    const scheduledVal = reqDoc.scheduledDate ?? reqDoc.pickupDate;
    const scheduledDate =
      scheduledVal instanceof Date
        ? scheduledVal.toISOString()
        : typeof scheduledVal === 'string'
        ? scheduledVal
        : '';

    return {
      id: reqId,
      status: String(reqDoc.status ?? 'pending'),
      categoryName: String(
        snapshot?.categoryName ?? reqDoc.categoryName ?? 'Waste Pickup'
      ),
      areaName: String(reqDoc.areaName ?? reqDoc.address ?? '—'),
      scheduledDate,
      createdAt,
    };
  });

  return {
    ...toOperatorDTO(doc, stats),
    requests,
  };
};

export const createOperator = async (
  input: CreateOperatorInput,
  headers: IncomingHttpHeaders
): Promise<OperatorDTO> => {
  try {
    const result = await getAuth().api.createUser({
      body: {
        name: input.name,
        email: input.email,
        password: input.password,
        role: 'operator',
        data: { phone: input.phone },
      },
      headers: fromNodeHeaders(headers),
    });

    const user = result.user as {
      id: string;
      name: string;
      email: string;
      phone?: string | null;
      banned?: boolean | null;
      createdAt?: Date | string;
    };

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone ?? input.phone,
      status: user.banned ? 'inactive' : 'active',
      assignedRequests: 0,
      completedCollections: 0,
      pendingCollections: 0,
      joinedAt:
        user.createdAt instanceof Date
          ? user.createdAt.toISOString()
          : typeof user.createdAt === 'string'
          ? user.createdAt
          : new Date().toISOString(),
    };
  } catch (error) {
    throw toApiError(error, 'Unable to create operator account.');
  }
};

export const updateOperator = async (
  id: string,
  input: UpdateOperatorInput
): Promise<OperatorDTO> => {
  const usersCollection = getUsersCollection();
  const existing = await usersCollection.findOne(buildUserIdFilter(id));

  if (!existing) {
    throw new ApiError(404, 'Operator account not found.');
  }

  if (input.email && input.email !== existing.email.toLowerCase()) {
    const duplicate = await usersCollection.findOne({
      email: input.email,
      _id: { $ne: existing._id },
    });
    if (duplicate) {
      throw new ApiError(409, 'Another account already uses this email address.');
    }
  }

  await usersCollection.updateOne(
    { _id: existing._id },
    {
      $set: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        updatedAt: new Date(),
      },
    }
  );

  const updated = await usersCollection.findOne({ _id: existing._id });
  if (!updated) {
    throw new ApiError(404, 'Operator account not found.');
  }

  const operatorId =
    typeof updated._id === 'string' ? updated._id : updated._id.toHexString();
  const stats = await getOperatorStats(operatorId);
  return toOperatorDTO(updated, stats);
};

export const updateOperatorStatus = async (
  id: string,
  status: OperatorAccountStatus,
  headers: IncomingHttpHeaders
): Promise<OperatorDTO> => {
  const usersCollection = getUsersCollection();
  const existing = await usersCollection.findOne(buildUserIdFilter(id));

  if (!existing) {
    throw new ApiError(404, 'Operator account not found.');
  }

  const operatorId =
    typeof existing._id === 'string' ? existing._id : existing._id.toHexString();

  try {
    if (status === 'inactive') {
      await getAuth().api.banUser({
        body: {
          userId: operatorId,
          banReason: 'Deactivated by administrator',
        },
        headers: fromNodeHeaders(headers),
      });
    } else {
      await getAuth().api.unbanUser({
        body: { userId: operatorId },
        headers: fromNodeHeaders(headers),
      });
    }
  } catch (error) {
    throw toApiError(error, 'Unable to update operator account status.');
  }

  const updated = await usersCollection.findOne({ _id: existing._id });
  if (!updated) {
    throw new ApiError(404, 'Operator account not found.');
  }

  const stats = await getOperatorStats(operatorId);
  return toOperatorDTO(updated, stats);
};

export const deleteOperator = async (
  id: string,
  headers: IncomingHttpHeaders
): Promise<{ deletedId: string }> => {
  const usersCollection = getUsersCollection();
  const existing = await usersCollection.findOne(buildUserIdFilter(id));

  if (!existing) {
    throw new ApiError(404, 'Operator account not found.');
  }

  const operatorId =
    typeof existing._id === 'string' ? existing._id : existing._id.toHexString();
  const stats = await getOperatorStats(operatorId);

  if (stats.assignedRequests > 0) {
    throw new ApiError(
      409,
      'This operator has existing collection records and cannot be permanently deleted. Deactivate the account instead to preserve historical records.'
    );
  }

  try {
    await getAuth().api.removeUser({
      body: { userId: operatorId },
      headers: fromNodeHeaders(headers),
    });
  } catch (error) {
    throw toApiError(error, 'Unable to delete operator account.');
  }

  return { deletedId: operatorId };
};
