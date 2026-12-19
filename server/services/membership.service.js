import { effectiveStatusExpression, getEffectiveMembershipStatus } from "../utils/membershipStatus.js";
import mongoose from "mongoose";
import Gym from "../models/Gym.js";
import Invoice from "../models/Invoice.js";
import Membership from "../models/Membership.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

const DETAIL_HISTORY_LIMIT = 100;
const SAFE_MEMBER_PROJECTION =
  "name email phone profileImage";
const SAFE_PLAN_PROJECTION =
  "name duration price isActive";

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializeMember = (member) => ({
  id: String(member._id),
  name: member.name,
  email: member.email,
  phone: member.phone ?? null,
  profileImage: member.profileImage ?? null,
});

const serializePlan = (plan) => {
  if (!plan) {
    return null;
  }

  return {
    id: String(plan._id),
    name: plan.name,
    duration: plan.duration,
    price: plan.price,
    isActive: plan.isActive,
  };
};

export const buildMembershipListPipeline = ({
  gymIds,
  filters,
  skip,
  limit,
  userCollection,
  membershipPlanCollection,
  paymentCollection,
}) => {
  const membershipMatch = {
    gym: { $in: gymIds },
  };

  if (filters.membershipStatus && filters.membershipStatus !== "expired") {
    membershipMatch.status = filters.membershipStatus === "upcoming" ? "active" : filters.membershipStatus;
  }

  if (filters.membershipPlanId) {
    membershipMatch.membershipPlan = new mongoose.Types.ObjectId(
      filters.membershipPlanId
    );
  }

  const memberLookupMatch = {
    $expr: { $eq: ["$_id", "$$memberId"] },
    role: "user",
  };

  if (filters.search) {
    const safeSearch = escapeRegex(filters.search);

    memberLookupMatch.$or = [
      { name: { $regex: safeSearch, $options: "i" } },
      { email: { $regex: safeSearch, $options: "i" } },
      { phone: { $regex: safeSearch, $options: "i" } },
    ];
  }

  return [
    { $match: membershipMatch },
    { $set: { status: effectiveStatusExpression() } },
    ...(filters.membershipStatus ? [{ $match: { status: filters.membershipStatus } }] : []),
    {
      $sort: {
        startDate: -1,
        createdAt: -1,
        _id: -1,
      },
    },
    {
      $lookup: {
        from: userCollection,
        let: { memberId: "$user" },
        pipeline: [
          { $match: memberLookupMatch },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              phone: 1,
              profileImage: 1,
            },
          },
        ],
        as: "member",
      },
    },
    { $unwind: "$member" },
    {
      $lookup: {
        from: membershipPlanCollection,
        let: {
          planId: "$membershipPlan",
          gymId: "$gym",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$_id", "$$planId"] },
                  { $eq: ["$gym", "$$gymId"] },
                ],
              },
            },
          },
          {
            $project: {
              _id: 1,
              name: 1,
              duration: 1,
              price: 1,
              isActive: 1,
            },
          },
        ],
        as: "plan",
      },
    },
    {
      $unwind: {
        path: "$plan",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: paymentCollection,
        let: {
          membershipId: "$_id",
          memberId: "$user",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$membership", "$$membershipId"] },
                  { $eq: ["$user", "$$memberId"] },
                ],
              },
            },
          },
          { $sort: { createdAt: -1, _id: -1 } },
          { $limit: 1 },
          {
            $project: {
              _id: 0,
              amount: 1,
              currency: 1,
              status: 1,
              createdAt: 1,
            },
          },
        ],
        as: "paymentSummary",
      },
    },
    {
      $unwind: {
        path: "$paymentSummary",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $facet: {
        metadata: [{ $count: "total" }],
        memberships: [
          { $sort: { startDate: -1, createdAt: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              membership: {
                id: { $toString: "$_id" },
                status: "$status",
                startDate: "$startDate",
                endDate: "$endDate",
                createdAt: "$createdAt",
                updatedAt: "$updatedAt",
              },
              member: {
                id: { $toString: "$member._id" },
                name: "$member.name",
                email: "$member.email",
                phone: { $ifNull: ["$member.phone", null] },
                profileImage: {
                  $ifNull: ["$member.profileImage", null],
                },
              },
              plan: {
                $cond: [
                  {
                    $eq: [
                      { $ifNull: ["$plan._id", null] },
                      null,
                    ],
                  },
                  null,
                  {
                    id: { $toString: "$plan._id" },
                    name: "$plan.name",
                    duration: "$plan.duration",
                    price: "$plan.price",
                    isActive: "$plan.isActive",
                  },
                ],
              },
              paymentSummary: {
                $cond: [
                  {
                    $eq: [
                      { $ifNull: ["$paymentSummary.status", null] },
                      null,
                    ],
                  },
                  null,
                  {
                    amount: "$paymentSummary.amount",
                    currency: "$paymentSummary.currency",
                    status: "$paymentSummary.status",
                    createdAt: "$paymentSummary.createdAt",
                  },
                ],
              },
            },
          },
        ],
      },
    },
  ];
};

