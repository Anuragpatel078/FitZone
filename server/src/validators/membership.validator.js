const { body, param, query } = require('express-validator');

const membershipIdValidator = [
  param('id').isMongoId().withMessage('Invalid membership ID'),
];

const preparePurchaseValidator = [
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

const adminListMembershipsValidator = [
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
  query('status')
    .optional()
    .isIn(['pending', 'active', 'expired', 'cancelled'])
    .withMessage('status must be pending, active, expired, or cancelled'),
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('search cannot exceed 100 characters'),
];

const cancelMembershipValidator = [
  ...membershipIdValidator,
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Cancellation reason is required')
    .isLength({ min: 3, max: 500 })
    .withMessage('Cancellation reason must be between 3 and 500 characters'),
];

module.exports = {
  membershipIdValidator,
  preparePurchaseValidator,
  adminListMembershipsValidator,
  cancelMembershipValidator,
};
