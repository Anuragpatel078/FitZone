const crypto = require('crypto');
const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Membership = require('../models/Membership');
const User = require('../models/User');
const WebhookEvent = require('../models/WebhookEvent');
const membershipService = require('./membership.service');
const {
  validateRazorpayConfig,
  getRazorpayClient,
  getPublicRazorpayKeyId,
} = require('../config/razorpay');

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function timingSafeHexEqual(expectedHex, providedHex) {
  if (typeof expectedHex !== 'string' || typeof providedHex !== 'string') {
    return false;
  }
  const a = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  const b = Buffer.from(providedHex.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

async function runWithTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let output;
    await session.withTransaction(async () => {
      output = await work(session);
    });
    return output;
  } catch (err) {
    if (
      err?.code === 20 ||
      /Transaction numbers are only allowed on a replica set/i.test(err?.message || '')
    ) {
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

async function createOrder({ userId, planId, idempotencyKey = null }) {
  validateRazorpayConfig();
  const razorpay = getRazorpayClient();

  const { reused, membership, payment } = await membershipService.preparePurchase({
    userId,
    planId,
    idempotencyKey,
  });

  if (payment.status === 'success') {
    throw createHttpError('This purchase has already been completed', 409);
  }

  // Prevent duplicate Razorpay orders if an order ID already exists on this pending payment
  if (payment.razorpayOrderId && ['created', 'pending'].includes(payment.status)) {
    return {
      reused: true,
      paymentId: payment._id,
      membershipId: membership._id,
      razorpayOrderId: payment.razorpayOrderId,
      amount: payment.amount,
      amountInSubunits: Math.round(payment.amount * 100),
      currency: payment.currency,
      keyId: getPublicRazorpayKeyId(),
    };
  }

  const amountInSubunits = Math.round(payment.amount * 100);
  if (amountInSubunits < 100) {
    throw createHttpError('Plan price must be at least 1.00 in currency units for Razorpay checkout', 400);
  }

  let order;
  try {
    order = await razorpay.orders.create({
      amount: amountInSubunits,
      currency: payment.currency,
      receipt: `fz_${payment._id}`,
      payment_capture: 1,
      notes: {
        paymentId: String(payment._id),
        membershipId: String(membership._id),
        userId: String(userId),
        planId: String(planId),
      },
    });
  } catch (err) {
    // Clean up freshly created pending records if gateway order creation fails
    if (!reused) {
      try {
        await Payment.deleteOne({
          _id: payment._id,
          razorpayOrderId: { $exists: false },
        });
        await Membership.deleteOne({ _id: membership._id, status: 'pending' });
      } catch (cleanupError) {
        console.error(
          `[PAYMENT] Failed to clean up pending records after Razorpay order failure: paymentId=${payment._id}`,
          cleanupError.message
        );
        err.cleanupError = cleanupError.message;
      }
    }
    const gatewayErr = new Error(
      err?.error?.description || err?.message || 'Failed to create Razorpay order'
    );
    if (err.cleanupError) {
      gatewayErr.message += ' Pending record cleanup also failed';
    }
    gatewayErr.statusCode = 502;
    throw gatewayErr;
  }

  const savedPayment = await runWithTransaction(async (session) => {
    const opts = session ? { session } : {};
    const doc = await Payment.findById(payment._id, null, opts);
    if (!doc) {
      throw createHttpError('Payment record disappeared during order creation', 500);
    }
    if (doc.razorpayOrderId) {
      return doc;
    }
    doc.razorpayOrderId = order.id;
    doc.status = 'created';
    await doc.save(opts);
    return doc;
  });

  return {
    reused: false,
    paymentId: savedPayment._id,
    membershipId: membership._id,
    razorpayOrderId: savedPayment.razorpayOrderId,
    amount: savedPayment.amount,
    amountInSubunits,
    currency: savedPayment.currency,
    keyId: getPublicRazorpayKeyId(),
  };
}

async function verifyPayment({
  userId,
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
}) {
  validateRazorpayConfig();
  const razorpay = getRazorpayClient();

  const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
  if (!payment) {
    throw createHttpError('Payment record not found for the specified order', 404);
  }

  if (payment.user.toString() !== userId.toString()) {
    throw createHttpError('Not authorized to verify this payment', 403);
  }

  if (payment.razorpayOrderId !== razorpay_order_id) {
    throw createHttpError('Order ID mismatch', 400);
  }

  if (payment.status === 'failed' || payment.status === 'refunded') {
    throw createHttpError(`Cannot verify a ${payment.status} payment`, 400);
  }

  // Verify HMAC-SHA256 signature with timingSafeEqual
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (!timingSafeHexEqual(expectedSignature, razorpay_signature)) {
    throw createHttpError('Invalid payment signature', 400);
  }

  // Idempotent return if already verified
  if (payment.status === 'success') {
    if (payment.razorpayPaymentId && payment.razorpayPaymentId !== razorpay_payment_id) {
      throw createHttpError('Order is already settled with a different payment ID', 409);
    }
    const existingMembership = await Membership.findById(payment.membership).populate(
      'plan',
      'name durationInMonths price'
    );
    return {
      alreadyVerified: true,
      payment,
      membership: existingMembership,
    };
  }

  // Verify amount, currency, order binding, and gateway status from Razorpay API
  let rpPayment;
  try {
    rpPayment = await razorpay.payments.fetch(razorpay_payment_id);
  } catch (err) {
    const gatewayErr = new Error(
      err?.error?.description || err?.message || 'Unable to verify payment with Razorpay'
    );
    gatewayErr.statusCode = 502;
    throw gatewayErr;
  }

  if (!rpPayment || rpPayment.order_id !== razorpay_order_id) {
    throw createHttpError('Razorpay payment does not match the specified order', 400);
  }

  const expectedSubunits = Math.round(payment.amount * 100);
  if (Number(rpPayment.amount) !== expectedSubunits) {
    throw createHttpError('Verified payment amount does not match plan amount', 400);
  }

  if (String(rpPayment.currency || '').toUpperCase() !== payment.currency) {
    throw createHttpError('Verified payment currency mismatch', 400);
  }

  if (rpPayment.status === 'failed') {
    payment.status = 'failed';
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.failureReason = rpPayment.error_description || 'Payment failed at gateway';
    await payment.save();
    throw createHttpError('Payment failed at gateway', 400);
  }

  if (rpPayment.status !== 'captured') {
    throw createHttpError(`Unexpected payment status: ${rpPayment.status}`, 400);
  }

  const activation = await membershipService.activateMembershipFromVerifiedPayment({
    paymentId: payment._id,
    razorpayPaymentId: razorpay_payment_id,
    paidAt: new Date(),
  });

  await activation.membership.populate('plan', 'name durationInMonths price');

  return {
    alreadyVerified: activation.alreadyActivated,
    payment: activation.payment,
    membership: activation.membership,
  };
}

async function processWebhook({ rawBody, signature, eventIdHeader = null }) {
  validateRazorpayConfig({ requireWebhook: true });

  if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
    throw createHttpError('Raw request body is required for webhook verification', 400);
  }

  if (!signature) {
    throw createHttpError('Missing x-razorpay-signature header', 400);
  }

  const expectedSig = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  if (!timingSafeHexEqual(expectedSig, signature)) {
    throw createHttpError('Invalid webhook signature', 400);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw createHttpError('Invalid JSON webhook payload', 400);
  }

  const eventName = payload?.event || 'unknown';
  const paymentEntity = payload?.payload?.payment?.entity || null;
  const orderEntity = payload?.payload?.order?.entity || null;
  const refundEntity = payload?.payload?.refund?.entity || null;

  const rpOrderId = paymentEntity?.order_id || orderEntity?.id || null;
  const rpPaymentId = paymentEntity?.id || refundEntity?.payment_id || null;

  const eventId =
    (eventIdHeader && String(eventIdHeader).trim()) ||
    `${eventName}:${refundEntity?.id || rpPaymentId || rpOrderId || 'none'}:${payload?.created_at || ''}`;

  // Idempotent duplicate event guard
  const existingEvent = await WebhookEvent.findOne({ eventId });
  if (existingEvent) {
    console.info(`[WEBHOOK] Duplicate event ignored: eventId=${eventId}, event=${eventName}`);
    return { duplicate: true, eventId, event: eventName };
  }

  let result;
  try {
    result = await runWithTransaction(async (session) => {
      const opts = session ? { session } : {};
      let payment = null;
      let status = 'processed';

      if (eventName === 'payment.captured' || eventName === 'order.paid') {
        if (rpOrderId) {
          payment = await Payment.findOne({ razorpayOrderId: rpOrderId }, null, opts);
        }
        if (!payment && rpPaymentId) {
          payment = await Payment.findOne({ razorpayPaymentId: rpPaymentId }, null, opts);
        }

        if (!payment) {
          status = 'ignored';
        } else {
          const entityAmount =
            paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount;
          const entityCurrency = paymentEntity?.currency ?? orderEntity?.currency;
          if (
            entityAmount !== undefined &&
            Number(entityAmount) !== Math.round(payment.amount * 100)
          ) {
            throw createHttpError('Webhook amount mismatch with stored payment', 400);
          }
          if (
            entityCurrency &&
            String(entityCurrency).toUpperCase() !== payment.currency
          ) {
            throw createHttpError('Webhook currency mismatch with stored payment', 400);
          }

          await membershipService.activateMembershipFromVerifiedPayment({
            paymentId: payment._id,
            razorpayPaymentId: rpPaymentId || payment.razorpayPaymentId,
            paidAt: payment.paidAt || new Date(),
            session,
          });
        }
      } else if (eventName === 'payment.failed') {
        if (rpOrderId) {
          payment = await Payment.findOne({ razorpayOrderId: rpOrderId }, null, opts);
        }
        if (!payment) {
          status = 'ignored';
        } else if (payment.status !== 'success' && payment.status !== 'refunded') {
          payment.status = 'failed';
          if (rpPaymentId) payment.razorpayPaymentId = rpPaymentId;
          payment.failureReason =
            paymentEntity?.error_description ||
            paymentEntity?.error_reason ||
            'Payment failed';
          await payment.save(opts);
        }
      } else if (eventName === 'refund.created' || eventName === 'refund.processed') {
        if (rpPaymentId) {
          payment = await Payment.findOne({ razorpayPaymentId: rpPaymentId }, null, opts);
        }
        if (!payment && rpOrderId) {
          payment = await Payment.findOne({ razorpayOrderId: rpOrderId }, null, opts);
        }

        if (!payment) {
          status = 'ignored';
        } else {
          const refundAmt =
            refundEntity?.amount !== undefined
              ? Number(refundEntity.amount) / 100
              : payment.amount;

          if (refundEntity?.id) payment.refundId = refundEntity.id;
          payment.refundAmount = refundAmt;

          if (eventName === 'refund.created') {
            if (payment.refundStatus !== 'processed') {
              payment.refundStatus = 'created';
            }
          } else {
            payment.refundStatus = 'processed';
            payment.refundedAt = new Date();
            payment.status = 'refunded';

            // Preserve membership history: mark active membership cancelled on processed refund
            if (payment.membership) {
              const membership = await Membership.findById(payment.membership, null, opts);
              if (membership && membership.status === 'active') {
                membership.status = 'cancelled';
                membership.cancelledAt = new Date();
                membership.cancellationReason = 'Cancelled following processed payment refund';
                await membership.save(opts);
              }
            }
          }
          await payment.save(opts);
        }
      } else {
        status = 'ignored';
      }

      if (payment) {
        await Payment.updateOne(
          { _id: payment._id },
          { $addToSet: { webhookEventIds: eventId } },
          opts
        );
      }

      await WebhookEvent.create(
        [
          {
            eventId,
            event: eventName,
            payment: payment ? payment._id : null,
            razorpayOrderId: rpOrderId,
            razorpayPaymentId: rpPaymentId,
            status,
            processedAt: new Date(),
          },
        ],
        opts
      );

      return {
        duplicate: false,
        eventId,
        event: eventName,
        status,
        paymentId: payment ? payment._id : null,
      };
    });
  } catch (error) {
    if (error?.code === 11000 && error?.keyValue?.eventId === eventId) {
      console.info(`[WEBHOOK] Duplicate event ignored: eventId=${eventId}, event=${eventName}`);
      return { duplicate: true, eventId, event: eventName };
    }
    throw error;
  }

  console.info(
    `[WEBHOOK] Processed eventId=${result.eventId}, event=${result.event}, status=${result.status}, paymentId=${result.paymentId || 'none'}`
  );

  return result;
}

async function getMyPayments(userId, { page = 1, limit = 10 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
  const skip = (safePage - 1) * safeLimit;

  const [payments, total] = await Promise.all([
    Payment.find({ user: userId })
      .populate('plan', 'name durationInMonths price')
      .populate('membership', 'status startDate expiryDate')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    Payment.countDocuments({ user: userId }),
  ]);

  return {
    payments,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

async function getPaymentByIdForRequester(paymentId, requester) {
  const payment = await Payment.findById(paymentId)
    .populate('user', 'name email phone role')
    .populate('plan', 'name durationInMonths price')
    .populate('membership', 'status startDate expiryDate cancelledAt cancellationReason');

  if (!payment) {
    throw createHttpError('Payment not found', 404);
  }

  const isOwner = payment.user && payment.user._id.toString() === requester._id.toString();
  const isAdmin = requester.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw createHttpError('Not authorized to access this payment', 403);
  }

  return payment;
}

async function listPaymentsAdmin({ page = 1, limit = 10, status, search } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
  const filter = {};

  if (status) {
    filter.status = status;
  }

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    const matchingUsers = await User.find({
      $or: [{ email: regex }, { name: regex }],
    }).select('_id');
    filter.user = { $in: matchingUsers.map((u) => u._id) };
  }

  const skip = (safePage - 1) * safeLimit;
  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('user', 'name email phone')
      .populate('plan', 'name durationInMonths price')
      .populate('membership', 'status startDate expiryDate')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    Payment.countDocuments(filter),
  ]);

  return {
    payments,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

module.exports = {
  createOrder,
  verifyPayment,
  processWebhook,
  getMyPayments,
  getPaymentByIdForRequester,
  listPaymentsAdmin,
};
