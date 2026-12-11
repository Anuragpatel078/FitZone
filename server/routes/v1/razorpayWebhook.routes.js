import { Router } from "express";
import { receiveRazorpayWebhook } from
  "../../controllers/razorpayWebhook.controller.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";

const router = Router();

router.use(noStoreMiddleware);
router.post("/", receiveRazorpayWebhook);

export default router;
