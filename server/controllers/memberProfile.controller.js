import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import memberProfileService from "../services/memberProfile.service.js";

export const createMemberProfileController = ({
  profileService = memberProfileService,
} = {}) => {
  const getMemberProfile = asyncHandler(async (req, res) => {
    const profile = await profileService.getProfile(req.user.id);

    res.status(200).json(
      new ApiResponse(200, { profile }, "Member profile retrieved successfully.")
    );
  });

  const updateMemberProfile = asyncHandler(async (req, res) => {
    const profile = await profileService.updateProfile(
      req.user.id,
      req.memberProfileInput
    );

    res.status(200).json(
      new ApiResponse(200, { profile }, "Member profile updated successfully.")
    );
  });

  return {
    getMemberProfile,
    updateMemberProfile,
  };
};

const memberProfileController = createMemberProfileController();

export const getMemberProfile = memberProfileController.getMemberProfile;
export const updateMemberProfile = memberProfileController.updateMemberProfile;
