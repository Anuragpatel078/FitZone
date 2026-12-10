const mongoose = require('mongoose');
const Plan = require('../models/Plan');
const Membership = require('../models/Membership');
const Payment = require('../models/Payment');
const User = require('../models/User');
const { calculateMembershipPeriod } = require('../utils/date');

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
    // Graceful fallback only if MongoDB topology does not support transactions (e.g., standalone)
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

async function getMyMemberships(userId) {
  return Membership.find({ user: userId })
    .populate('plan', 'name durationInMonths price description features isActive')
    .populate('payment', 'amount currency status razorpayOrderId razorpayPaymentId createdAt')
    .sort({ createdAt: -1 });
}

async function getMembershipByIdForRequester(membershipId, requester) {
  const membership = await Membership.findById(membershipId)
    .populate('user', 'name email phone role isActive')
    .populate('plan', 'name durationInMonths price description features isActive')
    .populate('payment', 'amount currency status razorpayOrderId razorpayPaymentId createdAt')
    .populate('cancelledBy', 'name email');

  if (!membership) {
    throw createHttpError('Membership not found', 404);
  }

  const isOwner = membership.user && membership.user._id.toString() === requester._id.toString();
  const isAdmin = requester.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw createHttpError('Not authorized to access this membership', 403);
  }

  return membership;
}

/**
 * Validates the user's selected plan, reads the authoritative price from MongoDB,
 * and prepares a pending Membership + pending Payment record inside a transaction.
 * Does NOT activate the membership (reserved for verified payment in Phase 7).
 */
async function preparePurchase({ userId, planId, idempotencyKey = null }) {
  const plan = await Plan.findById(planId);
  if (!plan || !plan.isActive) {
    throw createHttpError('Selected plan is unavailable or inactive', 404);
  }

  const normalizedKey = idempotencyKey ? String(idempotencyKey).trim() : null;

  return runWithTransaction(async (session) => {
    const opts = session ? { session } : {};

    // 1. Idempotency key match: return existing pending purchase cleanly
    if (normalizedKey) {
      const existingPayment = await Payment.findOne(
        { user: userId, idempotencyKey: normalizedKey },
        null,
        opts
      );
      if (existingPayment) {
        if (existingPayment.plan.toString() !== plan._id.toString()) {
          throw createHttpError(
            'Idempotency key already used for a different plan',
            409
          );
        }
        const existingMembership = await Membership.findById(
          existingPayment.membership,
          null,
          opts
        ).populate('plan', 'name durationInMonths price description features');

        return {
          reused: true,
          membership: existingMembership,
          payment: existingPayment,
        };
      }
    }

    // 2. Repeated purchase preparation for same user + plan while still pending
    const existingPendingMembership = await Membership.findOne(
      { user: userId, plan: plan._id, status: 'pending' },
      null,
      opts
    ).sort({ createdAt: -1 });

    if (existingPendingMembership && existingPendingMembership.payment) {
      const existingPayment = await Payment.findById(
        existingPendingMembership.payment,
        null,
        opts
      );

      if (
        existingPayment &&
        ['created', 'pending'].includes(existingPayment.status) &&
        existingPayment.amount === plan.price
      ) {
        await existingPendingMembership.populate(
          'plan',
          'name durationInMonths price description features'
        );
        return {
          reused: true,
          membership: existingPendingMembership,
          payment: existingPayment,
        };
      }
    }

    // 3. Create new pending membership + pending payment (authoritative price from DB)
    const { startDate, expiryDate } = calculateMembershipPeriod(plan.durationInMonths);

    const [membership] = await Membership.create(
      [
        {
          user: userId,
          plan: plan._id,
          startDate,
          expiryDate,
          status: 'pending',
        },
      ],
      opts
    );

    const [payment] = await Payment.create(
      [
        {
          user: userId,
          plan: plan._id,
          membership: membership._id,
          amount: plan.price,
          currency: 'INR',
          status: 'pending',
          ...(normalizedKey ? { idempotencyKey: normalizedKey } : {}),
        },
      ],
      opts
    );

    membership.payment = payment._id;
    await membership.save(opts);
    await membership.populate('plan', 'name durationInMonths price description features');

    return {
      reused: false,
      membership,
      payment,
    };
  });
}

