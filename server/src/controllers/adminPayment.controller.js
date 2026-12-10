const asyncHandler = require('../middleware/asyncHandler');
const ApiResponse = require('../utils/apiResponse');
const paymentService = require('../services/payment.service');

const listPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.listPaymentsAdmin(req.query);
  return ApiResponse.success(res, result, 'Payments retrieved successfully');
});

module.exports = {
  listPayments,
};
