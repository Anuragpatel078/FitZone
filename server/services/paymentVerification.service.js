import { isPayablePrice } from "../utils/price.js";
import { overlappingMembership, CAPTURE_REVIEW_MESSAGE } from "../utils/membershipStatus.js";
import crypto from "crypto";
import mongoose from "mongoose";
import Membership from "../models/Membership.js";
import Payment from "../models/Payment.js";
import ApiError from "../utils/ApiError.js";
import env from "../config/env.js";
import invoiceService from "./invoice.service.js";
import razorpayOrderProvider from "./razorpayOrder.service.js";
import notificationService from "./notification.service.js";
import Gym from "../models/Gym.js";

const PAYMENT_VERIFICATION_PROJECTION =
  "_id user membership amount currency status razorpayOrderId razorpayPaymentId reconciliationRequired";
const TRANSACTION_UNAVAILABLE_MESSAGE =
  "Payment verification is temporarily unavailable because safe database transactions are not supported.";

const paymentAmountInPaise = (amount) => {
  const amountInPaise = Math.round(amount * 100);

  if (!isPayablePrice(amount)) {
    throw new ApiError(409, "The stored payment amount cannot be verified.");
  }

  return amountInPaise;
};

const isValidSignature = ({ orderId, paymentId, signature, keySecret }) => {
  if (
    typeof orderId !== "string"
    || typeof paymentId !== "string"
    || typeof signature !== "string"
    || !/^[a-f\d]{64}$/i.test(signature)
  ) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const providedSignature = Buffer.from(signature, "hex");

  return (
    expectedSignature.length === providedSignature.length
    && crypto.timingSafeEqual(expectedSignature, providedSignature)
  );
};

const isTransactionUnavailable = (error) =>
  error?.code === 20
  || error?.codeName === "IllegalOperation"
  || /transaction numbers are only allowed|transactions? (?:are )?not supported|replica set.*transaction/i
    .test(error?.message ?? "");

