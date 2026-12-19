import { Router } from "express";
import {
  getMemberDashboardOverview,
  listMemberAttendance,
  listMemberNotifications,
  listMemberPayments,
  markMemberNotificationRead,
  markAllMemberNotificationsRead,
} from "../../controllers/memberDashboard.controller.js";
import {
  getMemberProfile,
  updateMemberProfile,
} from "../../controllers/memberProfile.controller.js";
import { changePassword } from "../../controllers/auth.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateMemberOverviewQuery,
  validateMemberAttendanceQuery,
  validateMemberNotificationsQuery,
  validateMemberPaymentsQuery,
} from "../../validators/memberDashboard.validator.js";
import {
  validateMemberPasswordChangeBody,
  validateMemberProfileBody,
} from "../../validators/memberProfile.validator.js";
import { validateNotificationIdParam } from "../../validators/notification.validator.js";

const router = Router();
const memberOnly = createProtectedRoute("user");

router.use(noStoreMiddleware);

router.get(
  "/overview",
  ...memberOnly,
  validateMemberOverviewQuery,
  getMemberDashboardOverview
);
router.get(
  "/profile",
  ...memberOnly,
  getMemberProfile
);
router.patch(
  "/profile",
  ...memberOnly,
  requireCsrfToken,
  validateMemberProfileBody,
  updateMemberProfile
);
router.patch(
  "/change-password",
  ...memberOnly,
  requireCsrfToken,
  validateMemberPasswordChangeBody,
  changePassword
);
router.get(
  "/payments",
  ...memberOnly,
  validateMemberPaymentsQuery,
  listMemberPayments
);
router.get(
  "/attendance",
  ...memberOnly,
  validateMemberAttendanceQuery,
  listMemberAttendance
);
router.get(
  "/notifications",
  ...memberOnly,
  validateMemberNotificationsQuery,
  listMemberNotifications
);
router.patch(
  "/notifications/read-all",
  ...memberOnly,
  requireCsrfToken,
  markAllMemberNotificationsRead
);
router.patch(
  "/notifications/:notificationId/read",
  ...memberOnly,
  requireCsrfToken,
  validateNotificationIdParam,
  markMemberNotificationRead
);

export default router;
