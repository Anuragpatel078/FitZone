import { activeMembershipAt, effectiveStatusExpression } from "../utils/membershipStatus.js";
import Attendance from "../models/Attendance.js";
import Gym from "../models/Gym.js";
import Membership from "../models/Membership.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const RECENT_LIMIT = 5;
const ACTIVITY_LIMIT = 10;

const getDateString = (date) => date.toISOString().slice(0, 10);

const getUtcDayStart = (date) => new Date(
  Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
);

const getDefaultPeriod = (now) => {
  const today = getUtcDayStart(now);

  return {
    startDate: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)),
    endDate: today,
  };
};

const getEndExclusive = (endDate) =>
  new Date(endDate.getTime() + DAY_IN_MILLISECONDS);

const getCount = (rows) => {
  const count = rows?.[0]?.total ?? 0;

  if (!Number.isSafeInteger(count) || count < 0) {
    throw new ApiError(503, "Dashboard data could not be calculated safely.");
  }

  return count;
};

const roundAmount = (amount) => Math.round(amount * 100) / 100;

const mapRevenue = (rows) => rows.map((row) => {
  const currency = row._id;
  const amount = Number(row.amount);
  const paymentCount = Number(row.paymentCount);

  if (
    typeof currency !== "string"
    || !/^[A-Z]{3}$/.test(currency)
    || !Number.isFinite(amount)
    || amount < 0
    || !Number.isSafeInteger(paymentCount)
    || paymentCount < 0
  ) {
    throw new ApiError(503, "Dashboard revenue data is invalid.");
  }

  return {
    currency,
    amount: roundAmount(amount),
    paymentCount,
  };
});

const buildMembershipPipeline = ({
  gymIds,
  asOf,
  expiringBefore,
  userCollection,
  planCollection,
}) => [
  { $match: { gym: { $in: gymIds } } },
  {
    $facet: {
      memberCount: [
        { $match: { status: { $ne: "pending" } } },
        { $group: { _id: "$user" } },
        { $count: "total" },
      ],
      activeMemberships: [
        {
          $match: {
            ...activeMembershipAt(asOf),
          },
        },
        { $count: "total" },
      ],
      expiringMemberships: [
        {
          $match: {
            status: "active",
            startDate: { $lte: asOf },
            endDate: { $gt: asOf, $lte: expiringBefore },
          },
        },
        { $count: "total" },
      ],
      recentMembers: [
        { $match: { status: { $ne: "pending" } } },
        {
          $sort: {
            user: 1,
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
        {
          $sort: {
            "membership.createdAt": -1,
            "membership._id": -1,
          },
        },
        { $limit: RECENT_LIMIT },
        {
          $lookup: {
            from: userCollection,
            let: { memberId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ["$_id", "$$memberId"] },
                  role: "user",
                },
              },
              { $project: { _id: 1, name: 1, email: 1 } },
              { $limit: 1 },
            ],
            as: "member",
          },
        },
        { $unwind: "$member" },
        {
          $lookup: {
            from: planCollection,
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
              { $project: { _id: 0, name: 1 } },
              { $limit: 1 },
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
          $project: {
            _id: 1,
            name: "$member.name",
            email: "$member.email",
            membershipStatus: effectiveStatusExpression(asOf, "$membership."),
            startDate: "$membership.startDate",
            endDate: "$membership.endDate",
            planName: { $ifNull: ["$plan.name", null] },
            createdAt: "$membership.createdAt",
            gym: "$membership.gym",
          },
        },
      ],
    },
  },
];

const buildRevenuePipeline = ({
  startDate,
  endExclusive,
  gymIds,
  membershipCollection,
}) => [
  {
    $match: {
      status: "completed",
      updatedAt: { $gte: startDate, $lt: endExclusive },
    },
  },
  {
    $lookup: {
      from: membershipCollection,
      let: {
        membershipId: "$membership",
        paymentUserId: "$user",
      },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$_id", "$$membershipId"] },
                { $eq: ["$user", "$$paymentUserId"] },
              ],
            },
            gym: { $in: gymIds },
          },
        },
        { $project: { _id: 1 } },
        { $limit: 1 },
      ],
      as: "ownerMembership",
    },
  },
  { $match: { "ownerMembership.0": { $exists: true } } },
  {
    $group: {
      _id: { $toUpper: "$currency" },
      amount: { $sum: "$amount" },
      paymentCount: { $sum: 1 },
    },
  },
  { $sort: { _id: 1 } },
];

