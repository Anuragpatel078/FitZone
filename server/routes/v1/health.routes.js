import { Router } from "express";
import mongoose from "mongoose";
import ApiResponse from "../../utils/ApiResponse.js";
import { isRateLimitStoreReady } from "../../utils/rateLimitStore.js";

const router = Router();

router.get("/", (req, res) => {
  res.status(200).json(
    new ApiResponse(
      200,
      { timestamp: new Date().toISOString() },
      "FITZONE API is running successfully!"
    )
  );
});

router.get("/ready", (req, res) => {
  res.set("Cache-Control", "no-store");

  if (
    mongoose.connection.readyState !== 1
    || !isRateLimitStoreReady()
  ) {
    return res.status(503).json(
      new ApiResponse(
        503,
        null,
        "FITZONE API is not ready."
      )
    );
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      { timestamp: new Date().toISOString() },
      "FITZONE API is ready."
    )
  );
});

export default router;
