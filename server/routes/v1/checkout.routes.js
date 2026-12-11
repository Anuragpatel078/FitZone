import { Router } from "express";
import { createCheckoutOrder } from "../../controllers/checkout.controller.js";
import {
  verifyCheckoutPayment,
} from "../../controllers/paymentVerification.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateCheckoutOrderRequest,
} from "../../validators/checkout.validator.js";
import {
  validatePaymentVerificationRequest,
} from "../../validators/paymentVerification.validator.js";

const router = Router();
const memberOnly = createProtectedRoute("user");

router.use(noStoreMiddleware);

router.post(
  "/orders",
  ...memberOnly,
  requireCsrfToken,
  validateCheckoutOrderRequest,
  createCheckoutOrder
);

router.post(
  "/verify",
  ...memberOnly,
  requireCsrfToken,
  validatePaymentVerificationRequest,
  verifyCheckoutPayment
);

export default router;
