import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const allowedListQueryKeys = new Set(["page", "limit"]);
const allowedAboutKeys = new Set([
  "action",
  "headline",
  "introduction",
  "description",
  "mission",
  "imageUrl",
]);
const allowedFacilityKeys = new Set([
  "title",
  "description",
  "imageUrl",
  "displayOrder",
]);
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const MAX_FACILITIES = 50;

const createValidationError = (errors, message) =>
  new ApiError(400, message, errors);

const validateObject = (value, field, errors) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    errors.push({
      field,
      message: "Must be an object.",
    });
    return false;
  }

  return true;
};

const rejectUnknownFields = (value, allowedFields, parent, errors) => {
  Object.keys(value).forEach((key) => {
    if (!allowedFields.has(key)) {
      errors.push({
        field: parent ? `${parent}.${key}` : key,
        message: "This field is not supported.",
      });
    }
  });
};

const parseString = (
  value,
  field,
  errors,
  { maxLength, nullable = false } = {}
) => {
  if (value === null && nullable) {
    return null;
  }

  if (typeof value !== "string") {
    errors.push({
      field,
      message: nullable ? "Must be a string or null." : "Must be a string.",
    });
    return undefined;
  }

  const normalized = value.trim();

  if (
    normalized.length > maxLength
    || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(normalized)
  ) {
    errors.push({
      field,
      message: `Must be at most ${maxLength} characters and contain no control characters.`,
    });
    return undefined;
  }

  return normalized || (nullable ? null : "");
};

const parseImageUrl = (value, field, errors) => {
  const imageUrl = parseString(value, field, errors, {
    maxLength: 2048,
    nullable: true,
  });

  if (imageUrl === undefined || imageUrl === null) {
    return imageUrl;
  }

  if (!imageUrl) {
    return null;
  }

  if (
    imageUrl.startsWith("/")
    && !imageUrl.startsWith("//")
    && !imageUrl.includes("\\")
  ) {
    return imageUrl;
  }

  let url;

  try {
    url = new URL(imageUrl);
  } catch {
    errors.push({
      field,
      message: "Must be an HTTPS URL or a root-relative image path.",
    });
    return undefined;
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    errors.push({
      field,
      message: "Must be an HTTPS URL without embedded credentials.",
    });
    return undefined;
  }

  return imageUrl;
};

const parsePositiveInteger = (value, fallback, maximum) => {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed <= maximum
    ? parsed
    : null;
};

const parsePageFilters = (query) => {
  const errors = [];
  rejectUnknownFields(query, allowedListQueryKeys, "", errors);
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

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid CMS list query.");
  }

  return { page, limit };
};

export const parseCmsGymId = (value) => {
  if (typeof value !== "string" || !objectIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "gymId", message: "Must be a valid gym ID." }],
      "Invalid CMS gym identifier."
    );
  }

  return value;
};

export const parseCmsTrainerId = (value) => {
  if (typeof value !== "string" || !objectIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "trainerId", message: "Must be a valid trainer ID." }],
      "Invalid CMS trainer identifier."
    );
  }

  return value;
};

export const parseCmsPlanId = (value) => {
  if (typeof value !== "string" || !objectIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "planId", message: "Must be a valid plan ID." }],
      "Invalid CMS membership plan identifier."
    );
  }

  return value;
};

export const parseCmsListQuery = (query = {}) => parsePageFilters(query);

export const parseCmsAboutUpdate = (requestBody) => {
  const errors = [];

  if (!validateObject(requestBody, "body", errors)) {
    throw createValidationError(errors, "Invalid CMS About content.");
  }

  rejectUnknownFields(requestBody, allowedAboutKeys, "", errors);
  const action = requestBody.action;

  if (!["draft", "publish", "unpublish"].includes(action)) {
    errors.push({
      field: "action",
      message: "Must be draft, publish, or unpublish.",
    });
  }

  if (action === "unpublish") {
    if (Object.keys(requestBody).some((key) => key !== "action")) {
      errors.push({
        field: "body",
        message: "Unpublish accepts only the action field.",
      });
    }

    if (errors.length > 0) {
      throw createValidationError(errors, "Invalid CMS About content.");
    }

    return { action, content: null };
  }

  const fields = {};
  const textFields = [
    ["headline", 150],
    ["introduction", 1000],
    ["description", 5000],
    ["mission", 2000],
  ];

  textFields.forEach(([field, maxLength]) => {
    const value = parseString(requestBody[field], field, errors, {
      maxLength,
    });

    if (value !== undefined) {
      fields[field] = value;
    }
  });

  const imageUrl = parseImageUrl(requestBody.imageUrl, "imageUrl", errors);

  if (imageUrl !== undefined) {
    fields.imageUrl = imageUrl;
  }

  if (
    action === "publish"
    && (!fields.headline?.trim() || !fields.introduction?.trim())
  ) {
    errors.push({
      field: "introduction",
      message: "Add a headline and introduction before publishing.",
    });
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid CMS About content.");
  }

  return { action, content: fields };
};

