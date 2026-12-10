const express = require('express');
const { listPayments } = require('../controllers/adminPayment.controller');
const { adminListPaymentsValidator } = require('../validators/payment.validator');
const { protect } = require('../middleware/auth');
const { adminOnly } = require('../middleware/admin');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect, adminOnly);
router.get('/', adminListPaymentsValidator, validate, listPayments);

module.exports = router;
