import { Router } from "express";
import { getInvoice } from "../../controllers/invoice.controller.js";
import { createProtectedRoute } from "../../middleware/auth.middleware.js";
import noStoreMiddleware from "../../middleware/noStore.middleware.js";
import { validateInvoiceNumber } from "../../validators/invoice.validator.js";

const router = Router();
const invoiceAccess = createProtectedRoute("user", "owner");

router.use(noStoreMiddleware);
router.get(
  "/:invoiceNumber",
  ...invoiceAccess,
  validateInvoiceNumber,
  getInvoice
);

export default router;
