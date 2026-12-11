import { Router } from "express";
import {
  login,
  logout,
  register,
  getCurrentUser,
  forgotPassword,
  resetPassword,
  changePassword,
  verifyEmail,
  resendVerification,
} from "../../controllers/auth.controller.js";
import { protect } from "../../middleware/auth.middleware.js";
import {
  issueCsrfToken,
  requireCsrfToken,
} from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import createAuthRateLimit from "../../utils/authRateLimit.js";
import env from "../../config/env.js";

const router = Router();

router.use(noStoreMiddleware);

const loginLimiter = createAuthRateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  message: "Too many login attempts. Please try again later.",
});

const registrationLimiter = createAuthRateLimit({
  windowMs: env.REGISTRATION_RATE_LIMIT_WINDOW_MS,
  limit: env.REGISTRATION_RATE_LIMIT_MAX,
  message: "Too many registration attempts. Please try again later.",
});

const forgotPasswordLimiter = createAuthRateLimit({
  windowMs: env.PASSWORD_RESET_RATE_LIMIT_WINDOW_MS,
  limit: env.PASSWORD_RESET_RATE_LIMIT_MAX,
  message: "Too many password reset requests. Please try again later.",
});

const resetPasswordLimiter = createAuthRateLimit({
  windowMs: env.PASSWORD_RESET_RATE_LIMIT_WINDOW_MS,
  limit: env.PASSWORD_RESET_RATE_LIMIT_MAX,
  message: "Too many password reset requests. Please try again later.",
});

const resendVerificationLimiter = createAuthRateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  message: "Too many verification requests. Please try again later.",
});

router.post("/register", registrationLimiter, register);
router.post("/login", loginLimiter, login);
router.get("/csrf-token", issueCsrfToken);
router.post("/logout", requireCsrfToken, logout);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPasswordLimiter, resetPassword);
router.patch(
  "/change-password",
  protect,
  requireCsrfToken,
  changePassword
);
router.get("/verify-email", verifyEmail);
router.post(
  "/resend-verification",
  resendVerificationLimiter,
  resendVerification
);
router.get("/me", protect, getCurrentUser);

export default router;
