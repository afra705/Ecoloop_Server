import { ApiError } from '../../utils/ApiError.js';

export interface CreatePickupRequestItemInput {
  categoryId: string;
  estimatedWeightKg: number;
  description?: string;
  wasteImageUrl?: string;
}

export interface CreatePickupRequestInput {
  items: CreatePickupRequestItemInput[];
  areaId: string;
  pickupAddress: string;
  preferredDate: string;
  timeSlot: string;
  instructions?: string;
}

export const ALLOWED_TIME_SLOTS = [
  '08:00 AM - 11:00 AM',
  '11:00 AM - 02:00 PM',
  '02:00 PM - 05:00 PM',
  '05:00 PM - 08:00 PM',
] as const;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const validateCreatePickupRequest = (
  body: Record<string, unknown>
): CreatePickupRequestInput => {
  const rawItems = body.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new ApiError(400, 'Please select at least one waste category.');
  }

  if (rawItems.length > 20) {
    throw new ApiError(400, 'You can include at most 20 categories per request.');
  }

  const seenCategoryIds = new Set<string>();
  const items: CreatePickupRequestItemInput[] = rawItems.map((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      throw new ApiError(400, `Invalid category item at position ${idx + 1}.`);
    }

    const item = entry as Record<string, unknown>;
    const categoryId =
      typeof item.categoryId === 'string' ? item.categoryId.trim() : '';
    if (!categoryId) {
      throw new ApiError(400, `Category ID is required for item ${idx + 1}.`);
    }

    if (seenCategoryIds.has(categoryId)) {
      throw new ApiError(400, 'Duplicate waste categories are not allowed.');
    }
    seenCategoryIds.add(categoryId);

    const weight = Number(item.estimatedWeightKg);
    if (!Number.isFinite(weight) || weight <= 0) {
      throw new ApiError(
        400,
        'Estimated weight (kg) must be greater than zero for every selected category.'
      );
    }

    const description =
      typeof item.description === 'string' && item.description.trim()
        ? item.description.trim().slice(0, 300)
        : undefined;

    const wasteImageUrl =
      typeof item.wasteImageUrl === 'string' && item.wasteImageUrl.trim()
        ? item.wasteImageUrl.trim()
        : undefined;

    return {
      categoryId,
      estimatedWeightKg: Math.round(weight * 100) / 100,
      ...(description ? { description } : {}),
      ...(wasteImageUrl ? { wasteImageUrl } : {}),
    };
  });

  const areaId = typeof body.areaId === 'string' ? body.areaId.trim() : '';
  if (!areaId) {
    throw new ApiError(400, 'Please select an active service area.');
  }

  const pickupAddress =
    typeof body.pickupAddress === 'string' ? body.pickupAddress.trim() : '';
  if (pickupAddress.length < 5 || pickupAddress.length > 250) {
    throw new ApiError(
      400,
      'Pickup address must be between 5 and 250 characters.'
    );
  }

  const preferredDate =
    typeof body.preferredDate === 'string' ? body.preferredDate.trim() : '';
  if (!DATE_REGEX.test(preferredDate)) {
    throw new ApiError(400, 'Preferred pickup date must be in YYYY-MM-DD format.');
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  if (preferredDate < todayStr) {
    throw new ApiError(400, 'Preferred pickup date cannot be in the past.');
  }

  const timeSlot = typeof body.timeSlot === 'string' ? body.timeSlot.trim() : '';
  if (!timeSlot) {
    throw new ApiError(400, 'Please select a preferred time slot.');
  }

  const instructions =
    typeof body.instructions === 'string' && body.instructions.trim()
      ? body.instructions.trim().slice(0, 500)
      : undefined;

  return {
    items,
    areaId,
    pickupAddress,
    preferredDate,
    timeSlot,
    ...(instructions ? { instructions } : {}),
  };
};
