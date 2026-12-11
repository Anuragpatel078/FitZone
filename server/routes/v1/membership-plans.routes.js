import { Router } from "express";
import {
  createMembershipPlan,
  getMembershipPlanDetails,
  listMembershipPlans,
  updateMembershipPlan,
} from "../../controllers/membershipPlans.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateMembershipPlanCreate,
  validateMembershipPlanIdParam,
  validateMembershipPlanListQuery,
  validateMembershipPlanUpdate,
} from "../../validators/membershipPlan.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);

router.get(
  "/",
  ...ownerOnly,
  validateMembershipPlanListQuery,
  listMembershipPlans
);
router.get(
  "/:planId",
  ...ownerOnly,
  validateMembershipPlanIdParam,
  getMembershipPlanDetails
);
router.post(
  "/",
  ...ownerOnly,
  requireCsrfToken,
  validateMembershipPlanCreate,
  createMembershipPlan
);
router.patch(
  "/:planId",
  ...ownerOnly,
  requireCsrfToken,
  validateMembershipPlanIdParam,
  validateMembershipPlanUpdate,
  updateMembershipPlan
);

export default router;
