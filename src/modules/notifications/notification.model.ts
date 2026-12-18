import { Collection, ObjectId } from 'mongodb';
import { getDB } from '../../config/db.js';
import { UserRole } from '../../config/auth.js';

export type NotificationType =
  | 'REQUEST_APPROVED'
  | 'REQUEST_ASSIGNED'
  | 'REQUEST_REJECTED'
  | 'REQUEST_REASSIGNED'
  | 'REQUEST_SCHEDULED'
  | 'REQUEST_COLLECTED'
  | 'REQUEST_FINAL_FEE_CONFIRMED'
  | 'REQUEST_COMPLETED'
  | 'PAYMENT_SUCCEEDED';

export interface NotificationDocument {
  _id?: ObjectId;
  userId: string;
  recipientRole: UserRole;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId: string;
  requestNumber: string;
  isRead: boolean;
  createdAt: Date;
}

export interface NotificationDTO {
  id: string;
  userId: string;
  recipientRole: UserRole;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId: string;
  requestNumber: string;
  isRead: boolean;
  createdAt: string;
}

export const NOTIFICATIONS_COLLECTION = 'notifications';

export const getNotificationsCollection = (): Collection<NotificationDocument> => {
  return getDB().collection<NotificationDocument>(NOTIFICATIONS_COLLECTION);
};

export const toNotificationDTO = (
  doc: NotificationDocument & { _id: ObjectId }
): NotificationDTO => ({
  id: doc._id.toHexString(),
  userId: doc.userId,
  recipientRole: doc.recipientRole,
  type: doc.type,
  title: doc.title,
  message: doc.message,
  relatedRequestId: doc.relatedRequestId,
  requestNumber: doc.requestNumber,
  isRead: Boolean(doc.isRead),
  createdAt:
    doc.createdAt instanceof Date
      ? doc.createdAt.toISOString()
      : new Date().toISOString(),
});
