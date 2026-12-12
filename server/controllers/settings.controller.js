import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import settingsService from "../services/settings.service.js";

export const getSettingsOverview = asyncHandler(async (req, res) => {
  const data = await settingsService.getOverview(req.user.id);

  res.status(200).json(
    new ApiResponse(200, data, "Settings retrieved successfully.")
  );
});

export const getGymSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.getGymSettings(
    req.user.id,
    req.settingsGymId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Gym settings retrieved successfully.")
  );
});

export const updateOwnerProfile = asyncHandler(async (req, res) => {
  const data = await settingsService.updateProfile(
    req.user.id,
    req.settingsProfile
  );

  res.status(200).json(
    new ApiResponse(200, data, "Profile settings updated successfully.")
  );
});

export const updateGymSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.updateGymSettings(
    req.user.id,
    req.settingsGymId,
    req.settingsGymUpdate
  );

  res.status(200).json(
    new ApiResponse(200, data, "Gym settings updated successfully.")
  );
});
