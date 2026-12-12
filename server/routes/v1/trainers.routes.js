import { Router } from "express";
import {
  createTrainer,
  getTrainerDetails,
  listTrainers,
  updateTrainer,
  updateTrainerStatus,
} from "../../controllers/trainers.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateTrainerCreate,
  validateTrainerIdParam,
  validateTrainerListQuery,
  validateTrainerStatusUpdate,
  validateTrainerUpdate,
} from "../../validators/trainer.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);

router.get("/", ...ownerOnly, validateTrainerListQuery, listTrainers);
router.get(
  "/:trainerId",
  ...ownerOnly,
  validateTrainerIdParam,
  getTrainerDetails
);
router.post(
  "/",
  ...ownerOnly,
  requireCsrfToken,
  validateTrainerCreate,
  createTrainer
);
router.patch(
  "/:trainerId/status",
  ...ownerOnly,
  requireCsrfToken,
  validateTrainerIdParam,
  validateTrainerStatusUpdate,
  updateTrainerStatus
);
router.patch(
  "/:trainerId",
  ...ownerOnly,
  requireCsrfToken,
  validateTrainerIdParam,
  validateTrainerUpdate,
  updateTrainer
);

export default router;
