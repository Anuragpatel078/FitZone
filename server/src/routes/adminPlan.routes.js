const express = require('express');
const {
  getAllPlansAdmin,
  getPlanByIdAdmin,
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

router.use(protect, adminOnly);

router.get('/', getAllPlansAdmin);
router.get('/:id', planIdValidator, validate, getPlanByIdAdmin);
router.post('/', createPlanValidator, validate, createPlan);
router.patch('/:id', updatePlanValidator, validate, updatePlan);
router.patch('/:id/status', updatePlanStatusValidator, validate, updatePlanStatus);

module.exports = router;
