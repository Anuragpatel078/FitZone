import Attendance from "../models/Attendance.js";
import Gym from "../models/Gym.js";
import Invoice from "../models/Invoice.js";
import Membership from "../models/Membership.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Notification from "../models/Notification.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

const PROFILE_PROJECTION = "name email phone profileImage";
const MEMBERSHIP_PROJECTION =
  "_id user gym membershipPlan startDate endDate status createdAt updatedAt";
const PAYMENT_PROJECTION =
  "_id user membership amount currency status createdAt updatedAt";
const ATTENDANCE_PROJECTION =
  "_id user gym checkIn checkOut attendanceDate method createdAt";
const INVOICE_PROJECTION =
  "user payment invoiceNumber amount tax total issuedAt";
const NOTIFICATION_PROJECTION =
  "_id title message type isRead createdAt";
const MEMBERSHIP_HISTORY_LIMIT = 6;
const RECENT_NOTIFICATION_LIMIT = 5;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const getEndExclusive = (endDate) =>
  new Date(endDate.getTime() + DAY_IN_MILLISECONDS);

const serializePlan = (plan) => plan
  ? {
    id: String(plan._id),
    name: plan.name,
    durationDays: plan.duration,
  }
  : null;

const getEffectiveMembershipStatus = (membership, now) => {
  if (membership.status !== "active") {
    return membership.status;
  }

  if (membership.startDate > now) {
    return "upcoming";
  }

  if (membership.endDate <= now) {
    return "expired";
  }

  return "active";
};

const serializeMembership = (membership, plan, now) => {
  const status = getEffectiveMembershipStatus(membership, now);
  const expiresInDays = status === "active"
    ? Math.max(
      0,
      Math.ceil((membership.endDate.getTime() - now.getTime())
        / DAY_IN_MILLISECONDS)
    )
    : null;

  return {
    id: String(membership._id),
    status,
    startDate: membership.startDate,
    endDate: membership.endDate,
    expiresInDays,
    plan: serializePlan(plan),
    createdAt: membership.createdAt,
  };
};

const serializeInvoice = (invoice) => invoice
  ? {
    invoiceNumber: invoice.invoiceNumber,
    amount: invoice.amount,
    tax: invoice.tax,
    total: invoice.total,
    issuedAt: invoice.issuedAt,
  }
  : null;

const serializePayment = (payment, invoice) => ({
  id: String(payment._id),
  membershipId: String(payment.membership),
  amount: payment.amount,
  currency: payment.currency,
  status: payment.status,
  createdAt: payment.createdAt,
  updatedAt: payment.updatedAt,
  invoice: serializeInvoice(invoice),
});

const serializeAttendance = (attendance, gymNames) => ({
  id: String(attendance._id),
  gymId: String(attendance.gym),
  gymName: gymNames.get(String(attendance.gym)) ?? null,
  checkIn: attendance.checkIn,
  checkOut: attendance.checkOut ?? null,
  attendanceDate: attendance.attendanceDate,
  method: attendance.method,
  createdAt: attendance.createdAt,
});

const serializeNotification = (notification) => ({
  id: String(notification._id),
  title: notification.title,
  message: notification.message,
  type: notification.type,
  isRead: notification.isRead,
  createdAt: notification.createdAt,
});

const createPagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

