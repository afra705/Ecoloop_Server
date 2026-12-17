import { ObjectId } from 'mongodb';
import { UserRole } from '../../config/auth.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  getNotificationsCollection,
  NotificationDocument,
  NotificationDTO,
  NotificationType,
  toNotificationDTO,
} from './notification.model.js';

export interface CreateNotificationInput {
  userId: string;
  recipientRole: UserRole;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId: string;
  requestNumber: string;
}

export const createNotification = async (
  input: CreateNotificationInput
): Promise<NotificationDTO> => {
  const col = getNotificationsCollection();
  const doc: NotificationDocument = {
    ...input,
    isRead: false,
    createdAt: new Date(),
  };

  const result = await col.insertOne(doc);
  return toNotificationDTO({ ...doc, _id: result.insertedId });
};

export const createManyNotifications = async (
  inputs: CreateNotificationInput[]
): Promise<void> => {
  if (inputs.length === 0) return;
  const col = getNotificationsCollection();
  const now = new Date();
  const docs: NotificationDocument[] = inputs.map((item) => ({
    ...item,
    isRead: false,
    createdAt: now,
  }));
  await col.insertMany(docs);
};

export const listUserNotifications = async (
  userId: string
): Promise<NotificationDTO[]> => {
  const col = getNotificationsCollection();
  const docs = await col
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(30)
    .toArray();

  return docs.map(toNotificationDTO);
};

export const markNotificationRead = async (
  userId: string,
  notificationId: string
): Promise<NotificationDTO> => {
  if (!ObjectId.isValid(notificationId)) {
    throw new ApiError(400, 'Invalid notification ID.');
  }

  const col = getNotificationsCollection();
  const objectId = new ObjectId(notificationId);

  const existing = await col.findOne({ _id: objectId });
  if (!existing) {
    throw new ApiError(404, 'Notification not found.');
  }

  if (existing.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to update this notification.');
  }

  await col.updateOne({ _id: objectId }, { $set: { isRead: true } });
  return toNotificationDTO({ ...existing, isRead: true });
};
