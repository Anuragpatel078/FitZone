import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const allowedListQueryKeys = new Set([
  "page",
  "limit",
  "search",
  "isActive",
]);
const allowedPlanFields = new Set([
  "name",
  "description",
  "duration",
  "price",
  "features",
  "isActive",
]);
const planIdPattern = /^[a-f\d]{24}$/i;
const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;
const MAX_FEATURES = 50;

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

const parsePlanFields = (requestBody, { partial }) => {
  const errors = [];
  const unsupportedFields = Object.keys(requestBody).filter(
    (field) => !allowedPlanFields.has(field)
  );

  for (const field of unsupportedFields) {
    errors.push({
      field,
      message: "This membership plan field cannot be changed.",
    });
  }

  if (partial && Object.keys(requestBody).length === 0) {
    errors.push({
      field: "body",
      message: "At least one membership plan field is required.",
    });
  }

  const plan = {};

  for (const field of ["name", "duration", "price"]) {
    if (!partial && !Object.hasOwn(requestBody, field)) {
      errors.push({
        field,
        message: "This field is required.",
      });
    }
  }

  if (Object.hasOwn(requestBody, "name")) {
    if (typeof requestBody.name !== "string") {
      errors.push({
        field: "name",
        message: "Must be a string.",
      });
    } else {
      const name = requestBody.name.trim();

      if (!name || name.length > 100) {
        errors.push({
          field: "name",
          message: "Must contain between 1 and 100 characters.",
        });
      } else {
        plan.name = name;
      }
    }
  }

  if (Object.hasOwn(requestBody, "description")) {
    if (
      typeof requestBody.description !== "string"
      || requestBody.description.trim().length > 1000
    ) {
      errors.push({
        field: "description",
        message: "Must be a string of 1,000 characters or fewer.",
      });
    } else {
      plan.description = requestBody.description.trim();
    }
  }

  if (Object.hasOwn(requestBody, "duration")) {
    if (
      !Number.isSafeInteger(requestBody.duration)
      || requestBody.duration < 1
    ) {
      errors.push({
        field: "duration",
        message: "Must be a positive whole number of days.",
      });
    } else {
      plan.duration = requestBody.duration;
    }
  }

  if (Object.hasOwn(requestBody, "price")) {
    if (
      typeof requestBody.price !== "number"
      || !Number.isFinite(requestBody.price)
      || requestBody.price < 0
    ) {
      errors.push({
        field: "price",
        message: "Must be a non-negative finite number.",
      });
    } else {
      plan.price = requestBody.price;
    }
  }

  if (Object.hasOwn(requestBody, "features")) {
    if (
      !Array.isArray(requestBody.features)
      || requestBody.features.length > MAX_FEATURES
    ) {
      errors.push({
        field: "features",
        message: `Must be an array with no more than ${MAX_FEATURES} entries.`,
      });
    } else {
      const features = requestBody.features.map((feature, index) => {
        if (typeof feature !== "string") {
          errors.push({
            field: `features.${index}`,
            message: "Must be a string.",
          });
          return "";
        }

        const normalizedFeature = feature.trim();

        if (!normalizedFeature || normalizedFeature.length > 200) {
          errors.push({
            field: `features.${index}`,
            message: "Must contain between 1 and 200 characters.",
          });
        }

        return normalizedFeature;
      });

      plan.features = features;
    }
  }

  if (Object.hasOwn(requestBody, "isActive")) {
    if (typeof requestBody.isActive !== "boolean") {
      errors.push({
        field: "isActive",
        message: "Must be a boolean.",
      });
    } else {
      plan.isActive = requestBody.isActive;
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid membership plan fields.");
  }

  if (!partial) {
    if (!Object.hasOwn(plan, "features")) {
      plan.features = [];
    }

    if (!Object.hasOwn(plan, "isActive")) {
      plan.isActive = true;
    }
  }

  return plan;
};

export const parseMembershipPlanListQuery = (query = {}) => {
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

  let isActive;

  if (query.isActive !== undefined) {
    if (typeof query.isActive !== "string") {
      errors.push({
        field: "isActive",
        message: "Must be true, false or all.",
      });
    } else {
      const normalizedStatus = query.isActive.trim().toLowerCase();

      if (normalizedStatus === "true") {
        isActive = true;
      } else if (normalizedStatus === "false") {
        isActive = false;
      } else if (normalizedStatus !== "all") {
        errors.push({
          field: "isActive",
          message: "Must be true, false or all.",
        });
      }
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid membership plan list query.");
  }

  return { page, limit, search, isActive };
};

export const parseMembershipPlanId = (value) => {
  if (typeof value !== "string" || !planIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "planId", message: "Must be a valid MongoDB ID." }],
      "Invalid membership plan ID."
    );
  }

  return value;
};

export const parseMembershipPlanCreate = (body) =>
  parsePlanFields(requireBody({ body }), { partial: false });

export const parseMembershipPlanUpdate = (body) =>
  parsePlanFields(requireBody({ body }), { partial: true });

export const validateMembershipPlanListQuery = (req, res, next) => {
  try {
    req.membershipPlanListQuery = parseMembershipPlanListQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMembershipPlanIdParam = (req, res, next) => {
  try {
    req.membershipPlanId = parseMembershipPlanId(req.params.planId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMembershipPlanCreate = (req, res, next) => {
  try {
    req.membershipPlanCreate = parseMembershipPlanCreate(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMembershipPlanUpdate = (req, res, next) => {
  try {
    req.membershipPlanUpdate = parseMembershipPlanUpdate(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
