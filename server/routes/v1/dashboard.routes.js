import { Router } from "express";
import { getDashboardOverview } from "../../controllers/dashboard.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import { validateDashboardQuery } from "../../validators/dashboard.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);
router.get(
  "/overview",
  ...ownerOnly,
  validateDashboardQuery,
  getDashboardOverview
);

export default router;
