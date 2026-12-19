import ApiError from "../utils/ApiError.js";

const mongoIdPattern = /^[a-f\d]{24}$/i;

export const parseNotificationId = (value) => {
  if (typeof value !== "string" || !mongoIdPattern.test(value)) {
    throw new ApiError(400, "Invalid notification ID.");
  }
  return value;
};

export const validateNotificationIdParam = (req, res, next) => {
  try {
    req.notificationId = parseNotificationId(req.params.notificationId);
    next();
  } catch (error) {
    next(error);
  }
};
