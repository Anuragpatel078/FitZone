import ApiError from "../utils/ApiError.js";

const planIdPattern = /^[a-f\d]{24}$/i;

export const parsePublicMembershipPlanId = (value) => {
  if (typeof value !== "string" || !planIdPattern.test(value)) {
    throw new ApiError(
      400,
      "Invalid membership plan ID.",
      [{ field: "planId", message: "Must be a valid MongoDB ID." }]
    );
  }

  return value;
};

export const validatePublicMembershipPlanIdParam = (req, res, next) => {
  try {
    req.publicMembershipPlanId = parsePublicMembershipPlanId(req.params.planId);
    next();
  } catch (error) {
    next(error);
  }
};
