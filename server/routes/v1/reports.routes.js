import { Router } from "express";
import { getReports } from "../../controllers/reports.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import { validateReportsQuery } from "../../validators/reports.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);
router.get("/", ...ownerOnly, validateReportsQuery, getReports);

export default router;
