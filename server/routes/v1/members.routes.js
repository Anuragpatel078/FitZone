import { Router } from "express";
import {
  getMemberDetails,
  listMembers,
  updateMember,
} from "../../controllers/members.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import {
  validateMemberIdParam,
  validateMemberListQuery,
  validateMemberProfileUpdate,
} from "../../validators/member.validator.js";

const router = Router();
const ownerOnly = createProtectedRoute("owner");

router.use(noStoreMiddleware);

router.get("/", ...ownerOnly, validateMemberListQuery, listMembers);
router.get(
  "/:memberId",
  ...ownerOnly,
  validateMemberIdParam,
  getMemberDetails
);
router.patch(
  "/:memberId",
  ...ownerOnly,
  requireCsrfToken,
  validateMemberIdParam,
  validateMemberProfileUpdate,
  updateMember
);

export default router;
