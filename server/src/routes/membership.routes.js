const express = require('express');
const {
  getMyMemberships,
  getMembershipById,
  preparePurchase,
} = require('../controllers/membership.controller');
const {
  membershipIdValidator,
  preparePurchaseValidator,
} = require('../validators/membership.validator');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/my-memberships', getMyMemberships);
router.get('/my', getMyMemberships);
router.post('/prepare-purchase', preparePurchaseValidator, validate, preparePurchase);
router.get('/:id', membershipIdValidator, validate, getMembershipById);

module.exports = router;
