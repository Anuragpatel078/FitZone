const express = require('express');
const {
  createOrder,
  verifyPayment,
  getMyPayments,
  getPaymentById,
} = require('../controllers/payment.controller');
const {
  createOrderValidator,
  verifyPaymentValidator,
  paymentIdValidator,
  myPaymentsValidator,
} = require('../validators/payment.validator');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post('/create-order', createOrderValidator, validate, createOrder);
router.post('/verify', verifyPaymentValidator, validate, verifyPayment);
router.get('/my', myPaymentsValidator, validate, getMyPayments);
router.get('/:id', paymentIdValidator, validate, getPaymentById);

module.exports = router;