export const createPaymentVerificationService = ({
  PaymentModel = Payment,
  MembershipModel = Membership,
  mongooseInstance = mongoose,
  paymentProvider = razorpayOrderProvider,
  invoiceService: InvoiceService = invoiceService,
  GymModel = Gym,
  now = Date.now,
  keySecret = env.RAZORPAY_KEY_SECRET,
} = {}) => {
  const findOwnedOrder = (userId, orderId, session) => {
    let query = PaymentModel.findOne({
      user: userId,
      razorpayOrderId: orderId,
    }).select(PAYMENT_VERIFICATION_PROJECTION);

    if (session) {
      query = query.session(session);
    }

    return query.lean();
  };

  const findPaymentByOrderId = (orderId) =>
    PaymentModel.findOne({ razorpayOrderId: orderId })
      .select(PAYMENT_VERIFICATION_PROJECTION)
      .lean();

  const findPaymentByPaymentId = (paymentId, session) => {
    let query = PaymentModel.findOne({
      razorpayPaymentId: paymentId,
    }).select(PAYMENT_VERIFICATION_PROJECTION);

    if (session) {
      query = query.session(session);
    }

    return query.lean();
  };

  const findMembership = ({
    membershipId,
    userId,
    status,
    session,
  }) => {
    let query = MembershipModel.findOne({
      _id: membershipId,
      user: userId,
      status,
    }).select("_id user gym status membershipPlan startDate endDate");

    if (session) {
      query = query.session(session);
    }

    return query.lean();
  };

  const serializeAppliedPayment = async (payment, userId, session) => {
    if (payment.status !== "completed" || !payment.razorpayPaymentId) {
      throw new ApiError(409, "This checkout order cannot be reused.");
    }

    const membership = await findMembership({
      membershipId: payment.membership,
      userId,
      status: "active",
      session,
    });

    if (!membership) {
      throw new ApiError(
        409,
        "The verified payment is not associated with an active membership."
      );
    }

    const invoice = await InvoiceService.ensureInvoiceForPayment({
      paymentId: payment._id,
      session,
    });

    if (!session) {
      await createPaymentNotifications(payment, membership);
    }

    return {
      membershipId: String(membership._id),
      paymentId: payment.razorpayPaymentId,
      invoiceNumber: invoice.invoiceNumber,
      replayed: true,
    };
  };

  const createPaymentNotifications = async (payment, membership) => {
    await notificationService.createPostCommit({
      user: payment.user,
      gym: membership?.gym,
      sourceKey: `payment-completed:${payment._id}`,
      title: "Payment confirmed",
      message: "Your payment was verified and your membership is active.",
      type: "payment",
    });

    if (membership?.gym) {
      try {
        const gym = await GymModel.findById(membership.gym)
          .select("_id owner")
          .lean();
        if (gym?.owner) {
          await notificationService.createPostCommit({
            user: gym.owner,
            gym: gym._id,
            sourceKey: `owner-payment-completed:${payment._id}`,
            title: "Payment received",
            message: "A member payment was completed and verified.",
            type: "payment",
          });
        }
      } catch {
        console.error("Owner notification lookup failed.");
      }
    }
  };

  const assertProviderPayment = (providerPayment, payment, orderId, paymentId) => {
    const expectedAmount = paymentAmountInPaise(payment.amount);

    if (
      providerPayment.id !== paymentId
      || providerPayment.orderId !== orderId
      || providerPayment.amount !== expectedAmount
      || providerPayment.currency !== payment.currency
    ) {
      throw new ApiError(
        409,
        "Payment details do not match the pending checkout order."
      );
    }

    if (
      providerPayment.status !== "captured"
      || providerPayment.captured !== true
    ) {
      throw new ApiError(
        409,
        "The payment has not been captured by the payment provider."
      );
    }
  };

  const findCommittedVerification = async (userId, orderId, paymentId) => {
    const payment = await findOwnedOrder(userId, orderId);

    if (
      !payment
      || payment.status !== "completed"
      || payment.razorpayPaymentId !== paymentId
    ) {
      return null;
    }

    return serializeAppliedPayment(payment, userId);
  };

  const applyVerifiedPayment = async ({
    payment,
    userId,
    orderId,
    paymentId,
    providerPayment,
  }) => {
    let session;

    try {
      session = await mongooseInstance.startSession();

      if (typeof session.withTransaction !== "function") {
        throw new ApiError(503, TRANSACTION_UNAVAILABLE_MESSAGE);
      }

      let result;

      // Keep both updates atomic; unsupported deployments fail closed and rely on a safe retry.
      await session.withTransaction(async () => {
        const currentPayment = await findOwnedOrder(
          userId,
          orderId,
          session
        );

        if (!currentPayment) {
          throw new ApiError(404, "Pending checkout order not found.");
        }

        if (currentPayment.status === "completed") {
          if (currentPayment.razorpayPaymentId !== paymentId) {
            throw new ApiError(
              409,
              "This checkout order has already been completed."
            );
          }

          result = await serializeAppliedPayment(
            currentPayment,
            userId,
            session
          );
          return;
        }

        if (currentPayment.status !== "pending") {
          throw new ApiError(
            409,
            "This checkout order is no longer pending."
          );
        }

        if (
          String(currentPayment._id) !== String(payment._id)
          || currentPayment.razorpayPaymentId
            && currentPayment.razorpayPaymentId !== paymentId
        ) {
          throw new ApiError(
            409,
            "This checkout order cannot be verified with that payment."
          );
        }

        assertProviderPayment(
          providerPayment,
          currentPayment,
          orderId,
          paymentId
        );

        const membership = await findMembership({
          membershipId: currentPayment.membership,
          userId,
          status: "pending",
          session,
        });

        if (!membership) {
          throw new ApiError(
            409,
            "The pending membership for this payment was not found."
          );
        }

        const paymentAlreadyUsed = await findPaymentByPaymentId(
          paymentId,
          session
        );

        if (
          paymentAlreadyUsed
          && String(paymentAlreadyUsed._id) !== String(currentPayment._id)
        ) {
          throw new ApiError(
            409,
            "This provider payment has already been applied."
          );
        }

        if (currentPayment.reconciliationRequired) {
          throw new ApiError(409, CAPTURE_REVIEW_MESSAGE);
        }

        // Preserve only the purchased duration. Pending dates are never paid validity.
        const duration = new Date(membership.endDate) - new Date(membership.startDate);
        const startDate = new Date(now());
        const endDate = new Date(startDate.getTime() + duration);
        const invalidTerm = !Number.isSafeInteger(duration / 86400000)
          || !(endDate > startDate);
        const conflict = invalidTerm || await MembershipModel.findOne(
          overlappingMembership(membership, startDate, endDate)
        ).select("_id").session(session).lean();

        const updatedPayment = await PaymentModel.findOneAndUpdate(
          {
            _id: currentPayment._id,
            user: userId,
            razorpayOrderId: orderId,
            status: "pending",
            $or: [
              { razorpayPaymentId: { $exists: false } },
              { razorpayPaymentId: paymentId },
            ],
          },
          {
            $set: {
              razorpayPaymentId: paymentId,
              ...(conflict
                ? { reconciliationRequired: true }
                : { status: "completed" }),
            },
          },
          {
            returnDocument: "after",
            runValidators: true,
            session,
          }
        )
          .select(PAYMENT_VERIFICATION_PROJECTION)
          .lean();

        if (!updatedPayment) {
          throw new ApiError(
            409,
            "This checkout order has already been processed."
          );
        }

        if (conflict) {
          // Commit the capture reference without granting overlapping access.
          result = { reconciliationRequired: true };
          return;
        }

        const activation = await MembershipModel.updateOne(
          {
            _id: currentPayment.membership,
            user: userId,
            status: "pending",
          },
          { $set: { status: "active", startDate, endDate } },
          { runValidators: true, session }
        );
        const modifiedCount = activation.modifiedCount ?? activation.nModified;

        if (modifiedCount !== 1) {
          throw new ApiError(
            409,
            "The pending membership could not be activated."
          );
        }

        const invoice = await InvoiceService.ensureInvoiceForPayment({
          paymentId: currentPayment._id,
          session,
        });

        result = {
          membershipId: String(currentPayment.membership),
          paymentId,
          invoiceNumber: invoice.invoiceNumber,
          replayed: false,
        };
      });

      if (result?.reconciliationRequired) {
        throw new ApiError(409, CAPTURE_REVIEW_MESSAGE);
      }

      const activeMembership = await findMembership({
        membershipId: payment.membership,
        userId,
        status: "active",
      });
      await createPaymentNotifications(payment, activeMembership);

      if (!result) {
        throw new ApiError(
          503,
          "Payment verification outcome could not be confirmed."
        );
      }

      return result;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      if (error?.code === 11000) {
        throw new ApiError(
          409,
          "This provider payment has already been applied."
        );
      }

      try {
        const committedResult = await findCommittedVerification(
          userId,
          orderId,
          paymentId
        );

        if (committedResult) {
          return committedResult;
        }
      } catch {
        throw new ApiError(
          503,
          "Payment verification outcome could not be confirmed. Retry safely."
        );
      }

      if (isTransactionUnavailable(error)) {
        throw new ApiError(503, TRANSACTION_UNAVAILABLE_MESSAGE);
      }

      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  };

  const finalizeCapturedPayment = async ({
    orderId,
    paymentId,
    providerPayment,
  }) => {
    const payment = await findPaymentByOrderId(orderId);

    if (!payment) {
      throw new ApiError(404, "Pending checkout order not found.");
    }

    if (payment.status === "completed") {
      if (payment.razorpayPaymentId !== paymentId) {
        throw new ApiError(
          409,
          "This checkout order has already been completed."
        );
      }

      return serializeAppliedPayment(payment, payment.user);
    }

    if (payment.status !== "pending") {
      throw new ApiError(409, "This checkout order is no longer pending.");
    }

    if (
      payment.razorpayPaymentId
      && payment.razorpayPaymentId !== paymentId
    ) {
      throw new ApiError(
        409,
        "This checkout order cannot be verified with that payment."
      );
    }

    const paymentAlreadyUsed = await findPaymentByPaymentId(paymentId);

    if (
      paymentAlreadyUsed
      && String(paymentAlreadyUsed._id) !== String(payment._id)
    ) {
      throw new ApiError(
        409,
        "This provider payment has already been applied."
      );
    }

    assertProviderPayment(providerPayment, payment, orderId, paymentId);

    return applyVerifiedPayment({
      payment,
      userId: payment.user,
      orderId,
      paymentId,
      providerPayment,
    });
  };

  const reconcileWebhookPayment = async ({ event, eventPayment }) => {
    if (!["payment.captured", "payment.failed"].includes(event)) {
      throw new ApiError(400, "Unsupported payment webhook event.");
    }

    const payment = await findPaymentByOrderId(eventPayment.orderId);

    if (!payment) {
      return { outcome: "unknown_order" };
    }

    const expectedAmount = paymentAmountInPaise(payment.amount);

    if (
      eventPayment.amount !== expectedAmount
      || eventPayment.currency !== payment.currency
    ) {
      throw new ApiError(
        409,
        "Webhook payment details do not match the checkout order."
      );
    }

    if (payment.status === "completed") {
      if (payment.razorpayPaymentId !== eventPayment.paymentId) {
        throw new ApiError(
          409,
          "This checkout order was completed with a different payment."
        );
      }

      await InvoiceService.ensureInvoiceForPayment({
        paymentId: payment._id,
      });

      return { outcome: "payment_already_completed" };
    }

    if (payment.status !== "pending") {
      throw new ApiError(409, "This checkout order is no longer pending.");
    }

    const providerPayment = await paymentProvider.fetchPayment({
      paymentId: eventPayment.paymentId,
    });

    if (
      providerPayment.id !== eventPayment.paymentId
      || providerPayment.orderId !== eventPayment.orderId
      || providerPayment.amount !== eventPayment.amount
      || providerPayment.currency !== eventPayment.currency
    ) {
      throw new ApiError(
        503,
        "Payment provider status could not be reconciled. Retry this event."
      );
    }

    if (
      providerPayment.status === "captured"
      && providerPayment.captured === true
    ) {
      await finalizeCapturedPayment({
        orderId: eventPayment.orderId,
        paymentId: eventPayment.paymentId,
        providerPayment,
      });

      return { outcome: "payment_completed" };
    }

    if (
      event === "payment.failed"
      && providerPayment.status === "failed"
      && providerPayment.captured === false
    ) {
      return { outcome: "payment_failed" };
    }

    throw new ApiError(
      503,
      "Payment provider status could not be reconciled. Retry this event."
    );
  };

  const verifyPayment = async ({
    userId,
    orderId,
    paymentId,
    signature,
  }) => {
    if (!userId) {
      throw new ApiError(401, "Authentication required.");
    }

    if (typeof keySecret !== "string" || !keySecret) {
      throw new ApiError(
        503,
        "Payment verification is temporarily unavailable."
      );
    }

    if (!isValidSignature({ orderId, paymentId, signature, keySecret })) {
      throw new ApiError(400, "Invalid payment signature.");
    }

    const payment = await findOwnedOrder(userId, orderId);

    if (!payment) {
      throw new ApiError(404, "Pending checkout order not found.");
    }

    if (payment.status === "completed") {
      if (payment.razorpayPaymentId !== paymentId) {
        throw new ApiError(
          409,
          "This checkout order has already been completed."
        );
      }

      return serializeAppliedPayment(payment, userId);
    }

    if (payment.status !== "pending") {
      throw new ApiError(409, "This checkout order is no longer pending.");
    }

    if (payment.razorpayPaymentId && payment.razorpayPaymentId !== paymentId) {
      throw new ApiError(
        409,
        "This checkout order cannot be verified with that payment."
      );
    }

    const paymentAlreadyUsed = await findPaymentByPaymentId(paymentId);

    if (
      paymentAlreadyUsed
      && String(paymentAlreadyUsed._id) !== String(payment._id)
    ) {
      throw new ApiError(
        409,
        "This provider payment has already been applied."
      );
    }

    const providerPayment = await paymentProvider.fetchPayment({ paymentId });

    assertProviderPayment(providerPayment, payment, orderId, paymentId);

    return finalizeCapturedPayment({
      orderId,
      paymentId,
      providerPayment,
    });
  };

  return {
    verifyPayment,
    reconcileWebhookPayment,
  };
};

const paymentVerificationService = createPaymentVerificationService();

export default paymentVerificationService;
