import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import reportsService from "../services/reports.service.js";

export const getReports = asyncHandler(async (req, res) => {
  const data = await reportsService.getReports(
    req.user.id,
    req.reportsQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Reports retrieved successfully.")
  );
});
