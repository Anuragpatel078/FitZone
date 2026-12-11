import env from "../config/env.js";
import ApiError from "../utils/ApiError.js";

const RAZORPAY_ORDER_URL = "https://api.razorpay.com/v1/orders";
const RAZORPAY_PAYMENT_URL = "https://api.razorpay.com/v1/payments";
const PROVIDER_TIMEOUT_MS = 10_000;

export const createRazorpayOrderProvider = ({
  keyId = env.RAZORPAY_KEY_ID,
  keySecret = env.RAZORPAY_KEY_SECRET,
  fetchImpl = globalThis.fetch,
  timeoutMs = PROVIDER_TIMEOUT_MS,
} = {}) => {
  const isConfigured = () =>
    typeof keyId === "string"
    && keyId.length > 0
    && typeof keySecret === "string"
    && keySecret.length > 0;

  const fetchJson = async ({ url, options, providerError, invalidResponseError }) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      let response;

      try {
        response = await fetchImpl(url, {
          ...options,
          signal: controller.signal,
        });
      } catch {
        throw new ApiError(503, "Payment service is temporarily unavailable.");
      }

      if (!response.ok) {
        throw new ApiError(502, providerError);
      }

      try {
        return await response.json();
      } catch {
        if (controller.signal.aborted) {
          throw new ApiError(
            503,
            "Payment service is temporarily unavailable."
          );
        }

        throw new ApiError(502, invalidResponseError);
      }
    } finally {
      clearTimeout(timeout);
    }
  };

  const createOrder = async ({ amount, currency, receipt }) => {
    if (!isConfigured()) {
      throw new ApiError(
        503,
        "Checkout is temporarily unavailable because payment service is not configured."
      );
    }

    if (typeof fetchImpl !== "function") {
      throw new ApiError(503, "Payment service is temporarily unavailable.");
    }

    const order = await fetchJson({
      url: RAZORPAY_ORDER_URL,
      options: {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(
            `${keyId}:${keySecret}`
          ).toString("base64")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount, currency, receipt }),
      },
      providerError: "Payment provider could not create an order.",
      invalidResponseError: "Payment provider returned an invalid order.",
    });

    if (
      typeof order?.id !== "string"
      || !order.id.trim()
      || order.amount !== amount
      || order.currency !== currency
    ) {
      throw new ApiError(502, "Payment provider returned an invalid order.");
    }

    return {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
    };
  };

  const fetchPayment = async ({ paymentId }) => {
    if (!isConfigured()) {
      throw new ApiError(
        503,
        "Payment verification is temporarily unavailable."
      );
    }

    if (typeof fetchImpl !== "function") {
      throw new ApiError(503, "Payment service is temporarily unavailable.");
    }

    const payment = await fetchJson({
      url: `${RAZORPAY_PAYMENT_URL}/${encodeURIComponent(paymentId)}`,
      options: {
          method: "GET",
          headers: {
            Authorization: `Basic ${Buffer.from(
              `${keyId}:${keySecret}`
            ).toString("base64")}`,
            Accept: "application/json",
          },
      },
      providerError: "Payment provider could not verify the payment.",
      invalidResponseError:
        "Payment provider returned an invalid payment response.",
    });

    if (
      payment?.id !== paymentId
      || typeof payment.order_id !== "string"
      || !payment.order_id
      || !Number.isSafeInteger(payment.amount)
      || payment.amount <= 0
      || typeof payment.currency !== "string"
      || !/^[A-Z]{3}$/.test(payment.currency)
      || typeof payment.status !== "string"
      || typeof payment.captured !== "boolean"
    ) {
      throw new ApiError(
        502,
        "Payment provider returned an invalid payment response."
      );
    }

    return {
      id: payment.id,
      orderId: payment.order_id,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      captured: payment.captured,
    };
  };

  return {
    createOrder,
    fetchPayment,
    getPublicKeyId: () => (isConfigured() ? keyId : null),
    isConfigured,
  };
};

const razorpayOrderProvider = createRazorpayOrderProvider();

export default razorpayOrderProvider;
