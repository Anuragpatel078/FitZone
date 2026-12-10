const asyncHandler = require('../middleware/asyncHandler');
const ApiResponse = require('../utils/apiResponse');
const paymentService = require('../services/payment.service');

const createOrder = asyncHandler(async (req, res) => {
  const idempotencyKey =
    req.body.idempotencyKey || req.get('x-idempotency-key') || null;

  const result = await paymentService.createOrder({
    userId: req.user._id,
    planId: req.body.planId,
    idempotencyKey,
  });

  return ApiResponse.success(
    res,
    result,
    result.reused ? 'Existing Razorpay order retrieved' : 'Razorpay order created',
    result.reused ? 200 : 201
  );
});

const verifyPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.verifyPayment({
    userId: req.user._id,
    razorpay_order_id: req.body.razorpay_order_id,
    razorpay_payment_id: req.body.razorpay_payment_id,
    razorpay_signature: req.body.razorpay_signature,
  });

  return ApiResponse.success(
    res,
    result,
    result.alreadyVerified
      ? 'Payment already verified'
      : 'Payment verified and membership activated'
  );
});

const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-razorpay-signature');
  const eventIdHeader = req.get('x-razorpay-event-id');

  const result = await paymentService.processWebhook({
    rawBody: req.body,
    signature,
    eventIdHeader,
  });

  return ApiResponse.success(res, result, 'Webhook processed');
});

const getMyPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.getMyPayments(req.user._id, req.query);
  return ApiResponse.success(res, result, 'Payments retrieved successfully');
});

const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await paymentService.getPaymentByIdForRequester(
    req.params.id,
    req.user
  );
  return ApiResponse.success(res, { payment }, 'Payment retrieved successfully');
});

module.exports = {
  createOrder,
  verifyPayment,
  handleWebhook,
  getMyPayments,
  getPaymentById,
};
