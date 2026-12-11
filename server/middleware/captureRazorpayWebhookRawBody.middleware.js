const RAZORPAY_WEBHOOK_PATH = "/api/v1/webhooks/razorpay";

const captureRazorpayWebhookRawBody = (req, _res, buffer) => {
  if (req.path.replace(/\/+$/, "") === RAZORPAY_WEBHOOK_PATH) {
    req.rawBody = Buffer.from(buffer);
  }
};

export default captureRazorpayWebhookRawBody;
