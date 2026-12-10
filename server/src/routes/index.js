const express = require('express');
const { healthCheck } = require('../controllers/health.controller');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const planRoutes = require('./plan.routes');
const membershipRoutes = require('./membership.routes');
const adminPlanRoutes = require('./adminPlan.routes');
const adminMembershipRoutes = require('./adminMembership.routes');
const paymentRoutes = require('./payment.routes');
const adminPaymentRoutes = require('./adminPayment.routes');

const router = express.Router();

router.get('/health', healthCheck);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/plans', planRoutes);
router.use('/memberships', membershipRoutes);
router.use('/admin/plans', adminPlanRoutes);
router.use('/admin/memberships', adminMembershipRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin/payments', adminPaymentRoutes);

module.exports = router;
