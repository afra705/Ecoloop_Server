import { ApiError } from '../../utils/ApiError.js';
import { AreaStatus } from './area.model.js';

export interface CreateAreaInput {
  name: string;
  city: string;
  description: string;
  status: AreaStatus;
}

export interface UpdateAreaInput {
  name?: string;
  city?: string;
  description?: string;
  status?: AreaStatus;
}

const parseStatus = (value: unknown, fallback?: AreaStatus): AreaStatus => {
  if (value === undefined || value === null || value === '') {
    return fallback ?? 'active';
  }
  if (value === 'active' || value === 'inactive') {
    return value;
  }
  throw new ApiError(400, 'Status must be either "active" or "inactive".');
};

export const validateCreateArea = (
  body: Record<string, unknown>
): CreateAreaInput => {
  const { name, city, description, status } = body;

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    throw new ApiError(400, 'Area name must be between 2 and 80 characters.');
  }

  if (typeof city !== 'string' || city.trim().length < 2 || city.trim().length > 80) {
    throw new ApiError(400, 'City / District must be between 2 and 80 characters.');
  }

  if (
    typeof description !== 'string' ||
    description.trim().length < 5 ||
    description.trim().length > 500
  ) {
    throw new ApiError(
      400,
      'Short description must be between 5 and 500 characters.'
    );
  }

  return {
    name: name.trim(),
    city: city.trim(),
    description: description.trim(),
    status: parseStatus(status, 'active'),
  };
};

export const validateUpdateArea = (
  body: Record<string, unknown>
): UpdateAreaInput => {
  const updates: UpdateAreaInput = {};

  if (body.name !== undefined) {
    if (
      typeof body.name !== 'string' ||
      body.name.trim().length < 2 ||
      body.name.trim().length > 80
    ) {
      throw new ApiError(400, 'Area name must be between 2 and 80 characters.');
    }
    updates.name = body.name.trim();
  }

  if (body.city !== undefined) {
    if (
      typeof body.city !== 'string' ||
      body.city.trim().length < 2 ||
      body.city.trim().length > 80
    ) {
      throw new ApiError(
        400,
        'City / District must be between 2 and 80 characters.'
      );
    }
    updates.city = body.city.trim();
  }

  if (body.description !== undefined) {
    if (
      typeof body.description !== 'string' ||
      body.description.trim().length < 5 ||
      body.description.trim().length > 500
    ) {
      throw new ApiError(
        400,
        'Short description must be between 5 and 500 characters.'
      );
    }
    updates.description = body.description.trim();
  }

  if (body.status !== undefined) {
    updates.status = parseStatus(body.status);
  }

  if (
    updates.name === undefined &&
    updates.city === undefined &&
    updates.description === undefined &&
    updates.status === undefined
  ) {
    throw new ApiError(400, 'At least one field is required to update.');
  }

  return updates;
};

export const validateAreaStatus = (
  body: Record<string, unknown>
): AreaStatus => {
  if (body.status === 'active' || body.status === 'inactive') {
    return body.status;
  }
  throw new ApiError(400, 'Status must be either "active" or "inactive".');
};
