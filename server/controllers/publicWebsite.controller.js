import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import publicWebsiteService from "../services/publicWebsite.service.js";

export const getPublicWebsite = asyncHandler(async (req, res) => {
  const data = await publicWebsiteService.getPublicWebsite();

  res.status(200).json(
    new ApiResponse(200, data, "Public website content retrieved.")
  );
});