/**
 * Lifecycle activation helper reserved for verified payment completion (Phase 7).
 * Guarantees idempotent activation, calendar-month expiry calculation, and single
 * payment-to-membership linkage without deleting prior membership history.
 */
async function activateMembershipFromVerifiedPayment({
  paymentId,
  razorpayPaymentId = null,
  paidAt = null,
  activationDate = new Date(),
  session: externalSession = null,
}) {
  const execute = async (session) => {
    const opts = session ? { session } : {};
    const payment = await Payment.findById(paymentId, null, opts);
    if (!payment) {
      throw createHttpError('Payment record not found', 404);
    }

    if (payment.status === 'success' && payment.membership) {
      const existingMembership = await Membership.findById(payment.membership, null, opts);
      return { alreadyActivated: true, membership: existingMembership, payment };
    }

    if (payment.status === 'failed' || payment.status === 'refunded') {
      throw createHttpError(
        `Cannot activate membership for a ${payment.status} payment`,
        409
      );
    }

    const plan = await Plan.findById(payment.plan, null, opts);
    if (!plan) {
      throw createHttpError('Plan associated with payment not found', 404);
    }

    const membership = await Membership.findById(payment.membership, null, opts);
    if (!membership) {
      throw createHttpError('Membership associated with payment not found', 404);
    }

    // Check if user already has a future-dated active membership for renewal chaining
    const currentActive = await Membership.findOne(
      {
        user: payment.user,
        status: 'active',
        _id: { $ne: membership._id },
        expiryDate: { $gt: activationDate },
      },
      null,
      opts
    ).sort({ expiryDate: -1 });

    const baseDate = currentActive ? currentActive.expiryDate : activationDate;
    const { startDate, expiryDate } = calculateMembershipPeriod(plan.durationInMonths, baseDate);

    membership.startDate = startDate;
    membership.expiryDate = expiryDate;
    membership.status = 'active';
    membership.activatedAt = activationDate;
    membership.payment = payment._id;
    await membership.save(opts);

    payment.status = 'success';
    payment.paidAt = paidAt || payment.paidAt || activationDate;
    if (razorpayPaymentId) payment.razorpayPaymentId = razorpayPaymentId;
    await payment.save(opts);

    return { alreadyActivated: false, membership, payment };
  };

  if (externalSession) {
    return execute(externalSession);
  }
  return runWithTransaction(execute);
}

async function listMembershipsAdmin({ page = 1, limit = 10, status, search } = {}) {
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
  const [memberships, total] = await Promise.all([
    Membership.find(filter)
      .populate('user', 'name email phone role isActive')
      .populate('plan', 'name durationInMonths price isActive')
      .populate('payment', 'amount currency status razorpayOrderId razorpayPaymentId createdAt')
      .populate('cancelledBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    Membership.countDocuments(filter),
  ]);

  return {
    memberships,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

async function cancelMembershipAdmin(membershipId, adminUser, reason) {
  const membership = await Membership.findById(membershipId);
  if (!membership) {
    throw createHttpError('Membership not found', 404);
  }

  if (membership.status === 'cancelled') {
    throw createHttpError('Membership is already cancelled', 400);
  }

  if (membership.status === 'expired') {
    throw createHttpError('Cannot cancel an already expired membership', 400);
  }

  membership.status = 'cancelled';
  membership.cancelledAt = new Date();
  membership.cancelledBy = adminUser._id;
  membership.cancellationReason = reason.trim();
  await membership.save();

  console.info(
    `[AUDIT] Membership ${membership._id} cancelled by admin ${adminUser._id} (${adminUser.email}) — reason: ${membership.cancellationReason}`
  );

  await membership.populate([
    { path: 'user', select: 'name email phone role isActive' },
    { path: 'plan', select: 'name durationInMonths price' },
    { path: 'cancelledBy', select: 'name email' },
  ]);

  return membership;
}

module.exports = {
  getMyMemberships,
  getMembershipByIdForRequester,
  preparePurchase,
  activateMembershipFromVerifiedPayment,
  listMembershipsAdmin,
  cancelMembershipAdmin,
};
