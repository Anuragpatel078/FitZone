/**
 * Returns undefined so express-rate-limit uses its built-in MemoryStore.
 *
 * This store is process-local. Counters are not shared across Node.js
 * processes or server instances, so it is unsuitable for multi-instance
 * production deployments. A shared store can be returned here later.
 */
export const createAuthRateLimitStore = () => undefined;
