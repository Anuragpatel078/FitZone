import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const allowedListQueryKeys = new Set([
  "page",
  "limit",
  "startDate",
  "endDate",
  "memberId",
  "search",
]);
const allowedSummaryQueryKeys = new Set(["date", "startDate", "endDate"]);
const attendanceIdPattern = /^[a-f\d]{24}$/i;
const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;
const MAX_DATE_RANGE_DAYS = 366;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const createValidationError = (errors, message) =>
  new ApiError(400, message, errors);

const parsePositiveInteger = (value, fallback, maximum) => {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const parsedValue = Number(value);

  if (!Number.isSafeInteger(parsedValue) || parsedValue > maximum) {
    return null;
  }

  return parsedValue;
};

const parseDateOnly = (value, field, errors) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    errors.push({
      field,
      message: "Must be a valid calendar date in YYYY-MM-DD format (UTC).",
    });
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime())
    || date.toISOString().slice(0, 10) !== value
  ) {
    errors.push({
      field,
      message: "Must be a valid calendar date in YYYY-MM-DD format (UTC).",
    });
    return undefined;
  }

  return date;
};

const validateDateRange = (startDate, endDate, errors) => {
  if (!startDate || !endDate) {
    return;
  }

  if (startDate > endDate) {
    errors.push({
      field: "startDate",
      message: "Must be on or before endDate.",
    });
    return;
  }

  const rangeDays =
    (endDate.getTime() - startDate.getTime()) / DAY_IN_MILLISECONDS + 1;

  if (rangeDays > MAX_DATE_RANGE_DAYS) {
    errors.push({
      field: "endDate",
      message: `The date range cannot exceed ${MAX_DATE_RANGE_DAYS} days.`,
    });
  }
};

export const parseAttendanceId = (value) => {
  if (typeof value !== "string" || !attendanceIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "attendanceId", message: "Must be a valid MongoDB ID." }],
      "Invalid attendance ID."
    );
  }

  return value;
};

export const parseAttendanceListQuery = (query = {}) => {
  const errors = [];

  for (const key of Object.keys(query)) {
    if (!allowedListQueryKeys.has(key)) {
      errors.push({
        field: key,
        message: "This query parameter is not supported.",
      });
    }
  }

  const page = parsePositiveInteger(query.page, 1, MAX_PAGE);
  const limit = parsePositiveInteger(
    query.limit,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE
  );

  if (page === null) {
    errors.push({
      field: "page",
      message: `Must be an integer between 1 and ${MAX_PAGE}.`,
    });
  }

  if (limit === null) {
    errors.push({
      field: "limit",
      message: `Must be an integer between 1 and ${MAX_PAGE_SIZE}.`,
    });
  }

  let startDate;
  let endDate;
  const hasStartDate = query.startDate !== undefined;
  const hasEndDate = query.endDate !== undefined;

  if (hasStartDate !== hasEndDate) {
    errors.push({
      field: hasStartDate ? "endDate" : "startDate",
      message: "Both startDate and endDate are required together.",
    });
  } else if (hasStartDate) {
    startDate = parseDateOnly(query.startDate, "startDate", errors);
    endDate = parseDateOnly(query.endDate, "endDate", errors);
    validateDateRange(startDate, endDate, errors);
  }

  let memberId;

  if (query.memberId !== undefined) {
    if (
      typeof query.memberId !== "string"
      || !attendanceIdPattern.test(query.memberId)
    ) {
      errors.push({
        field: "memberId",
        message: "Must be a valid MongoDB ID.",
      });
    } else {
      memberId = query.memberId;
    }
  }

  let search;

  if (query.search !== undefined) {
    if (
      typeof query.search !== "string"
      || query.search.length > 100
      || /[\u0000-\u001f\u007f]/.test(query.search)
    ) {
      errors.push({
        field: "search",
        message: "Must be 100 characters or fewer and contain no control characters.",
      });
    } else {
      search = query.search.trim() || undefined;
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid attendance list query.");
  }

  return { page, limit, startDate, endDate, memberId, search };
};

export const parseAttendanceSummaryQuery = (query = {}) => {
  const errors = [];

  for (const key of Object.keys(query)) {
    if (!allowedSummaryQueryKeys.has(key)) {
      errors.push({
        field: key,
        message: "This query parameter is not supported.",
      });
    }
  }

  const hasDate = query.date !== undefined;
  const hasStartDate = query.startDate !== undefined;
  const hasEndDate = query.endDate !== undefined;
  let startDate;
  let endDate;

  if (hasDate && (hasStartDate || hasEndDate)) {
    errors.push({
      field: "date",
      message: "Use date or a startDate/endDate range, not both.",
    });
  } else if (hasDate) {
    startDate = parseDateOnly(query.date, "date", errors);
    endDate = startDate;
  } else if (hasStartDate && hasEndDate) {
    startDate = parseDateOnly(query.startDate, "startDate", errors);
    endDate = parseDateOnly(query.endDate, "endDate", errors);
    validateDateRange(startDate, endDate, errors);
  } else {
    errors.push({
      field: "date",
      message: "Provide date or both startDate and endDate.",
    });
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid attendance summary query.");
  }

  return { startDate, endDate };
};

export const parseManualCheckIn = (body) => {
  const requestBody = requireBody({ body });
  const errors = [];
  const allowedFields = new Set(["memberId", "gymId"]);

  for (const field of Object.keys(requestBody)) {
    if (!allowedFields.has(field)) {
      errors.push({
        field,
        message: "This check-in field cannot be supplied by the client.",
      });
    }
  }

  let memberId;
  let gymId;

  if (
    typeof requestBody.memberId !== "string"
    || !attendanceIdPattern.test(requestBody.memberId)
  ) {
    errors.push({
      field: "memberId",
      message: "Must be a valid MongoDB ID.",
    });
  } else {
    memberId = requestBody.memberId;
  }

  if (requestBody.gymId !== undefined) {
    if (
      typeof requestBody.gymId !== "string"
      || !attendanceIdPattern.test(requestBody.gymId)
    ) {
      errors.push({
        field: "gymId",
        message: "Must be a valid MongoDB ID.",
      });
    } else {
      gymId = requestBody.gymId;
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid manual check-in request.");
  }

  return { memberId, gymId };
};

export const validateAttendanceListQuery = (req, res, next) => {
  try {
    req.attendanceListQuery = parseAttendanceListQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateAttendanceSummaryQuery = (req, res, next) => {
  try {
    req.attendanceSummaryQuery = parseAttendanceSummaryQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateAttendanceIdParam = (req, res, next) => {
  try {
    req.attendanceId = parseAttendanceId(req.params.attendanceId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateManualCheckIn = (req, res, next) => {
  try {
    req.manualCheckIn = parseManualCheckIn(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
