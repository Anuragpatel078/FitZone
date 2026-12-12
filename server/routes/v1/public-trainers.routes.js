import { Router } from "express";
import { listPublicTrainers } from "../../controllers/publicTrainers.controller.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";

const router = Router();

router.use(noStoreMiddleware);
router.get("/", listPublicTrainers);

export default router;
