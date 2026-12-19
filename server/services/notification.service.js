import Notification from "../models/Notification.js";
import ApiError from "../utils/ApiError.js";

const NOTIFICATION_PROJECTION =
  "_id title message type isRead createdAt";

const serializeNotification = (notification) => ({
  id: String(notification._id),
  title: notification.title,
  message: notification.message,
  type: notification.type,
  isRead: notification.isRead,
  createdAt: notification.createdAt,
});

const createPagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

export const createNotificationService = ({
  NotificationModel = Notification,
} = {}) => {
  const createOnce = async ({
    user,
    gym,
    sourceKey,
    title,
    message,
    type,
  }) => {
    if (!user || !sourceKey || !title || !message || !type) {
      return null;
    }

    const document = {
      user,
      ...(gym ? { gym } : {}),
      sourceKey,
      title,
      message,
      type,
      isRead: false,
    };

    const existing = await NotificationModel.findOne({ sourceKey })
      .select("_id")
      .lean();
    if (existing) {
      return existing._id;
    }

    try {
      const created = await NotificationModel.create(document);
      return created._id;
    } catch (error) {
      if (error?.code === 11000) {
        const duplicate = await NotificationModel.findOne({ sourceKey })
          .select("_id")
          .lean();
        return duplicate?._id ?? null;
      }
      throw error;
    }
  };

  const createPostCommit = async (event) => {
    if (
      NotificationModel.db
      && NotificationModel.db.readyState !== undefined
      && NotificationModel.db.readyState !== 1
    ) {
      return;
    }
    try {
      await createOnce(event);
    } catch {
      console.error("Notification creation failed.");
    }
  };

  const listForMember = async (memberId, { page, limit }) => {
    if (!memberId) {
      throw new ApiError(401, "Authentication required.");
    }
    const filter = { user: memberId };
    let total;
    let unreadCount;
    let notifications;
    try {
      [total, unreadCount, notifications] = await Promise.all([
        NotificationModel.countDocuments(filter),
        NotificationModel.countDocuments({ ...filter, isRead: false }),
        NotificationModel.find(filter)
          .select(NOTIFICATION_PROJECTION)
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
      ]);
    } catch {
      throw new ApiError(503, "Notifications are temporarily unavailable.");
    }

    return {
      notifications: notifications.map(serializeNotification),
      unreadCount,
      pagination: createPagination(page, limit, total),
    };
  };

  const markMemberOneRead = async (memberId, notificationId) => {
    let notification;
    try {
      notification = await NotificationModel.findOneAndUpdate(
        { _id: notificationId, user: memberId, isRead: false },
        { $set: { isRead: true } },
        { returnDocument: "after" }
      ).select(NOTIFICATION_PROJECTION).lean();
    } catch {
      throw new ApiError(503, "Notifications are temporarily unavailable.");
    }

    if (!notification) {
      const existing = await NotificationModel.findOne({
        _id: notificationId,
        user: memberId,
      }).select(NOTIFICATION_PROJECTION).lean();
      if (!existing) {
        throw new ApiError(404, "Notification not found.");
      }
      return { notification: serializeNotification(existing), changed: false };
    }

    return { notification: serializeNotification(notification), changed: true };
  };

  const markMemberAllRead = async (memberId) => {
    let result;
    try {
      result = await NotificationModel.updateMany(
        { user: memberId, isRead: false },
        { $set: { isRead: true } }
      );
    } catch {
      throw new ApiError(503, "Notifications are temporarily unavailable.");
    }
    return {
      modifiedCount: result.modifiedCount ?? result.nModified ?? 0,
    };
  };

  return Object.freeze({
    createOnce,
    createPostCommit,
    listForMember,
    markMemberOneRead,
    markMemberAllRead,
    // A gym identifies the event, never the recipient of a private message.
    listForOwner: listForMember,
    markOwnerOneRead: markMemberOneRead,
    markOwnerAllRead: markMemberAllRead,
  });
};

const notificationService = createNotificationService();
export default notificationService;
