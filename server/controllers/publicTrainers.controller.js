import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import publicTrainersService from "../services/publicTrainers.service.js";

export const listPublicTrainers = asyncHandler(async (req, res) => {
  const data = await publicTrainersService.listPublicTrainers();

  res.status(200).json(
    new ApiResponse(200, data, "Public trainers retrieved successfully.")
  );
});
