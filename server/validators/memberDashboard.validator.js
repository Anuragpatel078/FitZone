import ApiError from "../utils/ApiError.js";

const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;
const MAX_DATE_RANGE_DAYS = 366;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const allowedPaginationKeys = new Set(["page", "limit"]);
const allowedAttendanceKeys = new Set([
  "page",
  "limit",
  "startDate",
  "endDate",
]);
const allowedOverviewKeys = new Set();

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

const parsePagination = (query, allowedKeys, message) => {
  const errors = [];

  for (const key of Object.keys(query)) {
    if (!allowedKeys.has(key)) {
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

  return { errors, page, limit, message };
};

const parseUtcDate = (value, field, errors) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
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

const finishPagination = ({ errors, page, limit, message }) => {
  if (errors.length > 0) {
    throw createValidationError(errors, message);
  }

  return { page, limit };
};

export const parseMemberPaymentsQuery = (query = {}) => {
  const pagination = parsePagination(
    query,
    allowedPaginationKeys,
    "Invalid member payment history query."
  );

  return finishPagination(pagination);
};

export const parseMemberOverviewQuery = (query = {}) => {
  const unsupportedKeys = Object.keys(query).filter(
    (key) => !allowedOverviewKeys.has(key)
  );

  if (unsupportedKeys.length > 0) {
    throw createValidationError(
      unsupportedKeys.map((field) => ({
        field,
        message: "This query parameter is not supported.",
      })),
      "Invalid member dashboard query."
    );
  }

  return {};
};

export const parseMemberNotificationsQuery = (query = {}) => {
  const pagination = parsePagination(
    query,
    allowedPaginationKeys,
    "Invalid member notifications query."
  );

  return finishPagination(pagination);
};

export const parseMemberAttendanceQuery = (query = {}) => {
  const pagination = parsePagination(
    query,
    allowedAttendanceKeys,
    "Invalid member attendance query."
  );
  const errors = pagination.errors;
  const hasStartDate = query.startDate !== undefined;
  const hasEndDate = query.endDate !== undefined;
  let startDate;
  let endDate;

  if (hasStartDate !== hasEndDate) {
    errors.push({
      field: hasStartDate ? "endDate" : "startDate",
      message: "Both startDate and endDate are required together.",
    });
  } else if (hasStartDate) {
    startDate = parseUtcDate(query.startDate, "startDate", errors);
    endDate = parseUtcDate(query.endDate, "endDate", errors);

    if (startDate && endDate) {
      if (startDate > endDate) {
        errors.push({
          field: "startDate",
          message: "Must be on or before endDate.",
        });
      } else {
        const rangeDays =
          (endDate.getTime() - startDate.getTime())
          / DAY_IN_MILLISECONDS
          + 1;

        if (rangeDays > MAX_DATE_RANGE_DAYS) {
          errors.push({
            field: "endDate",
            message: `The date range cannot exceed ${MAX_DATE_RANGE_DAYS} days.`,
          });
        }
      }
    }
  }

  const result = finishPagination({
    ...pagination,
    errors,
    message: "Invalid member attendance query.",
  });

  return { ...result, startDate, endDate };
};

export const validateMemberPaymentsQuery = (req, res, next) => {
  try {
    req.memberPaymentsQuery = parseMemberPaymentsQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMemberOverviewQuery = (req, res, next) => {
  try {
    req.memberOverviewQuery = parseMemberOverviewQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMemberAttendanceQuery = (req, res, next) => {
  try {
    req.memberAttendanceQuery = parseMemberAttendanceQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMemberNotificationsQuery = (req, res, next) => {
  try {
    req.memberNotificationsQuery = parseMemberNotificationsQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};
