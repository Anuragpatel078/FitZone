import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import mongoose from "mongoose";
import test from "node:test";
import healthRoutes from "../routes/v1/health.routes.js";

test("health endpoints distinguish liveness from database readiness", async () => {
  const app = express();
  app.use("/health", healthRoutes);

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}/health`;
    const healthResponse = await fetch(baseUrl);
    const readinessResponse = await fetch(`${baseUrl}/ready`);

    assert.equal(healthResponse.status, 200);
    assert.equal(
      readinessResponse.status,
      mongoose.connection.readyState === 1 ? 200 : 503
    );
    assert.equal(
      readinessResponse.headers.get("cache-control"),
      "no-store"
    );
  } finally {
    const closed = once(server, "close");
    server.close();
    await closed;
  }
});
