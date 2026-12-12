import { rateLimit } from "express-rate-limit";
import ApiResponse from "./ApiResponse.js";
import { createRateLimitStore } from "./rateLimitStore.js";

const createAuthRateLimit = ({
  prefix,
  windowMs,
  limit,
  message,
}) =>
  rateLimit({
    windowMs,
    limit,
    store: createRateLimitStore(`auth:${prefix}:`),
    passOnStoreError: false,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json(
        new ApiResponse(429, null, message)
      );
    },
  });

export default createAuthRateLimit;
