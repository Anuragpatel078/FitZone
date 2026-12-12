import { Router } from "express";
import {
  getGymSettings,
  getSettingsOverview,
  updateGymSettings,
  updateOwnerProfile,
} from "../../controllers/settings.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateSettingsGymId,
  validateSettingsGymUpdate,
  validateSettingsProfileUpdate,
} from "../../validators/settings.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);

router.get("/", ...ownerOnly, getSettingsOverview);
router.patch(
  "/profile",
  ...ownerOnly,
  requireCsrfToken,
  validateSettingsProfileUpdate,
  updateOwnerProfile
);
router.get(
  "/gyms/:gymId",
  ...ownerOnly,
  validateSettingsGymId,
  getGymSettings
);
router.patch(
  "/gyms/:gymId",
  ...ownerOnly,
  requireCsrfToken,
  validateSettingsGymId,
  validateSettingsGymUpdate,
  updateGymSettings
);

export default router;
