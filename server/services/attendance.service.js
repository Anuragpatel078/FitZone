import { activeMembershipAt } from "../utils/membershipStatus.js";
import Attendance from "../models/Attendance.js";
import Gym from "../models/Gym.js";
import Membership from "../models/Membership.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import notificationService from "./notification.service.js";

const SAFE_ATTENDANCE_PROJECTION =
  "user gym checkIn checkOut attendanceDate method createdAt updatedAt";
const SAFE_MEMBER_PROJECTION = "_id name email phone profileImage isActive";
const ATTENDANCE_SORT = {
  attendanceDate: -1,
  checkIn: -1,
  _id: -1,
};
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getUtcDayStart = (value) => {
  const date = new Date(value);

  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
};

const getDateString = (value) => new Date(value).toISOString().slice(0, 10);

const getEndExclusive = (endDate) =>
  new Date(endDate.getTime() + DAY_IN_MILLISECONDS);

const serializeMember = (member) => {
  if (!member) {
    return null;
  }

  return {
    id: String(member._id),
    name: member.name,
    email: member.email,
    phone: member.phone ?? null,
    profileImage: member.profileImage ?? null,
  };
};

const serializeAttendance = (attendance, member) => ({
  id: String(attendance._id),
  member: serializeMember(member),
  gymId: String(attendance.gym),
  checkIn: attendance.checkIn,
  checkOut: attendance.checkOut ?? null,
  attendanceDate: attendance.attendanceDate,
  method: attendance.method,
  createdAt: attendance.createdAt,
  updatedAt: attendance.updatedAt,
});

const translateDuplicateCheckIn = (error) => {
  if (error?.code === 11000) {
    throw new ApiError(
      409,
      "This member already has an attendance record for this gym and UTC day."
    );
  }

  throw error;
};

