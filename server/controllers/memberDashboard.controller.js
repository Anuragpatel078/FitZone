import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import memberDashboardService from "../services/memberDashboard.service.js";

export const getMemberDashboardOverview = asyncHandler(async (req, res) => {
  const data = await memberDashboardService.getOverview(req.user.id);

  res.status(200).json(
    new ApiResponse(200, data, "Member dashboard overview retrieved successfully.")
  );
});

export const listMemberPayments = asyncHandler(async (req, res) => {
  const data = await memberDashboardService.listPayments(
    req.user.id,
    req.memberPaymentsQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Member payment history retrieved successfully.")
  );
});

export const listMemberAttendance = asyncHandler(async (req, res) => {
  const data = await memberDashboardService.listAttendance(
    req.user.id,
    req.memberAttendanceQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Member attendance history retrieved successfully.")
  );
});

export const listMemberNotifications = asyncHandler(async (req, res) => {
  const data = await memberDashboardService.listNotifications(
    req.user.id,
    req.memberNotificationsQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Member notifications retrieved successfully.")
  );
});
