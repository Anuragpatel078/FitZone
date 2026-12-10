const express = require('express');
const { handleWebhook } = require('../controllers/payment.controller');

const router = express.Router();

router.post('/', handleWebhook);

module.exports = router;
