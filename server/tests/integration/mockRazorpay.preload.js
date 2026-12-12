import { createHash } from "node:crypto";

const RAZORPAY_ORDER_URL = "https://api.razorpay.com/v1/orders";
const RAZORPAY_PAYMENT_PREFIX = "https://api.razorpay.com/v1/payments/";
let lastOrder;

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

globalThis.fetch = async (input, options = {}) => {
  const url = typeof input === "string" ? input : input.url;

  if (url === RAZORPAY_ORDER_URL && options.method === "POST") {
    let orderRequest;
    try {
      orderRequest = JSON.parse(options.body);
    } catch {
      return jsonResponse({ error: "invalid mock order request" }, 400);
    }

    const id = `order_${createHash("sha256")
      .update(String(orderRequest.receipt))
      .digest("hex")
      .slice(0, 24)}`;
    lastOrder = {
      id,
      amount: orderRequest.amount,
      currency: orderRequest.currency,
    };
    return jsonResponse(lastOrder);
  }

  if (
    url.startsWith(RAZORPAY_PAYMENT_PREFIX)
    && options.method === "GET"
    && lastOrder
  ) {
    const paymentId = decodeURIComponent(
      url.slice(RAZORPAY_PAYMENT_PREFIX.length)
    );
    const failed = paymentId.startsWith("pay_failed");
    return jsonResponse({
      id: paymentId,
      order_id: lastOrder.id,
      amount: lastOrder.amount,
      currency: lastOrder.currency,
      status: failed ? "failed" : "captured",
      captured: !failed,
    });
  }

  throw new Error("Unmocked network access is blocked in this test process.");
};
