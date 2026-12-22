import { ApiError } from '../../utils/ApiError.js';
import {
  parsePageAndEnforcedLimit,
  parseSearchParam,
  parseSortBy,
  parseSortOrder,
} from '../../utils/pagination.js';
import { CategoryStatus } from './category.model.js';

export interface CreateCategoryInput {
  name: string;
  description: string;
  pricePerKg: number;
  status: CategoryStatus;
  imageUrl?: string;
  examples?: string[];
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  pricePerKg?: number;
  status?: CategoryStatus;
  imageUrl?: string;
  examples?: string[];
}

const parseStatus = (value: unknown, fallback?: CategoryStatus): CategoryStatus => {
  if (value === undefined || value === null || value === '') {
    if (fallback) return fallback;
    return 'active';
  }
  if (value === 'active' || value === 'inactive') {
    return value;
  }
  throw new ApiError(400, 'Status must be either "active" or "inactive".');
};

const parsePricePerKg = (value: unknown): number => {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new ApiError(400, 'Price per kg must be a positive number.');
  }
  return Math.round(num * 100) / 100;
};

const parseOptionalImageUrl = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') {
    throw new ApiError(400, 'Image URL must be a valid text URL.');
  }
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 500) {
    throw new ApiError(400, 'Image URL must not exceed 500 characters.');
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Invalid protocol');
    }
    return trimmed;
  } catch {
    throw new ApiError(400, 'Image URL must be a valid HTTP or HTTPS URL.');
  }
};

const parseExamplesList = (value: unknown): string[] => {
  let rawItems: unknown[];

  if (Array.isArray(value)) {
    rawItems = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return [];
    }
    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (!Array.isArray(parsed)) {
          throw new ApiError(400, 'Accepted waste examples must be a list.');
        }
        rawItems = parsed;
      } catch (err) {
        if (err instanceof ApiError) throw err;
        throw new ApiError(400, 'Invalid accepted waste examples format.');
      }
    } else {
      rawItems = trimmed.split(',');
    }
  } else {
    throw new ApiError(
      400,
      'Accepted waste examples must be a comma-separated string or array.'
    );
  }

  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const entry of rawItems) {
    if (typeof entry !== 'string') {
      throw new ApiError(400, 'Each accepted waste example must be text.');
    }
    const item = entry.trim();
    if (!item) continue;
    if (item.length > 60) {
      throw new ApiError(
        400,
        'Each accepted waste example must not exceed 60 characters.'
      );
    }
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(item);
    }
  }

  if (normalized.length > 20) {
    throw new ApiError(
      400,
      'You can specify at most 20 accepted waste examples per category.'
    );
  }

  return normalized;
};

export const validateCreateCategory = (
  body: Record<string, unknown>
): CreateCategoryInput => {
  const rawName = body.name;
  const rawDescription = body.description;

  if (typeof rawName !== 'string' || !rawName.trim()) {
    throw new ApiError(400, 'Category name is required.');
  }

  if (typeof rawDescription !== 'string' || !rawDescription.trim()) {
    throw new ApiError(400, 'Category description is required.');
  }

  const name = rawName.trim();
  const description = rawDescription.trim();

  if (name.length < 2 || name.length > 80) {
    throw new ApiError(400, 'Category name must be between 2 and 80 characters.');
  }

  if (description.length < 5 || description.length > 500) {
    throw new ApiError(
      400,
      'Category description must be between 5 and 500 characters.'
    );
  }

  const pricePerKg = parsePricePerKg(body.pricePerKg);
  const status = parseStatus(body.status, 'active');
  const imageUrl = parseOptionalImageUrl(body.imageUrl);
  const examples =
    body.examples !== undefined ? parseExamplesList(body.examples) : undefined;

  return {
    name,
    description,
    pricePerKg,
    status,
    ...(imageUrl ? { imageUrl } : {}),
    ...(examples && examples.length > 0 ? { examples } : {}),
  };
};

export const validateUpdateCategory = (
  body: Record<string, unknown>
): UpdateCategoryInput => {
  const updates: UpdateCategoryInput = {};

  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      throw new ApiError(400, 'Category name cannot be empty.');
    }
    const name = body.name.trim();
    if (name.length < 2 || name.length > 80) {
      throw new ApiError(
        400,
        'Category name must be between 2 and 80 characters.'
      );
    }
    updates.name = name;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || !body.description.trim()) {
      throw new ApiError(400, 'Category description cannot be empty.');
    }
    const description = body.description.trim();
    if (description.length < 5 || description.length > 500) {
      throw new ApiError(
        400,
        'Category description must be between 5 and 500 characters.'
      );
    }
    updates.description = description;
  }

  if (body.pricePerKg !== undefined) {
    updates.pricePerKg = parsePricePerKg(body.pricePerKg);
  }

  if (body.status !== undefined) {
    updates.status = parseStatus(body.status);
  }

  const parsedImageUrl = parseOptionalImageUrl(body.imageUrl);
  if (parsedImageUrl) {
    updates.imageUrl = parsedImageUrl;
  }

  if (body.examples !== undefined) {
    updates.examples = parseExamplesList(body.examples);
  }

  return updates;
};

export const ALLOWED_CATEGORY_SORT_FIELDS = [
  'createdAt',
  'name',
  'pricePerKg',
] as const;

export type CategorySortField = (typeof ALLOWED_CATEGORY_SORT_FIELDS)[number];

export interface AdminCategoriesQueryInput {
  search?: string;
  status: 'all' | CategoryStatus;
  page: number;
  limit: number;
  sortBy: CategorySortField;
  sortOrder: 'asc' | 'desc';
}

export const validateAdminCategoriesQuery = (
  query: Record<string, unknown>
): AdminCategoriesQueryInput => {
  const search = parseSearchParam(query.search);

  let status: 'all' | CategoryStatus = 'all';
  if (
    query.status !== undefined &&
    query.status !== '' &&
    query.status !== 'all'
  ) {
    if (query.status === 'active' || query.status === 'inactive') {
      status = query.status;
    } else {
      throw new ApiError(400, 'Invalid status filter.');
    }
  }

  const { page, limit } = parsePageAndEnforcedLimit(query);
  const sortBy = parseSortBy(
    query.sortBy,
    ALLOWED_CATEGORY_SORT_FIELDS,
    'createdAt'
  );
  const sortOrder = parseSortOrder(query.sortOrder, 'desc');

  return {
    ...(search ? { search } : {}),
    status,
    page,
    limit,
    sortBy,
    sortOrder,
  };
};
