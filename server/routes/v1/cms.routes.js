import { Router } from "express";
import {
  getCms,
  listCmsGyms,
  listCmsPlans,
  listCmsTrainers,
  updateCmsAbout,
  updateCmsFacilities,
  updateCmsPlanPublication,
  updateCmsTrainerPublication,
} from "../../controllers/cms.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateCmsAboutUpdate,
  validateCmsFacilitiesUpdate,
  validateCmsGymId,
  validateCmsListQuery,
  validateCmsPlanId,
  validateCmsPublicationUpdate,
  validateCmsTrainerId,
} from "../../validators/cms.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);

router.get("/", ...ownerOnly, listCmsGyms);
router.get(
  "/gyms/:gymId",
  ...ownerOnly,
  validateCmsGymId,
  getCms
);
router.patch(
  "/gyms/:gymId/about",
  ...ownerOnly,
  requireCsrfToken,
  validateCmsGymId,
  validateCmsAboutUpdate,
  updateCmsAbout
);
router.patch(
  "/gyms/:gymId/facilities",
  ...ownerOnly,
  requireCsrfToken,
  validateCmsGymId,
  validateCmsFacilitiesUpdate,
  updateCmsFacilities
);
router.get(
  "/gyms/:gymId/trainers",
  ...ownerOnly,
  validateCmsGymId,
  validateCmsListQuery,
  listCmsTrainers
);
router.patch(
  "/gyms/:gymId/trainers/:trainerId/publication",
  ...ownerOnly,
  requireCsrfToken,
  validateCmsGymId,
  validateCmsTrainerId,
  validateCmsPublicationUpdate,
  updateCmsTrainerPublication
);
router.get(
  "/gyms/:gymId/plans",
  ...ownerOnly,
  validateCmsGymId,
  validateCmsListQuery,
  listCmsPlans
);
router.patch(
  "/gyms/:gymId/plans/:planId/publication",
  ...ownerOnly,
  requireCsrfToken,
  validateCmsGymId,
  validateCmsPlanId,
  validateCmsPublicationUpdate,
  updateCmsPlanPublication
);

export default router;