const buildRecentPaymentsPipeline = ({
  startDate,
  endExclusive,
  gymIds,
  membershipCollection,
  userCollection,
  planCollection,
}) => [
  {
    $match: {
      updatedAt: { $gte: startDate, $lt: endExclusive },
    },
  },
  { $sort: { updatedAt: -1, _id: -1 } },
  {
    $lookup: {
      from: membershipCollection,
      let: {
        membershipId: "$membership",
        paymentUserId: "$user",
      },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$_id", "$$membershipId"] },
                { $eq: ["$user", "$$paymentUserId"] },
              ],
            },
            gym: { $in: gymIds },
          },
        },
        { $project: { _id: 1, gym: 1, membershipPlan: 1 } },
        { $limit: 1 },
      ],
      as: "ownerMembership",
    },
  },
  { $unwind: "$ownerMembership" },
  { $sort: { updatedAt: -1, _id: -1 } },
  { $limit: RECENT_LIMIT },
  {
    $lookup: {
      from: userCollection,
      let: { memberId: "$user" },
      pipeline: [
        {
          $match: {
            $expr: { $eq: ["$_id", "$$memberId"] },
            role: "user",
          },
        },
        { $project: { _id: 0, name: 1 } },
        { $limit: 1 },
      ],
      as: "member",
    },
  },
  {
    $unwind: {
      path: "$member",
      preserveNullAndEmptyArrays: true,
    },
  },
  {
    $lookup: {
      from: planCollection,
      let: {
        planId: "$ownerMembership.membershipPlan",
        gymId: "$ownerMembership.gym",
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
        { $project: { _id: 0, name: 1 } },
        { $limit: 1 },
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
    $project: {
      _id: 1,
      amount: 1,
      currency: 1,
      status: 1,
      createdAt: 1,
      updatedAt: 1,
      memberName: { $ifNull: ["$member.name", null] },
      planName: { $ifNull: ["$plan.name", null] },
      gym: "$ownerMembership.gym",
    },
  },
];

const buildTodayAttendancePipeline = ({ gymIds, dayStart, nextDay }) => [
  {
    $match: {
      gym: { $in: gymIds },
      attendanceDate: { $gte: dayStart, $lt: nextDay },
    },
  },
  {
    $group: {
      _id: null,
      total: { $sum: 1 },
      checkedOut: {
        $sum: {
          $cond: [{ $ifNull: ["$checkOut", false] }, 1, 0],
        },
      },
    },
  },
];

const buildRecentAttendancePipeline = ({ gymIds, userCollection }) => [
  { $match: { gym: { $in: gymIds } } },
  { $sort: { checkIn: -1, _id: -1 } },
  { $limit: RECENT_LIMIT },
  {
    $lookup: {
      from: userCollection,
      let: { memberId: "$user" },
      pipeline: [
        {
          $match: {
            $expr: { $eq: ["$_id", "$$memberId"] },
            role: "user",
          },
        },
        { $project: { _id: 0, name: 1 } },
        { $limit: 1 },
      ],
      as: "member",
    },
  },
  {
    $unwind: {
      path: "$member",
      preserveNullAndEmptyArrays: true,
    },
  },
  {
    $project: {
      _id: 1,
      checkIn: 1,
      checkOut: 1,
      method: 1,
      gym: 1,
      memberName: { $ifNull: ["$member.name", null] },
    },
  },
];

const makeEmptyResult = ({ gyms, scope, period, today }) => ({
  gyms,
  scope,
  period: {
    startDate: getDateString(period.startDate),
    endDate: getDateString(period.endDate),
    timeZone: "UTC",
    endInclusive: true,
    revenueDateBasis: "payment.updatedAt",
  },
  summary: {
    totalMembers: 0,
    activeMemberships: 0,
    expiringMemberships: 0,
    completedRevenue: [],
    attendanceToday: {
      date: getDateString(today),
      total: 0,
      checkedOut: 0,
      currentlyCheckedIn: 0,
    },
  },
  recentMembers: [],
  recentPayments: [],
  recentAttendance: [],
  recentActivity: [],
});

const serializeRecentMember = (member, gymNames) => ({
  id: String(member._id),
  name: member.name,
  email: member.email,
  membershipStatus: member.membershipStatus,
  startDate: member.startDate,
  endDate: member.endDate,
  planName: member.planName ?? null,
  createdAt: member.createdAt,
  gymName: gymNames.get(String(member.gym)) ?? null,
});

const serializeRecentPayment = (payment, gymNames) => ({
  id: String(payment._id),
  amount: payment.amount,
  currency: payment.currency,
  status: payment.status,
  memberName: payment.memberName ?? null,
  planName: payment.planName ?? null,
  createdAt: payment.createdAt,
  updatedAt: payment.updatedAt,
  gymName: gymNames.get(String(payment.gym)) ?? null,
});

const serializeRecentAttendance = (attendance, gymNames) => ({
  id: String(attendance._id),
  memberName: attendance.memberName ?? null,
  checkIn: attendance.checkIn,
  checkOut: attendance.checkOut ?? null,
  method: attendance.method,
  gymName: gymNames.get(String(attendance.gym)) ?? null,
});

const buildRecentActivity = ({
  members,
  payments,
  attendance,
}) => [
  ...members.map((member) => ({
    id: `membership-${member.id}`,
    type: "membership",
    title: "Membership created",
    detail: [member.name, member.planName].filter(Boolean).join(" · "),
    status: member.membershipStatus,
    occurredAt: member.createdAt,
  })),
  ...payments.map((payment) => ({
    id: `payment-${payment.id}`,
    type: "payment",
    title: `Payment ${payment.status}`,
    detail: [
      payment.memberName,
      `${payment.amount} ${payment.currency}`,
    ].filter(Boolean).join(" · "),
    status: payment.status,
    occurredAt: payment.updatedAt,
  })),
  ...attendance.map((entry) => ({
    id: `attendance-${entry.id}`,
    type: "attendance",
    title: "Member checked in",
    detail: entry.memberName ?? "",
    status: "checked in",
    occurredAt: entry.checkIn,
  })),
]
  .sort((left, right) =>
    new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime()
  )
  .slice(0, ACTIVITY_LIMIT);

export const createDashboardOverviewService = ({
  AttendanceModel = Attendance,
  GymModel = Gym,
  MembershipModel = Membership,
  MembershipPlanModel = MembershipPlan,
  PaymentModel = Payment,
  UserModel = User,
  now = () => new Date(),
} = {}) => {
  const getOverview = async (ownerId, filters = {}) => {
    if (!ownerId) {
      throw new ApiError(401, "Authentication required.");
    }

    const currentTime = new Date(now());

    if (Number.isNaN(currentTime.getTime())) {
      throw new ApiError(500, "Unable to determine dashboard period.");
    }

    const gyms = await GymModel.find({ owner: ownerId })
      .select("_id name")
      .sort({ name: 1, _id: 1 })
      .lean();
    const gymChoices = gyms.map((gym) => ({
      id: String(gym._id),
      name: gym.name,
    }));
    const selectedGym = filters.gymId
      ? gyms.find((gym) => String(gym._id) === filters.gymId)
      : null;

    if (filters.gymId && !selectedGym) {
      throw new ApiError(404, "The selected gym is not available.");
    }

    const scopedGyms = selectedGym ? [selectedGym] : gyms;
    const gymIds = scopedGyms.map((gym) => gym._id);
    const scope = selectedGym
      ? { gymId: String(selectedGym._id), name: selectedGym.name }
      : { gymId: null, name: "All gyms" };
    const defaultPeriod = getDefaultPeriod(currentTime);
    const period = {
      startDate: filters.startDate ?? defaultPeriod.startDate,
      endDate: filters.endDate ?? defaultPeriod.endDate,
    };
    const today = getUtcDayStart(currentTime);

    if (gymIds.length === 0) {
      return makeEmptyResult({ gyms: gymChoices, scope, period, today });
    }

    const endExclusive = getEndExclusive(period.endDate);
    const nextDay = new Date(today.getTime() + DAY_IN_MILLISECONDS);
    const expiringBefore = new Date(
      currentTime.getTime() + 14 * DAY_IN_MILLISECONDS
    );
    const gymNames = new Map(
      scopedGyms.map((gym) => [String(gym._id), gym.name])
    );
    const membershipPipeline = buildMembershipPipeline({
      gymIds,
      asOf: currentTime,
      expiringBefore,
      userCollection: UserModel.collection.name,
      planCollection: MembershipPlanModel.collection.name,
    });
    const revenuePipeline = buildRevenuePipeline({
      startDate: period.startDate,
      endExclusive,
      gymIds,
      membershipCollection: MembershipModel.collection.name,
    });
    const recentPaymentsPipeline = buildRecentPaymentsPipeline({
      startDate: period.startDate,
      endExclusive,
      gymIds,
      membershipCollection: MembershipModel.collection.name,
      userCollection: UserModel.collection.name,
      planCollection: MembershipPlanModel.collection.name,
    });
    const todayAttendancePipeline = buildTodayAttendancePipeline({
      gymIds,
      dayStart: today,
      nextDay,
    });
    const recentAttendancePipeline = buildRecentAttendancePipeline({
      gymIds,
      userCollection: UserModel.collection.name,
    });

    const [
      [membershipSummary = {}],
      revenueRows,
      recentPaymentRows,
      attendanceTodayRows,
      recentAttendanceRows,
    ] = await Promise.all([
      MembershipModel.aggregate(membershipPipeline),
      PaymentModel.aggregate(revenuePipeline),
      PaymentModel.aggregate(recentPaymentsPipeline),
      AttendanceModel.aggregate(todayAttendancePipeline),
      AttendanceModel.aggregate(recentAttendancePipeline),
    ]);

    const recentMembers = (membershipSummary.recentMembers ?? [])
      .map((member) => serializeRecentMember(member, gymNames));
    const recentPayments = recentPaymentRows
      .map((payment) => serializeRecentPayment(payment, gymNames));
    const recentAttendance = recentAttendanceRows
      .map((entry) => serializeRecentAttendance(entry, gymNames));
    const attendanceToday = attendanceTodayRows[0] ?? {};
    const totalAttendance = Number(attendanceToday.total ?? 0);
    const checkedOutAttendance = Number(attendanceToday.checkedOut ?? 0);

    if (
      !Number.isSafeInteger(totalAttendance)
      || totalAttendance < 0
      || !Number.isSafeInteger(checkedOutAttendance)
      || checkedOutAttendance < 0
      || checkedOutAttendance > totalAttendance
    ) {
      throw new ApiError(503, "Dashboard attendance data is invalid.");
    }

    return {
      gyms: gymChoices,
      scope,
      period: {
        startDate: getDateString(period.startDate),
        endDate: getDateString(period.endDate),
        timeZone: "UTC",
        endInclusive: true,
        revenueDateBasis: "payment.updatedAt",
      },
      summary: {
        totalMembers: getCount(membershipSummary.memberCount),
        activeMemberships: getCount(membershipSummary.activeMemberships),
        expiringMemberships: getCount(membershipSummary.expiringMemberships),
        completedRevenue: mapRevenue(revenueRows),
        attendanceToday: {
          date: getDateString(today),
          total: totalAttendance,
          checkedOut: checkedOutAttendance,
          currentlyCheckedIn: totalAttendance - checkedOutAttendance,
        },
      },
      recentMembers,
      recentPayments,
      recentAttendance,
      recentActivity: buildRecentActivity({
        members: recentMembers,
        payments: recentPayments,
        attendance: recentAttendance,
      }),
    };
  };

  return { getOverview };
};

const dashboardOverviewService = createDashboardOverviewService();

export default dashboardOverviewService;
