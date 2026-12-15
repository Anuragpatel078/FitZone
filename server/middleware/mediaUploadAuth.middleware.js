import ApiError from "../utils/ApiError.js";

const requireMediaUploader = (req, res, next) => {
  const { role, isEmailVerified } = req.user ?? {};

  if (
    role === "owner"
    || (role === "user" && isEmailVerified === true)
  ) {
    next();
    return;
  }

  next(
    new ApiError(
      403,
      role === "user"
        ? "Email verification is required to upload images."
        : "You are not allowed to upload images."
    )
  );
};

export default requireMediaUploader;
