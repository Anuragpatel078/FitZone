import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import dashboardOverviewService from "../services/dashboardOverview.service.js";
import notificationService from "../services/notification.service.js";

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const data = await dashboardOverviewService.getOverview(
    req.user.id,
    req.dashboardQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Dashboard overview retrieved successfully.")
  );
});

export const listOwnerNotifications = asyncHandler(async (req, res) => {
  const data = await notificationService.listForOwner(
    req.user.id,
    req.ownerNotificationsQuery
  );
  res.status(200).json(
    new ApiResponse(200, data, "Owner notifications retrieved successfully.")
  );
});

export const markOwnerNotificationRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markOwnerOneRead(
    req.user.id,
    req.notificationId
  );
  res.status(200).json(
    new ApiResponse(200, data, "Notification marked as read.")
  );
});

export const markAllOwnerNotificationsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markOwnerAllRead(req.user.id);
  res.status(200).json(
    new ApiResponse(200, data, "Notifications marked as read.")
  );
});