export const createAttendanceService = ({
  AttendanceModel = Attendance,
  GymModel = Gym,
  MembershipModel = Membership,
  UserModel = User,
  now = () => new Date(),
} = {}) => {
  const getOwnedGyms = async (ownerId) => {
    if (!ownerId) {
      throw new ApiError(401, "Authentication required.");
    }

    return GymModel.find({ owner: ownerId })
      .select("_id name")
      .lean();
  };

  const listOwnedGyms = async (ownerId) => {
    const gyms = await getOwnedGyms(ownerId);

    return {
      gyms: gyms.map((gym) => ({
        id: String(gym._id),
        name: gym.name,
      })),
    };
  };

  const getOwnedGymIds = async (ownerId) => {
    const gyms = await getOwnedGyms(ownerId);
    return gyms.map((gym) => gym._id);
  };

  const getMemberMap = async (memberIds) => {
    const uniqueMemberIds = [
      ...new Map(memberIds.map((id) => [String(id), id])).values(),
    ];

    if (uniqueMemberIds.length === 0) {
      return new Map();
    }

    const members = await UserModel.find({
      _id: { $in: uniqueMemberIds },
      role: "user",
    })
      .select(SAFE_MEMBER_PROJECTION)
      .lean();

    return new Map(
      members.map((member) => [String(member._id), member])
    );
  };

  const getAttendanceMember = async (memberId) => UserModel.findOne({
    _id: memberId,
    role: "user",
  })
    .select(SAFE_MEMBER_PROJECTION)
    .lean();

  const listAttendance = async (ownerId, filters) => {
    const gymIds = await getOwnedGymIds(ownerId);
    const pagination = {
      page: filters.page,
      limit: filters.limit,
      total: 0,
      totalPages: 0,
    };

    if (gymIds.length === 0) {
      return { attendance: [], pagination };
    }

    const query = { gym: { $in: gymIds } };
    const memberFilters = [];

    if (filters.memberId) {
      memberFilters.push({ user: filters.memberId });
    }

    if (filters.search) {
      const safeSearch = escapeRegex(filters.search);
      const searchConditions = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { phone: { $regex: safeSearch, $options: "i" } },
      ];

      if (/^[a-f\d]{24}$/i.test(filters.search)) {
        searchConditions.push({ _id: filters.search });
      }

      const matchingMembers = await UserModel.find({
        role: "user",
        $or: searchConditions,
      })
        .select("_id")
        .lean();
      const matchingMemberIds = matchingMembers.map((member) => member._id);

      if (matchingMemberIds.length === 0) {
        return { attendance: [], pagination };
      }

      memberFilters.push({ user: { $in: matchingMemberIds } });
    }

    if (memberFilters.length === 1) {
      Object.assign(query, memberFilters[0]);
    } else if (memberFilters.length > 1) {
      query.$and = memberFilters;
    }

    if (filters.startDate && filters.endDate) {
      query.attendanceDate = {
        $gte: filters.startDate,
        $lt: getEndExclusive(filters.endDate),
      };
    }

    const [total, attendance] = await Promise.all([
      AttendanceModel.countDocuments(query),
      AttendanceModel.find(query)
        .select(SAFE_ATTENDANCE_PROJECTION)
        .sort(ATTENDANCE_SORT)
        .skip((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .lean(),
    ]);
    const membersById = await getMemberMap(
      attendance.map((entry) => entry.user)
    );

    return {
      attendance: attendance.map((entry) =>
        serializeAttendance(
          entry,
          membersById.get(String(entry.user))
        )
      ),
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  };

  const getAttendanceDetails = async (ownerId, attendanceId) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(404, "Attendance record not found.");
    }

    const attendance = await AttendanceModel.findOne({
      _id: attendanceId,
      gym: { $in: gymIds },
    })
      .select(SAFE_ATTENDANCE_PROJECTION)
      .lean();

    if (!attendance) {
      throw new ApiError(404, "Attendance record not found.");
    }

    const member = await getAttendanceMember(attendance.user);

    return { attendance: serializeAttendance(attendance, member) };
  };

  const getAttendanceSummary = async (ownerId, dateRange) => {
    const gymIds = await getOwnedGymIds(ownerId);
    const { startDate, endDate } = dateRange;
    const startDateString = getDateString(startDate);
    const endDateString = getDateString(endDate);
    const rows = gymIds.length === 0
      ? []
      : await AttendanceModel.aggregate([
          {
            $match: {
              gym: { $in: gymIds },
              attendanceDate: {
                $gte: startDate,
                $lt: getEndExclusive(endDate),
              },
            },
          },
          {
            $group: {
              _id: "$attendanceDate",
              total: { $sum: 1 },
              checkedOut: {
                $sum: {
                  $cond: [
                    { $ifNull: ["$checkOut", false] },
                    1,
                    0,
                  ],
                },
              },
              currentlyCheckedIn: {
                $sum: {
                  $cond: [
                    { $ifNull: ["$checkOut", false] },
                    0,
                    1,
                  ],
                },
              },
            },
          },
        ]);
    const rowsByDate = new Map(
      rows.map((row) => [getDateString(row._id), row])
    );
    const daily = [];

    for (
      let timestamp = startDate.getTime();
      timestamp <= endDate.getTime();
      timestamp += DAY_IN_MILLISECONDS
    ) {
      const date = getDateString(timestamp);
      const row = rowsByDate.get(date);

      daily.push({
        date,
        total: row?.total ?? 0,
        checkedOut: row?.checkedOut ?? 0,
        currentlyCheckedIn: row?.currentlyCheckedIn ?? 0,
      });
    }

    return {
      startDate: startDateString,
      endDate: endDateString,
      total: daily.reduce((total, day) => total + day.total, 0),
      checkedOut: daily.reduce((total, day) => total + day.checkedOut, 0),
      currentlyCheckedIn: daily.reduce(
        (total, day) => total + day.currentlyCheckedIn,
        0
      ),
      daily,
    };
  };

  const resolveCheckInGym = async (ownerId, requestedGymId) => {
    const gyms = await getOwnedGyms(ownerId);

    if (gyms.length === 0) {
      throw new ApiError(409, "Create a gym before recording attendance.");
    }

    if (requestedGymId) {
      const gym = gyms.find(
        (ownedGym) => String(ownedGym._id) === requestedGymId
      );

      if (!gym) {
        throw new ApiError(404, "Gym not found.");
      }

      return gym._id;
    }

    if (gyms.length !== 1) {
      throw new ApiError(
        409,
        "Select one of your gyms to record attendance."
      );
    }

    return gyms[0]._id;
  };

  const checkInMember = async (ownerId, { memberId, gymId }) => {
    const gym = await resolveCheckInGym(ownerId, gymId);
    const member = await getAttendanceMember(memberId);

    if (!member || member.isActive === false) {
      throw new ApiError(404, "Member not found.");
    }

    const checkInAt = new Date(now());

    if (Number.isNaN(checkInAt.getTime())) {
      throw new ApiError(500, "Unable to determine the check-in time.");
    }

    const activeMembership = await MembershipModel.exists({
      user: memberId,
      gym,
      ...activeMembershipAt(checkInAt),
    });

    if (!activeMembership) {
      throw new ApiError(
        409,
        "The member does not have a current active membership at this gym."
      );
    }

    try {
      const attendance = await AttendanceModel.create({
        user: memberId,
        gym,
        checkIn: checkInAt,
        attendanceDate: getUtcDayStart(checkInAt),
        method: "manual",
      });

      await notificationService.createPostCommit({
        user: memberId,
        gym,
        sourceKey: `attendance-checkin:${attendance._id}`,
        title: "Checked in",
        message: "You have been checked in at your gym.",
        type: "attendance",
      });
      await notificationService.createPostCommit({
        user: ownerId,
        gym,
        sourceKey: `owner-attendance-checkin:${attendance._id}`,
        title: "Member checked in",
        message: "A member has checked in at one of your gyms.",
        type: "attendance",
      });

      return {
        attendance: serializeAttendance(attendance, member),
      };
    } catch (error) {
      translateDuplicateCheckIn(error);
    }
  };

  const checkOutAttendance = async (ownerId, attendanceId) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(404, "Attendance record not found.");
    }

    const checkOutAt = new Date(now());

    if (Number.isNaN(checkOutAt.getTime())) {
      throw new ApiError(500, "Unable to determine the check-out time.");
    }

    // The atomic predicate enforces checkOut > checkIn without query-validator document context.
    const attendance = await AttendanceModel.findOneAndUpdate(
      {
        _id: attendanceId,
        gym: { $in: gymIds },
        checkIn: { $lt: checkOutAt },
        $or: [
          { checkOut: { $exists: false } },
          { checkOut: null },
        ],
      },
      { $set: { checkOut: checkOutAt } },
      { returnDocument: "after" }
    )
      .select(SAFE_ATTENDANCE_PROJECTION)
      .lean();

    if (attendance) {
      const member = await getAttendanceMember(attendance.user);
      return { attendance: serializeAttendance(attendance, member) };
    }

    const existingAttendance = await AttendanceModel.findOne({
      _id: attendanceId,
      gym: { $in: gymIds },
    })
      .select(SAFE_ATTENDANCE_PROJECTION)
      .lean();

    if (!existingAttendance) {
      throw new ApiError(404, "Attendance record not found.");
    }

    if (existingAttendance.checkOut) {
      throw new ApiError(
        409,
        "A check-out time has already been recorded for this attendance."
      );
    }

    if (existingAttendance.checkIn >= checkOutAt) {
      throw new ApiError(
        409,
        "Check-out must be later than the recorded check-in."
      );
    }

    throw new ApiError(
      409,
      "Attendance could not be checked out. Refresh and try again."
    );
  };

  return {
    listOwnedGyms,
    listAttendance,
    getAttendanceDetails,
    getAttendanceSummary,
    checkInMember,
    checkOutAttendance,
  };
};

const attendanceService = createAttendanceService();

export default attendanceService;
