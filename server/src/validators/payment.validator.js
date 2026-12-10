const { body, param, query } = require('express-validator');

const createOrderValidator = [
  body('planId')
    .notEmpty()
    .withMessage('planId is required')
    .isMongoId()
    .withMessage('Invalid planId'),
  body('idempotencyKey')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 4, max: 128 })
    .withMessage('idempotencyKey must be between 4 and 128 characters'),
];

const verifyPaymentValidator = [
  body('razorpay_order_id')
    .trim()
    .notEmpty()
    .withMessage('razorpay_order_id is required'),
  body('razorpay_payment_id')
    .trim()
    .notEmpty()
    .withMessage('razorpay_payment_id is required'),
  body('razorpay_signature')
    .trim()
    .notEmpty()
    .withMessage('razorpay_signature is required'),
];

const paymentIdValidator = [
  param('id').isMongoId().withMessage('Invalid payment ID'),
];

const myPaymentsValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be a positive integer')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be between 1 and 100')
    .toInt(),
];

const adminListPaymentsValidator = [
  ...myPaymentsValidator,
  query('status')
    .optional()
    .isIn(['created', 'pending', 'success', 'failed', 'refunded'])
    .withMessage('status must be created, pending, success, failed, or refunded'),
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('search cannot exceed 100 characters'),
];

module.exports = {
  createOrderValidator,
  verifyPaymentValidator,
  paymentIdValidator,
  myPaymentsValidator,
  adminListPaymentsValidator,
};
