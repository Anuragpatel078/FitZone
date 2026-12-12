const RATE_LIMIT_EXEMPT_PATHS = new Set([
  "/api/v1/health",
  "/api/v1/health/ready",
  "/api/health",
  "/api/health/ready",
]);

export const shouldSkipApiRateLimit = (req) => {
  const path = (req.originalUrl || "").split("?", 1)[0].replace(/\/+$/, "");
  return RATE_LIMIT_EXEMPT_PATHS.has(path);
};
