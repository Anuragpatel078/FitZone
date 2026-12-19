import { effectiveStatusExpression, getEffectiveMembershipStatus } from "../utils/membershipStatus.js";
import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import Gym from "../models/Gym.js";
import Membership from "../models/Membership.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

const SAFE_MEMBER_FIELDS =
  "name email phone profileImage isActive emailVerified isEmailVerified createdAt updatedAt";
const MEMBER_HISTORY_LIMIT = 100;
const ATTENDANCE_HISTORY_LIMIT = 100;

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const buildMemberListPipeline = ({
  gymIds,
  filters,
  skip,
  limit,
  userCollection,
  membershipPlanCollection,
}) => {
  const membershipMatch = {
    gym: { $in: gymIds },
  };
  const latestMembershipMatch = {};

  if (filters.membershipStatus) {
    latestMembershipMatch["membership.status"] =
      filters.membershipStatus;
  }

  if (filters.membershipPlanId) {
    latestMembershipMatch["membership.membershipPlan"] =
      new mongoose.Types.ObjectId(filters.membershipPlanId);
  }

  const userLookupMatch = {
    $expr: { $eq: ["$_id", "$$memberId"] },
    role: "user",
  };

  if (filters.accountStatus) {
    userLookupMatch.isActive = filters.accountStatus === "active";
  }

  if (filters.search) {
    const safeSearch = escapeRegex(filters.search);

    userLookupMatch.$or = [
      { name: { $regex: safeSearch, $options: "i" } },
      { email: { $regex: safeSearch, $options: "i" } },
      { phone: { $regex: safeSearch, $options: "i" } },
    ];
  }

  const pipeline = [
    { $match: membershipMatch },
    {
      $sort: {
        user: 1,
        startDate: -1,
        createdAt: -1,
        _id: -1,
      },
    },
    {
      $group: {
        _id: "$user",
        membership: { $first: "$$ROOT" },
      },
    },
    { $set: { "membership.status": effectiveStatusExpression("$$NOW", "$membership.") } },
  ];

  if (Object.keys(latestMembershipMatch).length > 0) {
    pipeline.push({ $match: latestMembershipMatch });
  }

  pipeline.push(
    {
      $lookup: {
        from: userCollection,
        let: { memberId: "$_id" },
        pipeline: [
          { $match: userLookupMatch },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              phone: 1,
              profileImage: 1,
              isActive: 1,
              emailVerified: 1,
              isEmailVerified: 1,
              createdAt: 1,
              updatedAt: 1,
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
          planId: "$membership.membershipPlan",
          gymId: "$membership.gym",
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
      $facet: {
        metadata: [{ $count: "total" }],
        members: [
          { $sort: { "member.name": 1, _id: 1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              member: {
                id: { $toString: "$member._id" },
                name: "$member.name",
                email: "$member.email",
                phone: { $ifNull: ["$member.phone", null] },
                profileImage: {
                  $ifNull: ["$member.profileImage", null],
                },
                isActive: "$member.isActive",
                emailVerified: {
                  $ifNull: [
                    "$member.isEmailVerified",
                    { $ifNull: ["$member.emailVerified", false] },
                  ],
                },
                createdAt: "$member.createdAt",
                updatedAt: "$member.updatedAt",
              },
              membership: {
                id: { $toString: "$membership._id" },
                status: "$membership.status",
                startDate: "$membership.startDate",
                endDate: "$membership.endDate",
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
              },
            },
          },
        ],
      },
    },
  );

  return pipeline;
};

export const serializeMember = (member) => ({
  id: String(member._id ?? member.id),
  name: member.name,
  email: member.email,
  phone: member.phone ?? null,
  profileImage: member.profileImage ?? null,
  isActive: member.isActive === true,
  emailVerified:
    member.isEmailVerified ?? member.emailVerified ?? false,
  createdAt: member.createdAt,
  updatedAt: member.updatedAt,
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
    features: plan.features ?? [],
    isActive: plan.isActive,
  };
};

export const createMembersService = ({
  AttendanceModel = Attendance,
  GymModel = Gym,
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

  const requireExclusiveMemberGym = async (memberId, gymIds) => {
    if (gymIds.length === 0) {
      throw new ApiError(404, "Member not found.");
    }

    const memberGymIds = await MembershipModel.distinct("gym", {
      user: memberId,
    });

    if (memberGymIds.length === 0) {
      throw new ApiError(404, "Member not found.");
    }

    if (memberGymIds.length > 1) {
      const message =
        "Member profile updates are not allowed because this account is associated with multiple gyms.";

      throw new ApiError(409, message, [
        {
          field: "memberId",
          message:
            "Profile updates require the member to be associated with only one gym.",
        },
      ]);
    }

    const ownedGymIds = new Set(gymIds.map((gymId) => String(gymId)));

    if (!ownedGymIds.has(String(memberGymIds[0]))) {
      throw new ApiError(404, "Member not found.");
    }
  };

  const listMembers = async (ownerId, filters) => {
    const gymIds = await getOwnedGymIds(ownerId);
    const pagination = {
      page: filters.page,
      limit: filters.limit,
      total: 0,
      totalPages: 0,
    };

    if (gymIds.length === 0) {
      return { members: [], pagination };
    }

    const pipeline = buildMemberListPipeline({
      gymIds,
      filters,
      skip: (filters.page - 1) * filters.limit,
      limit: filters.limit,
      userCollection: UserModel.collection.name,
      membershipPlanCollection: MembershipPlanModel.collection.name,
    });
    const [result = {}] = await MembershipModel.aggregate(pipeline);
    const total = result.metadata?.[0]?.total ?? 0;

    return {
      members: result.members ?? [],
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  };

  const getMemberDetails = async (ownerId, memberId) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(404, "Member not found.");
    }

    const memberships = await MembershipModel.find({
      user: memberId,
      gym: { $in: gymIds },
    })
      .select("membershipPlan gym startDate endDate status createdAt")
      .sort({ startDate: -1, createdAt: -1, _id: -1 })
      .limit(MEMBER_HISTORY_LIMIT)
      .lean();

    if (memberships.length === 0) {
      throw new ApiError(404, "Member not found.");
    }

    const member = await UserModel.findOne({
      _id: memberId,
      role: "user",
    })
      .select(SAFE_MEMBER_FIELDS)
      .lean();

    if (!member) {
      throw new ApiError(404, "Member not found.");
    }

    const membershipIds = memberships.map((membership) => membership._id);
    const membershipPlanIds = memberships
      .map((membership) => membership.membershipPlan)
      .filter(Boolean);

    const [plans, payments, attendance] = await Promise.all([
      membershipPlanIds.length > 0
        ? MembershipPlanModel.find({
            _id: { $in: membershipPlanIds },
            gym: { $in: gymIds },
          })
            .select("name duration price features isActive")
            .lean()
        : [],
      PaymentModel.find({
        user: memberId,
        membership: { $in: membershipIds },
      })
        .select("membership amount currency status createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .limit(MEMBER_HISTORY_LIMIT)
        .lean(),
      AttendanceModel.find({
        user: memberId,
        gym: { $in: gymIds },
      })
        .select("checkIn checkOut attendanceDate method")
        .sort({ attendanceDate: -1, checkIn: -1, _id: -1 })
        .limit(ATTENDANCE_HISTORY_LIMIT)
        .lean(),
    ]);

    const plansById = new Map(
      plans.map((plan) => [String(plan._id), plan])
    );
    const membershipsById = new Map(
      memberships.map((membership) => [
        String(membership._id),
        membership,
      ])
    );

    return {
      member: serializeMember(member),
      memberships: memberships.map((membership) => ({
        id: String(membership._id),
        status: getEffectiveMembershipStatus(membership),
        startDate: membership.startDate,
        endDate: membership.endDate,
        createdAt: membership.createdAt,
        plan: serializePlan(
          plansById.get(String(membership.membershipPlan))
        ),
      })),
      paymentHistory: payments.map((payment) => {
        const membership = membershipsById.get(
          String(payment.membership)
        );
        const plan = membership
          ? plansById.get(String(membership.membershipPlan))
          : null;

        return {
          id: String(payment._id),
          date: payment.createdAt,
          planName: plan?.name ?? null,
          amount: payment.amount,
          currency: payment.currency,
          status: payment.status,
        };
      }),
      attendanceHistory: attendance.map((entry) => ({
        id: String(entry._id),
        checkIn: entry.checkIn,
        checkOut: entry.checkOut ?? null,
        attendanceDate: entry.attendanceDate,
        method: entry.method,
      })),
    };
  };

  const updateMember = async (ownerId, memberId, update) => {
    const gymIds = await getOwnedGymIds(ownerId);
    await requireExclusiveMemberGym(memberId, gymIds);

    const member = await UserModel.findOneAndUpdate(
      { _id: memberId, role: "user" },
      { $set: update },
      { returnDocument: "after", runValidators: true }
    )
      .select(SAFE_MEMBER_FIELDS)
      .lean();

    if (!member) {
      throw new ApiError(404, "Member not found.");
    }

    return serializeMember(member);
  };

  return {
    listMembers,
    getMemberDetails,
    updateMember,
  };
};

const membersService = createMembersService();

export default membersService;
