const asyncHandler = require('../middleware/asyncHandler');
const ApiResponse = require('../utils/apiResponse');
const membershipService = require('../services/membership.service');
const { expireOverdueMemberships } = require('../services/membershipExpiry.service');

const listMemberships = asyncHandler(async (req, res) => {
  const result = await membershipService.listMembershipsAdmin(req.query);
  return ApiResponse.success(res, result, 'Memberships retrieved successfully');
});

const getMembershipDetails = asyncHandler(async (req, res) => {
  const membership = await membershipService.getMembershipByIdForRequester(
    req.params.id,
    req.user
  );
  return ApiResponse.success(
    res,
    { membership },
    'Membership details retrieved successfully'
  );
});

const cancelMembership = asyncHandler(async (req, res) => {
  const membership = await membershipService.cancelMembershipAdmin(
    req.params.id,
    req.user,
    req.body.reason
  );
  return ApiResponse.success(
    res,
    { membership },
    'Membership cancelled successfully'
  );
});

const triggerExpiryCheck = asyncHandler(async (req, res) => {
  const result = await expireOverdueMemberships();
  console.info(
    `[AUDIT] Manual expiry check triggered by admin ${req.user._id} — modified ${result.modifiedCount} membership(s)`
  );
  return ApiResponse.success(res, result, 'Membership expiry check completed');
});

module.exports = {
  listMemberships,
  getMembershipDetails,
  cancelMembership,
  triggerExpiryCheck,
};
