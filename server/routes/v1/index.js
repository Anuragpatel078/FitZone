import { Router } from "express";
import authRoutes from "./auth.routes.js";
import userRoutes from "./user.routes.js";
import membershipRoutes from "./membership.routes.js";
import membershipPlansRoutes from "./membership-plans.routes.js";
import publicMembershipPlansRoutes from "./public-membership-plans.routes.js";
import checkoutRoutes from "./checkout.routes.js";
import razorpayWebhookRoutes from "./razorpayWebhook.routes.js";
import healthRoutes from "./health.routes.js";
import membersRoutes from "./members.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/memberships", membershipRoutes);
router.use("/membership-plans", membershipPlansRoutes);
router.use("/public/membership-plans", publicMembershipPlansRoutes);
router.use("/checkout", checkoutRoutes);
router.use("/webhooks/razorpay", razorpayWebhookRoutes);
router.use("/members", membersRoutes);
router.use("/health", healthRoutes);

export default router;
