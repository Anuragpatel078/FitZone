import connectDB from "./config/db.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { shouldSkipApiRateLimit } from "./utils/apiRateLimit.js";
import env from "./config/env.js";
import ApiError from "./utils/ApiError.js";
import ApiResponse from "./utils/ApiResponse.js";
import { createGracefulShutdown } from "./utils/gracefulShutdown.js";
import {
  connectRateLimitStore,
  createRateLimitStore,
  disconnectRateLimitStore,
  rateLimitStoreMode,
} from "./utils/rateLimitStore.js";
import { getTrustedProxySetting } from "./utils/trustedProxy.js";
import { isAllowedClientOrigin } from "./config/env.js";
import noStoreMiddleware from "./middleware/noStore.middleware.js";
import notFoundMiddleware from "./middleware/notFound.middleware.js";
import errorMiddleware from "./middleware/error.middleware.js";
import captureRazorpayWebhookRawBody from
  "./middleware/captureRazorpayWebhookRawBody.middleware.js";
import v1Routes from "./routes/v1/index.js";
import healthRoutes from "./routes/v1/health.routes.js";

const app = express();
const allowedClientOrigins = [
  env.CLIENT_URL,
  ...env.CLIENT_ALLOWED_ORIGINS,
];
const uploadsDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "uploads"
);
app.set(
  "trust proxy",
  getTrustedProxySetting(env.NODE_ENV, env.TRUST_PROXY_HOPS)
);

const redactSensitiveQuery = (url) => {
  const parsedUrl = new URL(url, "http://localhost");
  const sensitiveParameters = [
    "token",
    "resetToken",
    "verificationToken",
  ];

  for (const parameter of sensitiveParameters) {
    if (parsedUrl.searchParams.has(parameter)) {
      parsedUrl.searchParams.set(parameter, "[REDACTED]");
    }
  }

  return `${parsedUrl.pathname}${parsedUrl.search}`;
};

morgan.token("redacted-url", (req) =>
  redactSensitiveQuery(req.originalUrl)
);

// Security middleware
app.use(helmet());
app.use("/api", noStoreMiddleware);

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedClientOrigin(origin, allowedClientOrigins)) {
        callback(null, true);
        return;
      }

      callback(new ApiError(403, "Origin is not allowed by CORS."));
    },
    credentials: true,
  })
);

// Common middleware
app.use(
  express.json({
    limit: "10mb",
    verify: captureRazorpayWebhookRawBody,
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(
  morgan(
    ":method :redacted-url :status :res[content-length] - :response-time ms"
  )
);

app.use(
  "/uploads",
  express.static(uploadsDirectory, {
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  })
);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "production" ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  store: createRateLimitStore("api:"),
  passOnStoreError: false,
  skip: shouldSkipApiRateLimit,
  handler: (req, res) => {
    res.status(429).json(
      new ApiResponse(
        429,
        null,
        "Too many requests. Please try again later."
      )
    );
  },
});

app.use("/api", apiLimiter);

// API routes
app.use("/api/v1", v1Routes);
app.use("/api/health", healthRoutes);

// Root route
app.get("/", (req, res) => {
  res.send("Welcome to FITZONE API");
});

// API error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);

// Server
const startServer = async () => {
  if (rateLimitStoreMode === "memory") {
    console.warn(
      "Rate limits use process-local memory and are not shared across instances."
    );
  }

  await connectRateLimitStore();
  await connectDB();

  const server = app.listen(env.PORT, "0.0.0.0", () => {
    console.log(`FITZONE server running on port ${env.PORT}`);
  });

  const shutdown = createGracefulShutdown({
    server,
    disconnectDatabase: () => mongoose.disconnect(),
    disconnectRateLimitStore,
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      console.log(`Received ${signal}; starting graceful shutdown.`);

      shutdown()
        .then(() => {
          console.log("FITZONE server stopped.");
        })
        .catch(() => {
          console.error("FITZONE graceful shutdown failed.");
          process.exitCode = 1;
        });
    });
  }

  return server;
};

startServer().catch(async () => {
  console.error("FITZONE server startup failed.");

  for (const disconnect of [
    () => mongoose.disconnect(),
    disconnectRateLimitStore,
  ]) {
    try {
      await disconnect();
    } catch {
      console.error("Startup cleanup failed.");
    }
  }

  process.exitCode = 1;
});
