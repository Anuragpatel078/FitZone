import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const allowedListQueryKeys = new Set([
  "page",
  "limit",
  "search",
  "membershipStatus",
  "accountStatus",
  "membershipPlanId",
]);
const membershipStatuses = new Set([
  "active",
  "pending",
  "expired",
  "upcoming",
  "cancelled",
]);
const accountStatuses = new Set(["active", "inactive"]);
const memberIdPattern = /^[a-f\d]{24}$/i;
const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;

const createValidationError = (errors, message) =>
  new ApiError(400, message, errors);

const parsePositiveInteger = (value, fallback, maximum) => {
  if (value === undefined) {
    return fallback;
  }

  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    return null;
  }

  const parsedValue = Number(value);

  if (
    !Number.isSafeInteger(parsedValue) ||
    parsedValue > maximum
  ) {
    return null;
  }

  return parsedValue;
};

const parseEnumFilter = (value, allowedValues, field, errors) => {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    errors.push({
      field,
      message: "Must be a single valid filter value.",
    });
    return undefined;
  }

  const normalizedValue = value.trim().toLowerCase();

  if (normalizedValue === "all") {
    return undefined;
  }

  if (!allowedValues.has(normalizedValue)) {
    errors.push({
      field,
      message: "Contains an unsupported filter value.",
    });
    return undefined;
  }

  return normalizedValue;
};

export const parseMemberListQuery = (query = {}) => {
  const errors = [];

  for (const key of Object.keys(query)) {
    if (!allowedListQueryKeys.has(key)) {
      errors.push({
        field: key,
        message: "This query parameter is not supported.",
      });
    }
  }

  const page = parsePositiveInteger(
    query.page,
    1,
    MAX_PAGE
  );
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

  const membershipStatus = parseEnumFilter(
    query.membershipStatus,
    membershipStatuses,
    "membershipStatus",
    errors
  );
  const accountStatus = parseEnumFilter(
    query.accountStatus,
    accountStatuses,
    "accountStatus",
    errors
  );

  let membershipPlanId;

  if (query.membershipPlanId !== undefined) {
    if (
      typeof query.membershipPlanId !== "string" ||
      !memberIdPattern.test(query.membershipPlanId)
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
    throw createValidationError(errors, "Invalid member list query.");
  }

  return {
    page,
    limit,
    search,
    membershipStatus,
    accountStatus,
    membershipPlanId,
  };
};

export const parseMemberId = (value) => {
  if (typeof value !== "string" || !memberIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "memberId", message: "Must be a valid MongoDB ID." }],
      "Invalid member ID."
    );
  }

  return value;
};

export const parseMemberProfileUpdate = (body) => {
  const requestBody = requireBody({ body });
  const allowedFields = new Set(["name", "phone"]);
  const errors = [];
  const unsupportedFields = Object.keys(requestBody).filter(
    (field) => !allowedFields.has(field)
  );

  for (const field of unsupportedFields) {
    errors.push({
      field,
      message: "This profile field cannot be changed through this endpoint.",
    });
  }

  if (Object.keys(requestBody).length === 0) {
    errors.push({
      field: "body",
      message: "At least one permitted profile field is required.",
    });
  }

  const update = {};

  if (Object.hasOwn(requestBody, "name")) {
    if (
      typeof requestBody.name !== "string" ||
      !requestBody.name.trim() ||
      requestBody.name.trim().length > 100
    ) {
      errors.push({
        field: "name",
        message: "Must be a non-empty string of at most 100 characters.",
      });
    } else {
      update.name = requestBody.name.trim();
    }
  }

  if (Object.hasOwn(requestBody, "phone")) {
    if (
      requestBody.phone !== null &&
      (
        typeof requestBody.phone !== "string" ||
        requestBody.phone.trim().length > 20
      )
    ) {
      errors.push({
        field: "phone",
        message: "Must be a string of at most 20 characters or null.",
      });
    } else {
      update.phone =
        typeof requestBody.phone === "string" && requestBody.phone.trim()
          ? requestBody.phone.trim()
          : null;
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid member profile update.");
  }

  return update;
};

export const validateMemberListQuery = (req, res, next) => {
  try {
    req.memberListQuery = parseMemberListQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMemberIdParam = (req, res, next) => {
  try {
    req.memberId = parseMemberId(req.params.memberId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMemberProfileUpdate = (req, res, next) => {
  try {
    req.memberProfileUpdate = parseMemberProfileUpdate(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
