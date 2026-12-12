import ApiError from "../utils/ApiError.js";

const allowedQueryKeys = new Set(["gymId", "startDate", "endDate"]);
const objectIdPattern = /^[a-f\d]{24}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const maxRangeDays = 366;
const dayInMilliseconds = 24 * 60 * 60 * 1000;

const createValidationError = (errors) =>
  new ApiError(400, "Invalid dashboard overview query.", errors);

const parseUtcDate = (value, field, errors) => {
  if (typeof value !== "string" || !datePattern.test(value)) {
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

export const parseDashboardQuery = (query = {}) => {
  const errors = [];

  for (const key of Object.keys(query)) {
    if (!allowedQueryKeys.has(key)) {
      errors.push({
        field: key,
        message: "This query parameter is not supported.",
      });
    }
  }

  let gymId;

  if (query.gymId !== undefined) {
    if (
      typeof query.gymId !== "string"
      || !objectIdPattern.test(query.gymId)
    ) {
      errors.push({
        field: "gymId",
        message: "Must be a valid gym ID.",
      });
    } else {
      gymId = query.gymId;
    }
  }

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
          (endDate.getTime() - startDate.getTime()) / dayInMilliseconds + 1;

        if (rangeDays > maxRangeDays) {
          errors.push({
            field: "endDate",
            message: `The date range cannot exceed ${maxRangeDays} days.`,
          });
        }
      }
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors);
  }

  return { gymId, startDate, endDate };
};

export const validateDashboardQuery = (req, res, next) => {
  try {
    req.dashboardQuery = parseDashboardQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};
