import ApiError from "../utils/ApiError.js";

const allowedListQueryKeys = new Set([
  "page",
  "limit",
  "search",
  "membershipStatus",
  "membershipPlanId",
]);
const membershipStatuses = new Set([
  "active",
  "pending",
  "expired",
  "upcoming",
  "cancelled",
]);
const mongoIdPattern = /^[a-f\d]{24}$/i;
const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;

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

export const parseMembershipListQuery = (query = {}) => {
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

  let search;

  if (query.search !== undefined) {
    if (typeof query.search !== "string") {
      errors.push({
        field: "search",
        message: "Must be a string.",
      });
    } else {
      search = query.search.trim();

      if (search.length > 100) {
        errors.push({
          field: "search",
          message: "Must be 100 characters or fewer.",
        });
      } else if (!search) {
        search = undefined;
      }
    }
  }

  let membershipStatus;

  if (query.membershipStatus !== undefined) {
    if (typeof query.membershipStatus !== "string") {
      errors.push({
        field: "membershipStatus",
        message: "Must be a single valid membership status.",
      });
    } else {
      const normalizedStatus = query.membershipStatus.trim().toLowerCase();

      if (normalizedStatus !== "all") {
        if (!membershipStatuses.has(normalizedStatus)) {
          errors.push({
            field: "membershipStatus",
            message: "Contains an unsupported membership status.",
          });
        } else {
          membershipStatus = normalizedStatus;
        }
      }
    }
  }

  let membershipPlanId;

  if (query.membershipPlanId !== undefined) {
    if (
      typeof query.membershipPlanId !== "string" ||
      !mongoIdPattern.test(query.membershipPlanId)
    ) {
      errors.push({
        field: "membershipPlanId",
        message: "Must be a valid MongoDB ID.",
      });
    } else {
      membershipPlanId = query.membershipPlanId;
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid membership list query.");
  }

  return {
    page,
    limit,
    search,
    membershipStatus,
    membershipPlanId,
  };
};

export const parseMembershipId = (value) => {
  if (typeof value !== "string" || !mongoIdPattern.test(value)) {
    throw createValidationError(
      [{
        field: "membershipId",
        message: "Must be a valid MongoDB ID.",
      }],
      "Invalid membership ID."
    );
  }

  return value;
};

export const validateMembershipListQuery = (req, res, next) => {
  try {
    req.membershipListQuery = parseMembershipListQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMembershipIdParam = (req, res, next) => {
  try {
    req.membershipId = parseMembershipId(req.params.membershipId);
    next();
  } catch (error) {
    next(error);
  }
};
