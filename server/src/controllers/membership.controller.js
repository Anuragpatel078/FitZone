const asyncHandler = require('../middleware/asyncHandler');
const ApiResponse = require('../utils/apiResponse');
const membershipService = require('../services/membership.service');

const getMyMemberships = asyncHandler(async (req, res) => {
  const memberships = await membershipService.getMyMemberships(req.user._id);
  return ApiResponse.success(
    res,
    { memberships },
    'Memberships retrieved successfully'
  );
});

const getMembershipById = asyncHandler(async (req, res) => {
  const membership = await membershipService.getMembershipByIdForRequester(
    req.params.id,
    req.user
  );
  return ApiResponse.success(
    res,
    { membership },
    'Membership retrieved successfully'
  );
});

const preparePurchase = asyncHandler(async (req, res) => {
  const idempotencyKey =
    req.body.idempotencyKey || req.get('x-idempotency-key') || null;

  const result = await membershipService.preparePurchase({
    userId: req.user._id,
    planId: req.body.planId,
    idempotencyKey,
  });

  return ApiResponse.success(
    res,
    {
      membership: result.membership,
      payment: result.payment,
      reused: result.reused,
    },
    result.reused
      ? 'Existing pending purchase retrieved'
      : 'Purchase prepared and awaiting payment verification',
    result.reused ? 200 : 201
  );
});

module.exports = {
  getMyMemberships,
  getMembershipById,
  preparePurchase,
};
