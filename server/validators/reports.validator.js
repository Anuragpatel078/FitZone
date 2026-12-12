import ApiError from "../utils/ApiError.js";

const allowedQueryKeys = new Set(["startDate", "endDate"]);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 366;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const createValidationError = (errors) =>
  new ApiError(400, "Invalid reports date range.", errors);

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

export const parseReportsQuery = (query = {}) => {
  const errors = [];

  for (const key of Object.keys(query)) {
    if (!allowedQueryKeys.has(key)) {
      errors.push({
        field: key,
        message: "This query parameter is not supported.",
      });
    }
  }

  if (query.startDate === undefined || query.endDate === undefined) {
    errors.push({
      field: query.startDate === undefined ? "startDate" : "endDate",
      message: "Both startDate and endDate are required.",
    });
  }

  const startDate = parseUtcDate(query.startDate, "startDate", errors);
  const endDate = parseUtcDate(query.endDate, "endDate", errors);

  if (startDate && endDate) {
    if (startDate > endDate) {
      errors.push({
        field: "startDate",
        message: "Must be on or before endDate.",
      });
    } else {
      const rangeDays =
        (endDate.getTime() - startDate.getTime()) / DAY_IN_MILLISECONDS + 1;

      if (rangeDays > MAX_RANGE_DAYS) {
        errors.push({
          field: "endDate",
          message: `The date range cannot exceed ${MAX_RANGE_DAYS} days.`,
        });
      }
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors);
  }

  return { startDate, endDate };
};

export const validateReportsQuery = (req, res, next) => {
  try {
    req.reportsQuery = parseReportsQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};
