import { rateLimit } from "express-rate-limit";
import ApiResponse from "./ApiResponse.js";
import { createAuthRateLimitStore } from "./rateLimitStore.js";

const createAuthRateLimit = ({
  windowMs,
  limit,
  message,
}) =>
  rateLimit({
    windowMs,
    limit,
    // undefined delegates to express-rate-limit's process-local MemoryStore.
    store: createAuthRateLimitStore(),
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json(
        new ApiResponse(429, null, message)
      );
    },
  });

export default createAuthRateLimit;
