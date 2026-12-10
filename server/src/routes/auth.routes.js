const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { validationResult } = require('express-validator');
const {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
} = require('../controllers/auth.controller');
const {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} = require('../validators/auth.validator');
const { protect } = require('../middleware/auth');
const ApiResponse = require('../utils/apiResponse');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(
      res,
      errors.array().map((e) => ({ field: e.path, message: e.msg }))
    );
  }
  next();
};

const createAuthLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    message: { success: false, message },
    standardHeaders: true,
    legacyHeaders: false,
  });

const authRateLimiter = createAuthLimiter(
  15 * 60 * 1000,
  parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || 20,
  'Too many authentication requests, please try again later'
);

const forgotPasswordRateLimiter = createAuthLimiter(
  60 * 60 * 1000,
  parseInt(process.env.FORGOT_RATE_LIMIT_MAX, 10) || 5,
  'Too many password reset requests, please try again later'
);

router.post('/register', authRateLimiter, registerValidator, validate, register);
router.post('/login', authRateLimiter, loginValidator, validate, login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.post('/forgot-password', forgotPasswordRateLimiter, forgotPasswordValidator, validate, forgotPassword);
router.post('/reset-password/:token', resetPasswordValidator, validate, resetPassword);

module.exports = router;
