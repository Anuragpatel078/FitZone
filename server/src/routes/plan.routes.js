const express = require('express');
const {
  getActivePlans,
  getActivePlanById,
  createPlan,
  updatePlan,
  updatePlanStatus,
} = require('../controllers/plan.controller');
const {
  planIdValidator,
  createPlanValidator,
  updatePlanValidator,
  updatePlanStatusValidator,
} = require('../validators/plan.validator');
const { protect } = require('../middleware/auth');
const { adminOnly } = require('../middleware/admin');
const validate = require('../middleware/validate');

const router = express.Router();

// Public routes
router.get('/', getActivePlans);
router.get('/:id', planIdValidator, validate, getActivePlanById);

// Admin-only plan mutations
router.post('/', protect, adminOnly, createPlanValidator, validate, createPlan);
router.patch('/:id', protect, adminOnly, updatePlanValidator, validate, updatePlan);
router.patch('/:id/status', protect, adminOnly, updatePlanStatusValidator, validate, updatePlanStatus);

module.exports = router;
