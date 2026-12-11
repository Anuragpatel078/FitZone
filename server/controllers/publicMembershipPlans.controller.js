import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import publicMembershipPlansService from "../services/publicMembershipPlans.service.js";

export const listPublicMembershipPlans = asyncHandler(async (req, res) => {
  const data = await publicMembershipPlansService.listAvailablePlans();

  res.status(200).json(
    new ApiResponse(200, data, "Membership plans retrieved successfully.")
  );
});

export const getPublicMembershipPlanDetails = asyncHandler(async (req, res) => {
  const data = await publicMembershipPlansService.getAvailablePlanDetails(
    req.publicMembershipPlanId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Membership plan retrieved successfully.")
  );
});
