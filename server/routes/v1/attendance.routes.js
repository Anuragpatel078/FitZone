import { Router } from "express";
import {
  checkInMember,
  checkOutAttendance,
  getAttendanceDetails,
  getAttendanceSummary,
  listAttendanceGyms,
  listAttendance,
} from "../../controllers/attendance.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateAttendanceIdParam,
  validateAttendanceListQuery,
  validateAttendanceSummaryQuery,
  validateManualCheckIn,
} from "../../validators/attendance.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);

router.get("/gyms", ...ownerOnly, listAttendanceGyms);
router.get("/", ...ownerOnly, validateAttendanceListQuery, listAttendance);
router.get(
  "/summary",
  ...ownerOnly,
  validateAttendanceSummaryQuery,
  getAttendanceSummary
);
router.get(
  "/:attendanceId",
  ...ownerOnly,
  validateAttendanceIdParam,
  getAttendanceDetails
);
router.post(
  "/check-in",
  ...ownerOnly,
  requireCsrfToken,
  validateManualCheckIn,
  checkInMember
);
router.patch(
  "/:attendanceId/check-out",
  ...ownerOnly,
  requireCsrfToken,
  validateAttendanceIdParam,
  checkOutAttendance
);

export default router;
