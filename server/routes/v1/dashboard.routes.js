import { Router } from "express";
import { getDashboardOverview } from "../../controllers/dashboard.controller.js";
import {
  listOwnerNotifications,
  markOwnerNotificationRead,
  markAllOwnerNotificationsRead,
} from "../../controllers/dashboard.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import { validateDashboardQuery } from "../../validators/dashboard.validator.js";
import { parseMemberNotificationsQuery } from "../../validators/memberDashboard.validator.js";
import { validateNotificationIdParam } from "../../validators/notification.validator.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);
router.get(
  "/overview",
  ...ownerOnly,
  validateDashboardQuery,
  getDashboardOverview
);

router.get(
  "/notifications",
  ...ownerOnly,
  (req, res, next) => {
    try {
      req.ownerNotificationsQuery = parseMemberNotificationsQuery(req.query);
      next();
    } catch (error) {
      next(error);
    }
  },
  listOwnerNotifications
);
router.patch(
  "/notifications/read-all",
  ...ownerOnly,
  requireCsrfToken,
  markAllOwnerNotificationsRead
);
router.patch(
  "/notifications/:notificationId/read",
  ...ownerOnly,
  requireCsrfToken,
  validateNotificationIdParam,
  markOwnerNotificationRead
);

export default router;
