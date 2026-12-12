import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import dashboardOverviewService from "../services/dashboardOverview.service.js";

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const data = await dashboardOverviewService.getOverview(
    req.user.id,
    req.dashboardQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Dashboard overview retrieved successfully.")
  );
});
