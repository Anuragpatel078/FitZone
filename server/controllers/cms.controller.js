import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import cmsService from "../services/cms.service.js";

export const listCmsGyms = asyncHandler(async (req, res) => {
  const data = await cmsService.listOwnedGyms(req.user.id);

  res.status(200).json(
    new ApiResponse(200, data, "CMS gyms retrieved successfully.")
  );
});

export const getCms = asyncHandler(async (req, res) => {
  const data = await cmsService.getCms(req.user.id, req.cmsGymId);

  res.status(200).json(
    new ApiResponse(200, data, "CMS content retrieved successfully.")
  );
});

export const updateCmsAbout = asyncHandler(async (req, res) => {
  const data = await cmsService.updateAbout(
    req.user.id,
    req.cmsGymId,
    req.cmsAboutUpdate
  );

  res.status(200).json(
    new ApiResponse(200, data, "About content saved successfully.")
  );
});

export const updateCmsFacilities = asyncHandler(async (req, res) => {
  const data = await cmsService.updateFacilities(
    req.user.id,
    req.cmsGymId,
    req.cmsFacilitiesUpdate
  );

  res.status(200).json(
    new ApiResponse(200, data, "Facilities content saved successfully.")
  );
});

export const listCmsTrainers = asyncHandler(async (req, res) => {
  const data = await cmsService.listCmsTrainers(
    req.user.id,
    req.cmsGymId,
    req.cmsListQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "CMS trainers retrieved successfully.")
  );
});

export const listCmsPlans = asyncHandler(async (req, res) => {
  const data = await cmsService.listCmsPlans(
    req.user.id,
    req.cmsGymId,
    req.cmsListQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "CMS membership plans retrieved successfully.")
  );
});

export const updateCmsTrainerPublication = asyncHandler(async (req, res) => {
  const data = await cmsService.updateTrainerPublication(
    req.user.id,
    req.cmsGymId,
    req.cmsTrainerId,
    req.cmsPublicationUpdate.isPublished
  );

  res.status(200).json(
    new ApiResponse(200, data, "Trainer publication updated successfully.")
  );
});

export const updateCmsPlanPublication = asyncHandler(async (req, res) => {
  const data = await cmsService.updatePlanPublication(
    req.user.id,
    req.cmsGymId,
    req.cmsPlanId,
    req.cmsPublicationUpdate.isPublished
  );

  res.status(200).json(
    new ApiResponse(200, data, "Membership plan publication updated successfully.")
  );
});
