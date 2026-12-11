import ApiError from "../utils/ApiError.js";
import env from "../config/env.js";

const normalizeError = (error) => {
  if (
    error?.type === "entity.parse.failed" ||
    error instanceof SyntaxError
  ) {
    return new ApiError(400, "Invalid JSON request body.");
  }

  if (error instanceof ApiError) {
    return error;
  }

  if (error?.name === "CastError") {
    return new ApiError(
      400,
      `Invalid value for ${error.path}`,
      [{ field: error.path, message: "Invalid value" }]
    );
  }

  if (error?.name === "ValidationError") {
    const errors = Object.values(error.errors ?? {}).map((validationError) => ({
      field: validationError.path,
      message: validationError.message,
    }));

    return new ApiError(400, "Validation failed", errors);
  }

  if (error?.code === 11000) {
    console.error("MongoDB duplicate key error encountered.");

    return new ApiError(
      409,
      "Registration could not be completed with the provided details."
    );
  }

  return new ApiError(500, "Internal server error");
};

const errorMiddleware = (error, req, res, next) => {
  const normalizedError = normalizeError(error);
  const response = {
    success: false,
    statusCode: normalizedError.statusCode,
    message: normalizedError.message,
    errors: normalizedError.errors,
  };

  if (env.NODE_ENV === "development") {
    response.stack = normalizedError.stack;
  }

  res.status(normalizedError.statusCode).json(response);
};

export default errorMiddleware;
