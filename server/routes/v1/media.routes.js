import { Router } from "express";
import {
  deleteImage,
  uploadImage,
} from "../../controllers/media.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import { requireCsrfToken } from "../../middleware/csrf.middleware.js";
import requireMediaUploader from "../../middleware/mediaUploadAuth.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import { parseImageUpload } from "../../utils/imageUpload.js";
import {
  validateMediaAssetId,
  validateMediaUploadContext,
} from "../../validators/media.validator.js";

const router = Router();
const authenticated = createProtectedRoute();

router.use(noStoreMiddleware);
router.post(
  "/images",
  ...authenticated,
  requireMediaUploader,
  requireCsrfToken,
  parseImageUpload,
  validateMediaUploadContext,
  uploadImage
);
router.delete(
  "/images/:mediaId",
  ...authenticated,
  requireCsrfToken,
  validateMediaAssetId,
  deleteImage
);

export default router;
