import { isPayablePrice } from "../utils/price.js";
import { overlappingMembership, CAPTURE_REVIEW_MESSAGE } from "../utils/membershipStatus.js";
import crypto from "crypto";
import Gym from "../models/Gym.js";
import Membership from "../models/Membership.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Payment from "../models/Payment.js";
import ApiError from "../utils/ApiError.js";
import { createPublicGymScopeResolver } from "./publicGymScope.service.js";
import razorpayOrderProvider from "./razorpayOrder.service.js";

const ORDER_CURRENCY = "INR";
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const CHECKOUT_PLAN_PROJECTION = "_id name duration price gym";
const PAYMENT_ORDER_PROJECTION =
  "+idempotencyKey membership amount currency status razorpayOrderId reconciliationRequired";

const toRazorpayAmount = (price) => {
  const amount = Math.round(price * 100);

  if (!isPayablePrice(price)) {
    throw new ApiError(
      422,
      "This membership plan does not have a payable INR amount."
    );
  }

  return amount;
};

const calculateEndDate = (startDate, duration) => {
  if (!Number.isSafeInteger(duration) || duration < 1) {
    throw new ApiError(422, "This membership plan has an invalid duration.");
  }

  const endDate = new Date(
    startDate.getTime() + duration * DAY_IN_MILLISECONDS
  );

  if (!Number.isFinite(endDate.getTime()) || endDate <= startDate) {
    throw new ApiError(422, "This membership plan has an invalid duration.");
  }

  return endDate;
};

const getReceipt = (userId, idempotencyKey) =>
  crypto
    .createHash("sha256")
    .update(`${String(userId)}:${idempotencyKey}`)
    .digest("hex")
    .slice(0, 40);

const throwNotAvailable = () => {
  throw new ApiError(404, "Membership plan not found or unavailable.");
};