export const parseCmsFacilitiesUpdate = (requestBody) => {
  const errors = [];

  if (!validateObject(requestBody, "body", errors)) {
    throw createValidationError(errors, "Invalid CMS facilities content.");
  }

  rejectUnknownFields(
    requestBody,
    new Set(["action", "facilities"]),
    "",
    errors
  );
  const action = requestBody.action;

  if (!["draft", "publish", "unpublish"].includes(action)) {
    errors.push({
      field: "action",
      message: "Must be draft, publish, or unpublish.",
    });
  }

  if (action === "unpublish") {
    if (Object.keys(requestBody).some((key) => key !== "action")) {
      errors.push({
        field: "body",
        message: "Unpublish accepts only the action field.",
      });
    }

    if (errors.length > 0) {
      throw createValidationError(errors, "Invalid CMS facilities content.");
    }

    return { action, facilities: null };
  }

  const rawFacilities = requestBody.facilities;
  const facilities = [];

  if (!Array.isArray(rawFacilities) || rawFacilities.length > MAX_FACILITIES) {
    errors.push({
      field: "facilities",
      message: `Must be an array of at most ${MAX_FACILITIES} facilities.`,
    });
  } else {
    rawFacilities.forEach((rawFacility, index) => {
      const field = `facilities.${index}`;

      if (!validateObject(rawFacility, field, errors)) {
        return;
      }

      rejectUnknownFields(rawFacility, allowedFacilityKeys, field, errors);
      const title = parseString(rawFacility.title, `${field}.title`, errors, {
        maxLength: 120,
      });
      if (title !== undefined && !title) {
        errors.push({
          field: `${field}.title`,
          message: "Must not be empty.",
        });
      }
      const description = parseString(
        rawFacility.description ?? "",
        `${field}.description`,
        errors,
        { maxLength: 1000 }
      );
      const imageUrl = parseImageUrl(
        rawFacility.imageUrl ?? null,
        `${field}.imageUrl`,
        errors
      );
      const displayOrder = rawFacility.displayOrder ?? index;

      if (
        !Number.isSafeInteger(displayOrder)
        || displayOrder < 0
        || displayOrder > 10000
      ) {
        errors.push({
          field: `${field}.displayOrder`,
          message: "Must be a whole number between 0 and 10,000.",
        });
      }

      if (
        title !== undefined
        && description !== undefined
        && imageUrl !== undefined
        && Number.isSafeInteger(displayOrder)
        && displayOrder >= 0
        && displayOrder <= 10000
      ) {
        facilities.push({
          title,
          description,
          imageUrl,
          displayOrder,
        });
      }
    });
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid CMS facilities content.");
  }

  return { action, facilities };
};

export const parseCmsPublicationUpdate = (requestBody) => {
  const errors = [];

  if (!validateObject(requestBody, "body", errors)) {
    throw createValidationError(errors, "Invalid CMS publication update.");
  }

  rejectUnknownFields(requestBody, new Set(["isPublished"]), "", errors);

  if (typeof requestBody.isPublished !== "boolean") {
    errors.push({
      field: "isPublished",
      message: "Must be a boolean.",
    });
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid CMS publication update.");
  }

  return { isPublished: requestBody.isPublished };
};

export const validateCmsGymId = (req, res, next) => {
  try {
    req.cmsGymId = parseCmsGymId(req.params.gymId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateCmsTrainerId = (req, res, next) => {
  try {
    req.cmsTrainerId = parseCmsTrainerId(req.params.trainerId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateCmsPlanId = (req, res, next) => {
  try {
    req.cmsPlanId = parseCmsPlanId(req.params.planId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateCmsListQuery = (req, res, next) => {
  try {
    req.cmsListQuery = parseCmsListQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateCmsAboutUpdate = (req, res, next) => {
  try {
    req.cmsAboutUpdate = parseCmsAboutUpdate(requireBody(req));
    next();
  } catch (error) {
    next(error);
  }
};

export const validateCmsFacilitiesUpdate = (req, res, next) => {
  try {
    req.cmsFacilitiesUpdate = parseCmsFacilitiesUpdate(requireBody(req));
    next();
  } catch (error) {
    next(error);
  }
};

export const validateCmsPublicationUpdate = (req, res, next) => {
  try {
    req.cmsPublicationUpdate = parseCmsPublicationUpdate(requireBody(req));
    next();
  } catch (error) {
    next(error);
  }
};
