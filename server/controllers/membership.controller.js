import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import membershipService from "../services/membership.service.js";

export const listMemberships = asyncHandler(async (req, res) => {
  const data = await membershipService.listMemberships(
    req.user.id,
    req.membershipListQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Memberships retrieved successfully.")
  );
});

export const getMembershipDetails = asyncHandler(async (req, res) => {
  const data = await membershipService.getMembershipDetails(
    req.user.id,
    req.membershipId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Membership details retrieved successfully.")
  );
});

export const membershipUpdateUnavailable = (req, res) =>
  res.status(501).json(
    new ApiResponse(
      501,
      null,
      "Membership updates are unavailable until a verified payment workflow is implemented."
    )
  );
