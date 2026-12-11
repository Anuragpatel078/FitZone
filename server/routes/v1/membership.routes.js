import { Router } from "express";
import {
  getMembershipDetails,
  listMemberships,
  membershipUpdateUnavailable,
} from "../../controllers/membership.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateMembershipIdParam,
  validateMembershipListQuery,
} from "../../validators/membership.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);

router.get(
  "/",
  ...ownerOnly,
  validateMembershipListQuery,
  listMemberships
);
router.get(
  "/:membershipId",
  ...ownerOnly,
  validateMembershipIdParam,
  getMembershipDetails
);
router.patch(
  "/:membershipId",
  ...ownerOnly,
  requireCsrfToken,
  validateMembershipIdParam,
  membershipUpdateUnavailable
);

export default router;
