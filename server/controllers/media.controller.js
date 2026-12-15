import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import mediaService from "../services/media.service.js";

export const uploadImage = asyncHandler(async (req, res) => {
  const data = await mediaService.uploadImage({
    userId: req.user.id,
    role: req.user.role,
    isEmailVerified: req.user.isEmailVerified,
    ...req.mediaUploadContext,
    image: req.validatedImage,
  });

  res.status(201).json(
    new ApiResponse(201, data, "Image uploaded successfully.")
  );
});

export const deleteImage = asyncHandler(async (req, res) => {
  const data = await mediaService.deleteImage({
    userId: req.user.id,
    mediaId: req.mediaAssetId,
  });

  res.status(200).json(
    new ApiResponse(200, data, "Image deleted successfully.")
  );
});
