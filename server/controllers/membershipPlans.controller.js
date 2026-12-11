import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import membershipPlansService from "../services/membershipPlans.service.js";

export const listMembershipPlans = asyncHandler(async (req, res) => {
  const data = await membershipPlansService.listPlans(
    req.user.id,
    req.membershipPlanListQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Membership plans retrieved successfully.")
  );
});

export const getMembershipPlanDetails = asyncHandler(async (req, res) => {
  const data = await membershipPlansService.getPlanDetails(
    req.user.id,
    req.membershipPlanId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Membership plan retrieved successfully.")
  );
});

export const createMembershipPlan = asyncHandler(async (req, res) => {
  const data = await membershipPlansService.createPlan(
    req.user.id,
    req.membershipPlanCreate
  );

  res.status(201).json(
    new ApiResponse(201, data, "Membership plan created successfully.")
  );
});

export const updateMembershipPlan = asyncHandler(async (req, res) => {
  const data = await membershipPlansService.updatePlan(
    req.user.id,
    req.membershipPlanId,
    req.membershipPlanUpdate
  );

  res.status(200).json(
    new ApiResponse(200, data, "Membership plan updated successfully.")
  );
});