export const createMembershipService = ({
  GymModel = Gym,
  InvoiceModel = Invoice,
  MembershipModel = Membership,
  MembershipPlanModel = MembershipPlan,
  PaymentModel = Payment,
  UserModel = User,
} = {}) => {
  const getOwnedGymIds = async (ownerId) => {
    if (!ownerId) {
      throw new ApiError(401, "Authentication required.");
    }

    const gyms = await GymModel.find({ owner: ownerId })
      .select("_id")
      .lean();

    return gyms.map((gym) => gym._id);
  };

  const listMemberships = async (ownerId, filters) => {
    const gymIds = await getOwnedGymIds(ownerId);
    const pagination = {
      page: filters.page,
      limit: filters.limit,
      total: 0,
      totalPages: 0,
    };

    if (gymIds.length === 0) {
      return { memberships: [], pagination };
    }

    const pipeline = buildMembershipListPipeline({
      gymIds,
      filters,
      skip: (filters.page - 1) * filters.limit,
      limit: filters.limit,
      userCollection: UserModel.collection.name,
      membershipPlanCollection: MembershipPlanModel.collection.name,
      paymentCollection: PaymentModel.collection.name,
    });
    const [result = {}] = await MembershipModel.aggregate(pipeline);
    const total = result.metadata?.[0]?.total ?? 0;

    return {
      memberships: result.memberships ?? [],
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  };

  const getMembershipDetails = async (ownerId, membershipId) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(404, "Membership not found.");
    }

    const membership = await MembershipModel.findOne({
      _id: membershipId,
      gym: { $in: gymIds },
    })
      .select(
        "user membershipPlan gym startDate endDate status createdAt updatedAt"
      )
      .lean();

    if (!membership) {
      throw new ApiError(404, "Membership not found.");
    }

    const [member, plan, payments, invoices] = await Promise.all([
      UserModel.findOne({
        _id: membership.user,
        role: "user",
      })
        .select(SAFE_MEMBER_PROJECTION)
        .lean(),
      MembershipPlanModel.findOne({
        _id: membership.membershipPlan,
        gym: membership.gym,
      })
        .select(SAFE_PLAN_PROJECTION)
        .lean(),
      PaymentModel.find({
        membership: membership._id,
        user: membership.user,
      })
        .select("amount currency status createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .limit(DETAIL_HISTORY_LIMIT)
        .lean(),
      InvoiceModel.find({
        membership: membership._id,
        user: membership.user,
      })
        .select("invoiceNumber amount tax total issuedAt")
        .sort({ issuedAt: -1, _id: -1 })
        .limit(DETAIL_HISTORY_LIMIT)
        .lean(),
    ]);

    if (!member) {
      throw new ApiError(404, "Membership not found.");
    }

    return {
      membership: {
        id: String(membership._id),
        status: getEffectiveMembershipStatus(membership),
        startDate: membership.startDate,
        endDate: membership.endDate,
        createdAt: membership.createdAt,
        updatedAt: membership.updatedAt,
      },
      member: serializeMember(member),
      plan: serializePlan(plan),
      paymentHistory: payments.map((payment) => ({
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        createdAt: payment.createdAt,
      })),
      invoiceHistory: invoices.map((invoice) => ({
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.amount,
        tax: invoice.tax,
        total: invoice.total,
        issuedAt: invoice.issuedAt,
      })),
    };
  };

  return {
    listMemberships,
    getMembershipDetails,
  };
};

const membershipService = createMembershipService();

export default membershipService;
