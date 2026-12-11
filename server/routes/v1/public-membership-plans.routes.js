import { Router } from "express";
import {
  getPublicMembershipPlanDetails,
  listPublicMembershipPlans,
} from "../../controllers/publicMembershipPlans.controller.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validatePublicMembershipPlanIdParam,
} from "../../validators/publicMembershipPlan.validator.js";

const router = Router();

router.use(noStoreMiddleware);

router.get("/", listPublicMembershipPlans);
router.get(
  "/:planId",
  validatePublicMembershipPlanIdParam,
  getPublicMembershipPlanDetails
);

export default router;