export const createMemberDashboardService = ({
  AttendanceModel = Attendance,
  GymModel = Gym,
  InvoiceModel = Invoice,
  MembershipModel = Membership,
  MembershipPlanModel = MembershipPlan,
  NotificationModel = Notification,
  PaymentModel = Payment,
  UserModel = User,
  now = () => new Date(),
} = {}) => {
  const requireMemberId = (memberId) => {
    if (!memberId) {
      throw new ApiError(401, "Authentication required.");
    }

    return memberId;
  };

  const getOverview = async (memberId) => {
    const authenticatedMemberId = requireMemberId(memberId);
    const currentTime = new Date(now());

    if (Number.isNaN(currentTime.getTime())) {
      throw new ApiError(500, "Unable to determine dashboard information.");
    }

    const [
      member,
      currentMembership,
      membershipHistory,
      unreadNotificationCount,
      recentNotifications,
    ] = await Promise.all([
      UserModel.findById(authenticatedMemberId)
        .select(PROFILE_PROJECTION)
        .lean(),
      MembershipModel.findOne({
        user: authenticatedMemberId,
        status: "active",
        startDate: { $lte: currentTime },
        endDate: { $gt: currentTime },
      })
        .select(MEMBERSHIP_PROJECTION)
        .sort({ startDate: -1, createdAt: -1, _id: -1 })
        .lean(),
      MembershipModel.find({ user: authenticatedMemberId })
        .select(MEMBERSHIP_PROJECTION)
        .sort({ startDate: -1, createdAt: -1, _id: -1 })
        .limit(MEMBERSHIP_HISTORY_LIMIT)
        .lean(),
      NotificationModel.countDocuments({
        user: authenticatedMemberId,
        isRead: false,
      }),
      NotificationModel.find({ user: authenticatedMemberId })
        .select(NOTIFICATION_PROJECTION)
        .sort({ createdAt: -1, _id: -1 })
        .limit(RECENT_NOTIFICATION_LIMIT)
        .lean(),
    ]);

    if (!member) {
      throw new ApiError(401, "Authentication required.");
    }

    const memberships = [
      ...(currentMembership ? [currentMembership] : []),
      ...membershipHistory,
    ];
    const planFilters = [
      ...new Map(
        memberships
          .filter((membership) =>
            membership.membershipPlan && membership.gym
          )
          .map((membership) => [
            `${String(membership.membershipPlan)}:${String(membership.gym)}`,
            {
              _id: membership.membershipPlan,
              gym: membership.gym,
            },
          ])
      ).values(),
    ];
    const plans = planFilters.length > 0
      ? await MembershipPlanModel.find({ $or: planFilters })
          .select("_id gym name duration")
          .lean()
      : [];
    const planByMembership = new Map(
      plans.map((plan) => [
        `${String(plan._id)}:${String(plan.gym)}`,
        plan,
      ])
    );
    const currentMembershipId = currentMembership
      ? String(currentMembership._id)
      : null;
    const previousMemberships = membershipHistory
      .filter((membership) =>
        membership.status !== "pending"
        && String(membership._id) !== currentMembershipId
      )
      .slice(0, MEMBERSHIP_HISTORY_LIMIT - 1)
      .map((membership) => serializeMembership(
        membership,
        planByMembership.get(
          `${String(membership.membershipPlan)}:${String(membership.gym)}`
        ),
        currentTime
      ));

    return {
      profile: {
        id: String(member._id),
        name: member.name,
        email: member.email,
        phone: member.phone ?? null,
        profileImage: member.profileImage ?? null,
      },
      membership: {
        current: currentMembership
          ? serializeMembership(
            currentMembership,
            planByMembership.get(
              `${String(currentMembership.membershipPlan)}:${String(currentMembership.gym)}`
            ),
            currentTime
          )
          : null,
        previous: previousMemberships,
      },
      notifications: {
        unreadCount: unreadNotificationCount,
        recent: recentNotifications.map(serializeNotification),
      },
    };
  };

  const listPayments = async (memberId, { page, limit }) => {
    const authenticatedMemberId = requireMemberId(memberId);
    const paymentFilter = { user: authenticatedMemberId };
    const [total, payments] = await Promise.all([
      PaymentModel.countDocuments(paymentFilter),
      PaymentModel.find(paymentFilter)
        .select(PAYMENT_PROJECTION)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    const paymentIds = payments.map((payment) => payment._id);
    const invoices = paymentIds.length > 0
      ? await InvoiceModel.find({
        user: authenticatedMemberId,
        payment: { $in: paymentIds },
      })
        .select(INVOICE_PROJECTION)
        .lean()
      : [];
    const invoiceByPayment = new Map(
      invoices.map((invoice) => [String(invoice.payment), invoice])
    );

    return {
      payments: payments.map((payment) =>
        serializePayment(
          payment,
          invoiceByPayment.get(String(payment._id))
        )
      ),
      pagination: createPagination(page, limit, total),
    };
  };

  const listAttendance = async (
    memberId,
    { page, limit, startDate, endDate }
  ) => {
    const authenticatedMemberId = requireMemberId(memberId);
    const attendanceFilter = { user: authenticatedMemberId };

    if (startDate && endDate) {
      attendanceFilter.attendanceDate = {
        $gte: startDate,
        $lt: getEndExclusive(endDate),
      };
    }

    const [total, attendance] = await Promise.all([
      AttendanceModel.countDocuments(attendanceFilter),
      AttendanceModel.find(attendanceFilter)
        .select(ATTENDANCE_PROJECTION)
        .sort({ attendanceDate: -1, checkIn: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    const gymIds = [
      ...new Map(
        attendance.map((entry) => [String(entry.gym), entry.gym])
      ).values(),
    ];
    const gyms = gymIds.length > 0
      ? await GymModel.find({ _id: { $in: gymIds } })
          .select("_id name")
          .lean()
      : [];
    const gymNames = new Map(
      gyms.map((gym) => [String(gym._id), gym.name])
    );

    return {
      attendance: attendance.map((entry) =>
        serializeAttendance(entry, gymNames)
      ),
      pagination: createPagination(page, limit, total),
      ...(startDate && endDate
        ? {
          dateRange: {
            startDate: startDate.toISOString().slice(0, 10),
            endDate: endDate.toISOString().slice(0, 10),
            timeZone: "UTC",
            endInclusive: true,
          },
        }
        : {}),
    };
  };

  const listNotifications = async (memberId, { page, limit }) => {
    const authenticatedMemberId = requireMemberId(memberId);
    const notificationFilter = { user: authenticatedMemberId };
    const [total, notifications] = await Promise.all([
      NotificationModel.countDocuments(notificationFilter),
      NotificationModel.find(notificationFilter)
        .select(NOTIFICATION_PROJECTION)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return {
      notifications: notifications.map(serializeNotification),
      pagination: createPagination(page, limit, total),
    };
  };

  return {
    getOverview,
    listPayments,
    listAttendance,
    listNotifications,
  };
};

const memberDashboardService = createMemberDashboardService();

export default memberDashboardService;
