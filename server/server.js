import connectDB from "./config/db.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import env from "./config/env.js";
import ApiError from "./utils/ApiError.js";
import ApiResponse from "./utils/ApiResponse.js";
import notFoundMiddleware from "./middleware/notFound.middleware.js";
import errorMiddleware from "./middleware/error.middleware.js";
import captureRazorpayWebhookRawBody from
  "./middleware/captureRazorpayWebhookRawBody.middleware.js";
import v1Routes from "./routes/v1/index.js";
import healthRoutes from "./routes/v1/health.routes.js";

const app = express();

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

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === env.CLIENT_URL) {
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

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "production" ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.originalUrl === "/api/v1/health" ||
    req.originalUrl === "/api/health",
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
  await connectDB();

  app.listen(env.PORT, () => {
    console.log(`FITZONE server running on port ${env.PORT}`);
  });
};

startServer();
