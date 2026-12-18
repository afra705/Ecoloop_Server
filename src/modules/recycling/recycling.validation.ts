import { ApiError } from '../../utils/ApiError.js';

export interface ProcessCategoryRecyclingInput {
  recycledWeightKg: number;
  nonRecycledWeightKg?: number;
  recyclingCenterId?: string;
  notes?: string;
}

export interface OperatorRecyclingQueryInput {
  search?: string;
  status?: 'PAID' | 'COMPLETED' | 'all';
}

const WEIGHT_EPSILON = 1e-6;

export const cleanWeight = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 1e6) / 1e6;
};

export const weightsMatchActual = (
  recycledWeightKg: number,
  nonRecycledWeightKg: number,
  actualCollectedWeightKg: number
): boolean => {
  return (
    Math.abs(
      recycledWeightKg + nonRecycledWeightKg - actualCollectedWeightKg
    ) <= WEIGHT_EPSILON
  );
};

const parseNonNegativeWeight = (raw: unknown, label: string): number => {
  if (raw === undefined || raw === null || raw === '') {
    throw new ApiError(400, `${label} is required.`);
  }

  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new ApiError(400, `${label} must be a valid non-negative number.`);
  }

  return cleanWeight(num);
};

export const validateProcessCategoryRecyclingBody = (
  body: Record<string, unknown>
): ProcessCategoryRecyclingInput => {
  const recycledWeightKg = parseNonNegativeWeight(
    body.recycledWeightKg,
    'Recyclable weight (kg)'
  );

  let nonRecycledWeightKg: number | undefined;
  if (
    body.nonRecycledWeightKg !== undefined &&
    body.nonRecycledWeightKg !== null &&
    body.nonRecycledWeightKg !== ''
  ) {
    nonRecycledWeightKg = parseNonNegativeWeight(
      body.nonRecycledWeightKg,
      'Non-recyclable weight (kg)'
    );
  }

  const recyclingCenterId =
    typeof body.recyclingCenterId === 'string' && body.recyclingCenterId.trim()
      ? body.recyclingCenterId.trim()
      : undefined;

  const notes =
    typeof body.notes === 'string' && body.notes.trim()
      ? body.notes.trim().slice(0, 500)
      : undefined;

  return {
    recycledWeightKg,
    ...(nonRecycledWeightKg !== undefined ? { nonRecycledWeightKg } : {}),
    ...(recyclingCenterId ? { recyclingCenterId } : {}),
    ...(notes ? { notes } : {}),
  };
};

export const validateOperatorRecyclingQuery = (
  query: Record<string, unknown>
): OperatorRecyclingQueryInput => {
  const search =
    typeof query.search === 'string' && query.search.trim()
      ? query.search.trim()
      : undefined;

  let status: 'PAID' | 'COMPLETED' | 'all' | undefined;
  if (query.status !== undefined && query.status !== '') {
    if (
      query.status !== 'PAID' &&
      query.status !== 'COMPLETED' &&
      query.status !== 'all'
    ) {
      throw new ApiError(
        400,
        'Invalid status filter. Allowed values: PAID, COMPLETED, all.'
      );
    }
    status = query.status;
  }

  return {
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  };
};
