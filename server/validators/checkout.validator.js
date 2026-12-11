import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const planIdPattern = /^[a-f\d]{24}$/i;
const idempotencyKeyPattern = /^[A-Za-z0-9_-]{16,128}$/;
const allowedBodyFields = new Set(["planId"]);

export const parseCheckoutOrderRequest = (body, idempotencyKey) => {
  const requestBody = requireBody({ body });
  const errors = [];
  const unsupportedFields = Object.keys(requestBody).filter(
    (field) => !allowedBodyFields.has(field)
  );

  for (const field of unsupportedFields) {
    errors.push({
      field,
      message: "This checkout field is not supported.",
    });
  }

  if (
    typeof requestBody.planId !== "string"
    || !planIdPattern.test(requestBody.planId)
  ) {
    errors.push({
      field: "planId",
      message: "Must be a valid MongoDB ID.",
    });
  }

  if (
    typeof idempotencyKey !== "string"
    || !idempotencyKeyPattern.test(idempotencyKey)
  ) {
    errors.push({
      field: "Idempotency-Key",
      message: "Must contain 16 to 128 letters, numbers, underscores, or hyphens.",
    });
  }

  if (errors.length > 0) {
    throw new ApiError(400, "Invalid checkout order request.", errors);
  }

  return {
    planId: requestBody.planId,
    idempotencyKey,
  };
};

export const validateCheckoutOrderRequest = (req, res, next) => {
  try {
    req.checkoutOrderRequest = parseCheckoutOrderRequest(
      req.body,
      req.get("Idempotency-Key")
    );
    next();
  } catch (error) {
    next(error);
  }
};
