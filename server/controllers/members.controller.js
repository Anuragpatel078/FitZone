import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import membersService from "../services/members.service.js";

export const listMembers = asyncHandler(async (req, res) => {
  const data = await membersService.listMembers(
    req.user.id,
    req.memberListQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Members retrieved successfully.")
  );
});

export const getMemberDetails = asyncHandler(async (req, res) => {
  const data = await membersService.getMemberDetails(
    req.user.id,
    req.memberId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Member details retrieved successfully.")
  );
});

export const updateMember = asyncHandler(async (req, res) => {
  const member = await membersService.updateMember(
    req.user.id,
    req.memberId,
    req.memberProfileUpdate
  );

  res.status(200).json(
    new ApiResponse(200, { member }, "Member profile updated successfully.")
  );
});
