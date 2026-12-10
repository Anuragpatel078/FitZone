const express = require('express');
const {
  listMemberships,
  getMembershipDetails,
  cancelMembership,
  triggerExpiryCheck,
} = require('../controllers/adminMembership.controller');
const {
  membershipIdValidator,
  adminListMembershipsValidator,
  cancelMembershipValidator,
} = require('../validators/membership.validator');
const { protect } = require('../middleware/auth');
const { adminOnly } = require('../middleware/admin');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect, adminOnly);

router.get('/', adminListMembershipsValidator, validate, listMemberships);
router.post('/expire-check', triggerExpiryCheck);
router.get('/:id', membershipIdValidator, validate, getMembershipDetails);
router.patch('/:id/cancel', cancelMembershipValidator, validate, cancelMembership);

module.exports = router;
