const Razorpay = require('razorpay');

let cachedClient = null;
let cachedKeyId = null;
let cachedKeySecret = null;
let overrideClient = null;

function createConfigError(message) {
  const err = new Error(message);
  err.statusCode = 503;
  return err;
}

function validateRazorpayConfig({ requireWebhook = false } = {}) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!overrideClient && (!keyId || !keySecret)) {
    throw createConfigError(
      'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured'
    );
  }

  if (requireWebhook && !webhookSecret) {
    throw createConfigError('RAZORPAY_WEBHOOK_SECRET is not configured');
  }
}

function getRazorpayClient() {
  if (overrideClient) return overrideClient;

  validateRazorpayConfig();
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!cachedClient || cachedKeyId !== keyId || cachedKeySecret !== keySecret) {
    cachedClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    cachedKeyId = keyId;
    cachedKeySecret = keySecret;
  }

  return cachedClient;
}

function getPublicRazorpayKeyId() {
  return process.env.RAZORPAY_KEY_ID || null;
}

function setRazorpayClientForTest(mockClient) {
  overrideClient = mockClient || null;
}

module.exports = {
  validateRazorpayConfig,
  getRazorpayClient,
  getPublicRazorpayKeyId,
  setRazorpayClientForTest,
};
