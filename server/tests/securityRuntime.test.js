import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import test from "node:test";
import { shouldSkipApiRateLimit } from "../utils/apiRateLimit.js";
import { createGracefulShutdown } from "../utils/gracefulShutdown.js";
import { getTrustedProxySetting } from "../utils/trustedProxy.js";

test("production trusts only the nearest proxy hop and ignores spoofed X-Forwarded-For prefixes", async () => {
  const app = express();
  app.set("trust proxy", getTrustedProxySetting("production"));
  app.get("/ip", (req, res) => res.json({ ip: req.ip }));

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/ip`,
      {
        headers: {
          "X-Forwarded-For": "203.0.113.99, 198.51.100.23",
        },
      }
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ip: "198.51.100.23" });
    assert.equal(getTrustedProxySetting("test"), false);
    assert.equal(getTrustedProxySetting("production"), 1);
    assert.equal(getTrustedProxySetting("production", 2), 2);
  } finally {
    const closed = once(server, "close");
    server.close();
    await closed;
  }
});

test("only health endpoints bypass the generic API rate limit", () => {
  assert.equal(
    shouldSkipApiRateLimit({ originalUrl: "/api/v1/health/ready" }),
    true
  );
  assert.equal(
    shouldSkipApiRateLimit({
      originalUrl: "/api/v1/webhooks/razorpay?attempt=2",
    }),
    false
  );
  assert.equal(
    shouldSkipApiRateLimit({ originalUrl: "/api/v1/checkout/orders" }),
    false
  );
});

test("graceful shutdown closes HTTP before disconnecting MongoDB and is idempotent", async () => {
  const calls = [];
  const server = {
    close(callback) {
      calls.push("http");
      callback();
    },
    closeAllConnections() {
      calls.push("force-close");
    },
  };
  const shutdown = createGracefulShutdown({
    server,
    disconnectDatabase: async () => calls.push("database"),
  });

  await Promise.all([shutdown(), shutdown()]);

  assert.deepEqual(calls, ["http", "database"]);
});

test("graceful shutdown still disconnects Redis if MongoDB cleanup fails", async () => {
  const calls = [];
  const server = {
    close(callback) {
      callback();
    },
  };
  const databaseError = new Error("database cleanup failure");
  const shutdown = createGracefulShutdown({
    server,
    disconnectDatabase: async () => {
      calls.push("database");
      throw databaseError;
    },
    disconnectRateLimitStore: async () => calls.push("redis"),
  });

  await assert.rejects(shutdown(), (error) => error === databaseError);
  assert.deepEqual(calls, ["database", "redis"]);
});
