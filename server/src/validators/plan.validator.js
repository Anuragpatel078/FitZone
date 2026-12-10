const { body, param } = require('express-validator');

const planIdValidator = [
  param('id').isMongoId().withMessage('Invalid plan ID'),
];

const createPlanValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Plan name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Plan name must be between 2 and 50 characters'),
  body('durationInMonths')
    .isInt({ min: 1, max: 24 })
    .withMessage('Duration must be a whole number between 1 and 24 months')
    .toInt(),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number')
    .toFloat(),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Description is required')
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('features')
    .isArray({ min: 1 })
    .withMessage('Features must be a non-empty array'),
  body('features.*')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Each feature must be a non-empty string'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean')
    .toBoolean(),
];

const updatePlanValidator = [
  ...planIdValidator,
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Plan name must be between 2 and 50 characters'),
  body('durationInMonths')
    .optional()
    .isInt({ min: 1, max: 24 })
    .withMessage('Duration must be a whole number between 1 and 24 months')
    .toInt(),
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number')
    .toFloat(),
  body('description')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Description cannot be empty')
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('features')
    .optional()
    .isArray({ min: 1 })
    .withMessage('Features must be a non-empty array'),
  body('features.*')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Each feature must be a non-empty string'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean')
    .toBoolean(),
];

const updatePlanStatusValidator = [
  ...planIdValidator,
  body('isActive')
    .isBoolean()
    .withMessage('isActive must be a boolean')
    .toBoolean(),
];

module.exports = {
  planIdValidator,
  createPlanValidator,
  updatePlanValidator,
  updatePlanStatusValidator,
};
