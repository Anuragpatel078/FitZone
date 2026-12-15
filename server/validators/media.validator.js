import ApiError from "../utils/ApiError.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const mediaContexts = new Set(["profile", "gym", "trainer", "cms"]);

export const parseMediaUploadContext = (body = {}, user = {}) => {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Invalid image destination.");
  }

  for (const key of Object.keys(body)) {
    if (!["context", "resourceId"].includes(key)) {
      errors.push({
        field: key,
        message: "This upload field is not supported.",
      });
    }
  }

  if (!mediaContexts.has(body.context)) {
    errors.push({
      field: "context",
      message: "Choose a supported image destination.",
    });
  }

  if (
    ["gym", "cms"].includes(body.context)
    && (
      typeof body.resourceId !== "string"
      || !objectIdPattern.test(body.resourceId)
    )
  ) {
    errors.push({
      field: "resourceId",
      message: "A valid gym ID is required.",
    });
  }

  if (
    body.context === "profile"
    && Object.hasOwn(body, "resourceId")
  ) {
    errors.push({
      field: "resourceId",
      message: "Profile uploads cannot target another account.",
    });
  }

  if (
    body.context === "trainer"
    && body.resourceId !== undefined
    && (
      typeof body.resourceId !== "string"
      || !objectIdPattern.test(body.resourceId)
    )
  ) {
    errors.push({
      field: "resourceId",
      message: "A valid trainer ID is required.",
    });
  }

  if (
    body.context !== "profile"
    && user.role !== "owner"
  ) {
    throw new ApiError(403, "You are not allowed to upload images here.");
  }

  if (
    body.context === "profile"
    && !["owner", "user"].includes(user.role)
  ) {
    throw new ApiError(403, "You are not allowed to upload images here.");
  }

  if (
    body.context === "profile"
    && user.role === "user"
    && user.isEmailVerified !== true
  ) {
    throw new ApiError(403, "Email verification is required to upload images.");
  }

  if (errors.length > 0) {
    throw new ApiError(400, "Invalid image destination.", errors);
  }

  return {
    context: body.context,
    resourceId: body.resourceId,
  };
};

export const parseMediaAssetId = (value) => {
  if (typeof value !== "string" || !objectIdPattern.test(value)) {
    throw new ApiError(400, "Invalid image identifier.");
  }

  return value;
};

export const validateMediaUploadContext = (req, res, next) => {
  try {
    req.mediaUploadContext = parseMediaUploadContext(req.body, req.user);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMediaAssetId = (req, res, next) => {
  try {
    req.mediaAssetId = parseMediaAssetId(req.params.mediaId);
    next();
  } catch (error) {
    next(error);
  }
};
