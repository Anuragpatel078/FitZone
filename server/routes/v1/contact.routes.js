import { Router } from "express";
import { submitContactMessage } from "../../controllers/contact.controller.js";
import {
  requireCsrfTokenAlways,
} from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import { validateContactSubmission } from "../../validators/contact.validator.js";
import createAuthRateLimit from "../../utils/authRateLimit.js";
import env from "../../config/env.js";

const router = Router();
const contactLimiter = createAuthRateLimit({
  prefix: "contact",
  windowMs: env.CONTACT_RATE_LIMIT_WINDOW_MS,
  limit: env.CONTACT_RATE_LIMIT_MAX,
  message: "Too many contact submissions. Please try again later.",
});

router.use(noStoreMiddleware);
router.post(
  "/",
  contactLimiter,
  requireCsrfTokenAlways,
  validateContactSubmission,
  submitContactMessage
);

export default router;
