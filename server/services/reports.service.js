import Attendance from "../models/Attendance.js";
import Gym from "../models/Gym.js";
import Membership from "../models/Membership.js";
import Payment from "../models/Payment.js";
import ApiError from "../utils/ApiError.js";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const getDateString = (value) => new Date(value).toISOString().slice(0, 10);

const getEndExclusive = (endDate) =>
  new Date(endDate.getTime() + DAY_IN_MILLISECONDS);

const getUtcDateExpression = (field) => ({
  $dateToString: {
    format: "%Y-%m-%d",
    date: field,
    timezone: "UTC",
  },
});

const roundAmount = (amount) => Math.round(amount * 100) / 100;

const buildDateRange = (startDate, endDate) => {
  const dates = [];

  for (
    let timestamp = startDate.getTime();
    timestamp <= endDate.getTime();
    timestamp += DAY_IN_MILLISECONDS
  ) {
    dates.push(getDateString(timestamp));
  }

  return dates;
};

const sum = (items, selectValue) =>
  items.reduce((total, item) => total + selectValue(item), 0);

const buildPaymentPipeline = ({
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
                { $in: ["$gym", gymIds] },
              ],
            },
          },
        },
        { $project: { _id: 1 } },
      ],
      as: "ownerMembership",
    },
  },
  { $match: { "ownerMembership.0": { $exists: true } } },
  {
    $group: {
      _id: {
        date: getUtcDateExpression("$updatedAt"),
        currency: { $toUpper: "$currency" },
      },
      amount: { $sum: "$amount" },
      paymentCount: { $sum: 1 },
    },
  },
  { $sort: { "_id.currency": 1, "_id.date": 1 } },
];

const buildMembershipPipeline = ({
  startDate,
  endExclusive,
  gymIds,
  asOf,
}) => [
  { $match: { gym: { $in: gymIds } } },
  {
    $facet: {
      activationDaily: [
        {
          $match: {
            status: "active",
            updatedAt: { $gte: startDate, $lt: endExclusive },
          },
        },
        {
          $group: {
            _id: getUtcDateExpression("$updatedAt"),
            activated: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ],
      statusSummary: [
        {
          $group: {
            _id: null,
            currentActive: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$status", "active"] },
                      { $lte: ["$startDate", asOf] },
                      { $gt: ["$endDate", asOf] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            expired: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $eq: ["$status", "expired"] },
                      {
                        $and: [
                          { $eq: ["$status", "active"] },
                          { $lte: ["$endDate", asOf] },
                        ],
                      },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ],
    },
  },
];

const buildAttendancePipeline = ({ startDate, endExclusive, gymIds }) => [
  {
    $match: {
      gym: { $in: gymIds },
      attendanceDate: { $gte: startDate, $lt: endExclusive },
    },
  },
  {
    $group: {
      _id: getUtcDateExpression("$attendanceDate"),
      visits: { $sum: 1 },
      checkedOut: {
        $sum: {
          $cond: [
            { $ifNull: ["$checkOut", false] },
            1,
            0,
          ],
        },
      },
    },
  },
  { $sort: { _id: 1 } },
];

export const createReportsService = ({
  AttendanceModel = Attendance,
  GymModel = Gym,
  MembershipModel = Membership,
  PaymentModel = Payment,
  now = () => new Date(),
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

  const getReports = async (ownerId, dateRange) => {
    const gymIds = await getOwnedGymIds(ownerId);
    const { startDate, endDate } = dateRange;
    const endExclusive = getEndExclusive(endDate);
    const dates = buildDateRange(startDate, endDate);
    const asOf = new Date(now());

    if (Number.isNaN(asOf.getTime())) {
      throw new ApiError(500, "Unable to determine the report calculation time.");
    }

    let paymentRows = [];
    let membershipResult = {};
    let attendanceRows = [];

    if (gymIds.length > 0) {
      const paymentPipeline = buildPaymentPipeline({
        startDate,
        endExclusive,
        gymIds,
        membershipCollection: MembershipModel.collection.name,
      });
      const membershipPipeline = buildMembershipPipeline({
        startDate,
        endExclusive,
        gymIds,
        asOf,
      });
      const attendancePipeline = buildAttendancePipeline({
        startDate,
        endExclusive,
        gymIds,
      });

      [paymentRows, [membershipResult = {}], attendanceRows] =
        await Promise.all([
          PaymentModel.aggregate(paymentPipeline),
          MembershipModel.aggregate(membershipPipeline),
          AttendanceModel.aggregate(attendancePipeline),
        ]);
    }

    const currencyRows = new Map();

    paymentRows.forEach((row) => {
      const currency = row._id?.currency;

      if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) {
        throw new ApiError(
          503,
          "Report data contains an invalid payment currency."
        );
      }

      const amount = Number(row.amount);
      const paymentCount = Number(row.paymentCount);

      if (
        !Number.isFinite(amount)
        || amount < 0
        || !Number.isSafeInteger(paymentCount)
        || paymentCount < 0
      ) {
        throw new ApiError(503, "Report data could not be calculated safely.");
      }

      const current = currencyRows.get(currency) ?? {
        currency,
        amount: 0,
        paymentCount: 0,
        dailyRows: new Map(),
      };
      current.amount += amount;
      current.paymentCount += paymentCount;
      current.dailyRows.set(row._id.date, {
        amount,
        paymentCount,
      });
      currencyRows.set(currency, current);
    });

    const currencies = [...currencyRows.values()]
      .sort((left, right) => left.currency.localeCompare(right.currency))
      .map((currency) => ({
        currency: currency.currency,
        amount: roundAmount(currency.amount),
        paymentCount: currency.paymentCount,
        daily: dates.map((date) => ({
          date,
          amount: roundAmount(currency.dailyRows.get(date)?.amount ?? 0),
          paymentCount: currency.dailyRows.get(date)?.paymentCount ?? 0,
        })),
      }));
    const membershipSummary = membershipResult.statusSummary?.[0] ?? {};
    const activationRows = new Map(
      (membershipResult.activationDaily ?? [])
        .map((row) => [row._id, row.activated])
    );
    const attendanceByDate = new Map(
      attendanceRows.map((row) => [row._id, row])
    );
    const dailyActivations = dates.map((date) => ({
      date,
      activated: activationRows.get(date) ?? 0,
    }));
    const dailyAttendance = dates.map((date) => {
      const row = attendanceByDate.get(date);
      const visits = row?.visits ?? 0;
      const checkedOut = row?.checkedOut ?? 0;

      return {
        date,
        visits,
        checkedOut,
        withoutCheckout: visits - checkedOut,
      };
    });

    return {
      period: {
        startDate: getDateString(startDate),
        endDate: getDateString(endDate),
        timeZone: "UTC",
        endInclusive: true,
      },
      revenue: {
        dateBasis: "payment.updatedAt",
        paymentCount: sum(currencies, (currency) => currency.paymentCount),
        currencies,
      },
      memberships: {
        activationDateBasis: "membership.updatedAt",
        activated: sum(dailyActivations, (day) => day.activated),
        currentActive: membershipSummary.currentActive ?? 0,
        expired: membershipSummary.expired ?? 0,
        daily: dailyActivations,
      },
      attendance: {
        visits: sum(dailyAttendance, (day) => day.visits),
        checkedOut: sum(dailyAttendance, (day) => day.checkedOut),
        daily: dailyAttendance,
      },
    };
  };

  return { getReports };
};

const reportsService = createReportsService();

export default reportsService;
