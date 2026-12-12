import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import attendanceService from "../services/attendance.service.js";

export const listAttendanceGyms = asyncHandler(async (req, res) => {
  const data = await attendanceService.listOwnedGyms(req.user.id);

  res.status(200).json(
    new ApiResponse(200, data, "Attendance gyms retrieved successfully.")
  );
});

export const listAttendance = asyncHandler(async (req, res) => {
  const data = await attendanceService.listAttendance(
    req.user.id,
    req.attendanceListQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Attendance records retrieved successfully.")
  );
});

export const getAttendanceDetails = asyncHandler(async (req, res) => {
  const data = await attendanceService.getAttendanceDetails(
    req.user.id,
    req.attendanceId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Attendance record retrieved successfully.")
  );
});

export const getAttendanceSummary = asyncHandler(async (req, res) => {
  const data = await attendanceService.getAttendanceSummary(
    req.user.id,
    req.attendanceSummaryQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Attendance summary retrieved successfully.")
  );
});

export const checkInMember = asyncHandler(async (req, res) => {
  const data = await attendanceService.checkInMember(
    req.user.id,
    req.manualCheckIn
  );

  res.status(201).json(
    new ApiResponse(201, data, "Member checked in successfully.")
  );
});

export const checkOutAttendance = asyncHandler(async (req, res) => {
  const data = await attendanceService.checkOutAttendance(
    req.user.id,
    req.attendanceId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Attendance check-out recorded successfully.")
  );
});
