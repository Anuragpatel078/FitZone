import { Router } from "express";
import { getPublicWebsite } from "../../controllers/publicWebsite.controller.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";

const router = Router();

router.use(noStoreMiddleware);
router.get("/", getPublicWebsite);

export default router;