export const createCheckoutService = ({
  GymModel = Gym,
  MembershipModel = Membership,
  MembershipPlanModel = MembershipPlan,
  PaymentModel = Payment,
  orderProvider = razorpayOrderProvider,
} = {}) => {
  const resolvePublicGymId = createPublicGymScopeResolver({ GymModel });

  const findAvailablePlan = async (planId, gymId) =>
    MembershipPlanModel.findOne({
      _id: planId,
      gym: gymId,
      isActive: true,
      isPublished: true,
    })
      .select(CHECKOUT_PLAN_PROJECTION)
      .lean();

  const findPaymentByIdempotencyKey = async (userId, idempotencyKey) =>
    PaymentModel.findOne({ user: userId, idempotencyKey })
      .select(PAYMENT_ORDER_PROJECTION)
      .lean();

  const findMembershipForPayment = async ({
    payment,
    userId,
    gymId,
    planId,
  }) =>
    MembershipModel.findOne({
      _id: payment.membership,
      user: userId,
      gym: gymId,
      membershipPlan: planId,
      status: "pending",
    })
      .select("_id")
      .lean();

  const assertAvailable = async (user, gym, plan) => {
    const start = new Date();
    const conflict = await MembershipModel.findOne(overlappingMembership(
      { user, gym, membershipPlan: plan._id }, start, calculateEndDate(start, plan.duration)
    )).select("_id").lean();
    if (conflict) {
      throw new ApiError(409, "You already have this membership for the selected period.");
    }
  };

  const serializeExistingOrder = (payment, keyId) => {
    if (payment.reconciliationRequired) {
      throw new ApiError(409, CAPTURE_REVIEW_MESSAGE);
    }

    if (
      payment.status !== "pending"
      || payment.currency !== ORDER_CURRENCY
    ) {
      throw new ApiError(
        409,
        "This checkout request is already being processed or cannot be reused."
      );
    }

    if (
      typeof payment.razorpayOrderId !== "string"
      || !payment.razorpayOrderId
    ) {
      throw new ApiError(
        503,
        "This checkout order is still being prepared. Retry the same attempt."
      );
    }

    return {
      id: payment.razorpayOrderId,
      amount: toRazorpayAmount(payment.amount),
      currency: payment.currency,
      keyId,
    };
  };

  const restoreIdempotentOrder = async ({
    payment,
    userId,
    gymId,
    plan,
    keyId,
  }) => {
    const membership = await findMembershipForPayment({
      payment,
      userId,
      gymId,
      planId: plan._id,
    });

    if (!membership || payment.amount !== plan.price) {
      throw new ApiError(
        409,
        "This idempotency key was already used for a different checkout."
      );
    }

    return {
      order: serializeExistingOrder(payment, keyId),
      replayed: true,
    };
  };

  const findPendingMembership = async ({ userId, gymId, planId }) =>
    MembershipModel.findOne({
      user: userId,
      gym: gymId,
      membershipPlan: planId,
      status: "pending",
    })
      .sort({ createdAt: -1, _id: -1 })
      .select("_id startDate endDate")
      .lean();

  const findPendingPayment = async ({ userId, membershipId }) =>
    PaymentModel.findOne({
      user: userId,
      membership: membershipId,
      status: "pending",
    })
      .sort({ createdAt: -1, _id: -1 })
      .select(PAYMENT_ORDER_PROJECTION)
      .lean();

  const cleanupUnpaidMembership = async (membershipId, userId) => {
    const hasPayment = await PaymentModel.exists({
      membership: membershipId,
    });

    if (!hasPayment) {
      await MembershipModel.deleteOne({
        _id: membershipId,
        user: userId,
        status: "pending",
      });
    }
  };

  const createOrder = async ({ userId, planId, idempotencyKey }) => {
    if (!userId) {
      throw new ApiError(401, "Authentication required.");
    }

    const gymId = await resolvePublicGymId();

    if (!gymId) {
      throwNotAvailable();
    }

    const initialPlan = await findAvailablePlan(planId, gymId);

    if (!initialPlan) {
      throwNotAvailable();
    }

    if (!orderProvider.isConfigured()) {
      throw new ApiError(
        503,
        "Checkout is temporarily unavailable because payment service is not configured."
      );
    }

    const keyId = orderProvider.getPublicKeyId();

    if (!keyId) {
      throw new ApiError(503, "Checkout is temporarily unavailable.");
    }

    await assertAvailable(userId, gymId, initialPlan);
    const previousRequest = await findPaymentByIdempotencyKey(
      userId,
      idempotencyKey
    );

    if (previousRequest) {
      return restoreIdempotentOrder({
        payment: previousRequest,
        userId,
        gymId,
        plan: initialPlan,
        keyId,
      });
    }

    let membership = await findPendingMembership({
      userId,
      gymId,
      planId: initialPlan._id,
    });
    let createdMembership = false;

    if (membership) {
      const previousPayment = await findPendingPayment({
        userId,
        membershipId: membership._id,
      });

      if (previousPayment) {
        return restoreIdempotentOrder({
          payment: previousPayment,
          userId,
          gymId,
          plan: initialPlan,
          keyId,
        });
      }
    } else {
      const startDate = new Date();
      try {
        const newMembership = await MembershipModel.create({
          user: userId,
          gym: gymId,
          membershipPlan: initialPlan._id,
          startDate,
          endDate: calculateEndDate(startDate, initialPlan.duration),
          status: "pending",
        });

        membership = {
          _id: newMembership._id,
          startDate: newMembership.startDate ?? startDate,
          endDate: newMembership.endDate,
        };
        createdMembership = true;
      } catch (error) {
        if (error?.code !== 11000) {
          throw error;
        }

        membership = await findPendingMembership({
          userId,
          gymId,
          planId: initialPlan._id,
        });

        if (!membership) {
          throw new ApiError(
            409,
            "A pending membership already exists for this checkout."
          );
        }

        const pendingPayment = await findPendingPayment({
          userId,
          membershipId: membership._id,
        });

        if (pendingPayment) {
          return restoreIdempotentOrder({
            payment: pendingPayment,
            userId,
            gymId,
            plan: initialPlan,
            keyId,
          });
        }
      }
    }

    const currentPlan = await findAvailablePlan(planId, gymId);

    if (!currentPlan) {
      if (createdMembership) {
        await cleanupUnpaidMembership(membership._id, userId);
      }

      throwNotAvailable();
    }

    let amount;
    let currentEndDate;

    try {
      // The unique pending slot may have been released by activation during checkout.
      await assertAvailable(userId, gymId, currentPlan);
      amount = toRazorpayAmount(currentPlan.price);
      currentEndDate = calculateEndDate(
        membership.startDate ?? new Date(),
        currentPlan.duration
      );
    } catch (error) {
      if (createdMembership) {
        await cleanupUnpaidMembership(membership._id, userId);
      }

      throw error;
    }

    if (
      createdMembership
      && membership.endDate
      && new Date(membership.endDate).getTime() !== currentEndDate.getTime()
    ) {
      try {
        await MembershipModel.updateOne(
          { _id: membership._id, user: userId, status: "pending" },
          { $set: { endDate: currentEndDate } }
        );
      } catch (error) {
        await cleanupUnpaidMembership(membership._id, userId);
        throw error;
      }
    }

    let payment;

    try {
      payment = await PaymentModel.create({
        user: userId,
        membership: membership._id,
        amount: currentPlan.price,
        currency: ORDER_CURRENCY,
        status: "pending",
        idempotencyKey,
      });
    } catch (error) {
      if (createdMembership) {
        await cleanupUnpaidMembership(membership._id, userId);
      }

      if (error?.code === 11000) {
        const duplicateRequest = await findPaymentByIdempotencyKey(
          userId,
          idempotencyKey
        );

        if (duplicateRequest) {
          return restoreIdempotentOrder({
            payment: duplicateRequest,
            userId,
            gymId,
            plan: currentPlan,
            keyId,
          });
        }

        const concurrentPayment = await findPendingPayment({
          userId,
          membershipId: membership._id,
        });

        if (concurrentPayment) {
          return restoreIdempotentOrder({
            payment: concurrentPayment,
            userId,
            gymId,
            plan: currentPlan,
            keyId,
          });
        }

        throw new ApiError(
          409,
          "A checkout order for this request already exists."
        );
      }

      throw error;
    }

    let providerOrder;

    try {
      providerOrder = await orderProvider.createOrder({
        amount,
        currency: ORDER_CURRENCY,
        receipt: getReceipt(userId, idempotencyKey),
      });
    } catch (error) {
      await PaymentModel.updateOne(
        {
          _id: payment._id,
          user: userId,
          status: "pending",
        },
        { $set: { status: "failed" } }
      );

      throw error;
    }

    let persistedPayment;

    try {
      persistedPayment = await PaymentModel.findOneAndUpdate(
        {
          _id: payment._id,
          user: userId,
          status: "pending",
          idempotencyKey,
        },
        { $set: { razorpayOrderId: providerOrder.id } },
        { returnDocument: "after", runValidators: true }
      )
        .select(PAYMENT_ORDER_PROJECTION)
        .lean();
    } catch (error) {
      await PaymentModel.updateOne(
        { _id: payment._id, user: userId, status: "pending" },
        { $set: { status: "failed" } }
      );
      throw error;
    }

    if (!persistedPayment) {
      await PaymentModel.updateOne(
        { _id: payment._id, user: userId, status: "pending" },
        { $set: { status: "failed" } }
      );
      throw new ApiError(
        503,
        "Checkout order could not be saved. Please retry with the same idempotency key."
      );
    }

    return {
      order: {
        id: providerOrder.id,
        amount: providerOrder.amount,
        currency: providerOrder.currency,
        keyId,
      },
      replayed: false,
    };
  };

  return { createOrder };
};

const checkoutService = createCheckoutService();

export default checkoutService;
