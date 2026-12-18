import crypto from "crypto";
import RazorpayWebhookEvent from "../models/RazorpayWebhookEvent.js";
import ApiError from "../utils/ApiError.js";
import env from "../config/env.js";
import paymentVerificationService from "./paymentVerification.service.js";

const webhookSignaturePattern = /^[a-f\d]{64}$/i;
const webhookEventIdPattern = /^[A-Za-z0-9_-]{1,128}$/;
const orderIdPattern = /^order_[A-Za-z0-9]{1,64}$/;
const paymentIdPattern = /^pay_[A-Za-z0-9]{1,64}$/;
const processedEventProjection =
  "_id eventId event orderId paymentId outcome";

const isValidSignature = ({ rawBody, signature, webhookSecret }) => {
  if (
    !Buffer.isBuffer(rawBody)
    || typeof signature !== "string"
    || !webhookSignaturePattern.test(signature)
  ) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest();
  const receivedSignature = Buffer.from(signature, "hex");

  return (
    expectedSignature.length === receivedSignature.length
    && crypto.timingSafeEqual(expectedSignature, receivedSignature)
  );
};

const parsePaymentEvent = (event, payload) => {
  const entity = payload?.payment?.entity;

  if (
    !entity
    || typeof entity !== "object"
    || Array.isArray(entity)
    || typeof entity.id !== "string"
    || !paymentIdPattern.test(entity.id)
    || typeof entity.order_id !== "string"
    || !orderIdPattern.test(entity.order_id)
    || !Number.isSafeInteger(entity.amount)
    || entity.amount <= 0
    || typeof entity.currency !== "string"
    || !/^[A-Z]{3}$/.test(entity.currency)
    || typeof entity.status !== "string"
    || typeof entity.captured !== "boolean"
  ) {
    throw new ApiError(400, "Invalid payment webhook event.");
  }

  if (
    event === "payment.captured"
    && (entity.status !== "captured" || entity.captured !== true)
  ) {
    throw new ApiError(400, "Invalid captured payment webhook event.");
  }

  if (
    event === "payment.failed"
    && (entity.status !== "failed" || entity.captured !== false)
  ) {
    throw new ApiError(400, "Invalid failed payment webhook event.");
  }

  return {
    paymentId: entity.id,
    orderId: entity.order_id,
    amount: entity.amount,
    currency: entity.currency,
  };
};

export const createRazorpayWebhookService = ({
  WebhookEventModel = RazorpayWebhookEvent,
  paymentReconciliation = paymentVerificationService,
  webhookSecret = env.RAZORPAY_WEBHOOK_SECRET,
} = {}) => {
  const findProcessedEvent = async (eventId) => {
    try {
      return await WebhookEventModel.findOne({ eventId })
        .select(processedEventProjection)
        .lean();
    } catch {
      throw new ApiError(
        503,
        "Webhook event status is temporarily unavailable. Retry the event."
      );
    }
  };

  const saveProcessedEvent = async (eventRecord) => {
    try {
      await WebhookEventModel.create(eventRecord);
      return { replayed: false, outcome: eventRecord.outcome };
    } catch (error) {
      if (error?.code === 11000) {
        const existingEvent = await findProcessedEvent(eventRecord.eventId);

        if (existingEvent) {
          return {
            replayed: true,
            outcome: existingEvent.outcome,
          };
        }
      }

      throw new ApiError(
        503,
        "Webhook event could not be recorded. Retry the event."
      );
    }
  };

  const processWebhook = async ({ rawBody, signature, eventId }) => {
    if (typeof webhookSecret !== "string" || !webhookSecret) {
      throw new ApiError(503, "Webhook processing is temporarily unavailable.");
    }

    if (
      !Buffer.isBuffer(rawBody)
      || typeof eventId !== "string"
      || !webhookEventIdPattern.test(eventId)
      || !isValidSignature({ rawBody, signature, webhookSecret })
    ) {
      throw new ApiError(400, "Invalid Razorpay webhook signature or headers.");
    }

    let body;

    try {
      body = JSON.parse(rawBody.toString("utf8"));
    } catch {
      throw new ApiError(400, "Invalid Razorpay webhook payload.");
    }

    if (
      !body
      || typeof body !== "object"
      || Array.isArray(body)
      || typeof body.event !== "string"
      || !/^[a-z][a-z0-9._-]{0,99}$/.test(body.event)
    ) {
      throw new ApiError(400, "Invalid Razorpay webhook payload.");
    }

    let eventPayment = null;
    if (
      body.event === "payment.captured"
      || body.event === "payment.failed"
    ) {
      eventPayment = parsePaymentEvent(body.event, body.payload);
    }

    const alreadyProcessed = await findProcessedEvent(eventId);

    if (alreadyProcessed) {
      if (
        eventPayment
        && [
          "payment_completed",
          "payment_already_completed",
        ].includes(alreadyProcessed.outcome)
      ) {
        await paymentReconciliation.reconcileWebhookPayment({
          event: body.event,
          eventPayment,
        });
      }

      return {
        replayed: true,
        outcome: alreadyProcessed.outcome,
      };
    }

    let outcome = "ignored";

    if (eventPayment) {
      const reconciliation = await paymentReconciliation
        .reconcileWebhookPayment({
          event: body.event,
          eventPayment,
        });

      if (reconciliation.outcome === "unknown_order") {
        throw new ApiError(
          503,
          "Checkout order is not available yet. Retry this webhook."
        );
      }

      outcome = reconciliation.outcome;
    }

    return saveProcessedEvent({
      eventId,
      event: body.event,
      orderId: eventPayment?.orderId,
      paymentId: eventPayment?.paymentId,
      outcome,
    });
  };

  return { processWebhook };
};

const razorpayWebhookService = createRazorpayWebhookService();

export default razorpayWebhookService;
