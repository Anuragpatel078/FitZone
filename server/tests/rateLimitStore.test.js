import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import express from "express";
import test from "node:test";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import createAuthRateLimit from "../utils/authRateLimit.js";
import { getTrustedProxySetting } from "../utils/trustedProxy.js";
import { createRateLimitStoreManager } from "../utils/rateLimitStore.js";

class MockRedisClient extends EventEmitter {
  constructor(state, { failConnect = false, hangConnect = false } = {}) {
    super();
    this.state = state;
    this.failConnect = failConnect;
    this.hangConnect = hangConnect;
    this.isOpen = false;
    this.isReady = false;
    this.destroyed = false;
    this.quitCalled = false;
    this.closeCalled = false;
  }

  async connect() {
    if (this.failConnect) {
      throw new Error("mock connection failure");
    }
    if (this.hangConnect) {
      return new Promise(() => {});
    }

    this.isOpen = true;
    this.isReady = true;
  }

  async eval(script, { keys, arguments: args }) {
    if (!this.isReady) {
      throw new Error("mock Redis unavailable");
    }

    const key = keys[0];
    const current = this.state.get(key);
    if (current && current.expiresAt <= Date.now()) {
      this.state.delete(key);
    }

    if (script.includes("redis.call(\"INCR\"")) {
      const entry = this.state.get(key);
      const count = (entry?.count ?? 0) + 1;
      const expiresAt = entry?.expiresAt ?? Date.now() + Number(args[0]);
      this.state.set(key, { count, expiresAt });
      return [count, expiresAt - Date.now()];
    }

    if (script.includes("redis.call(\"DECR\"")) {
      const entry = this.state.get(key);
      if (!entry || entry.count <= 1) {
        this.state.delete(key);
        return 0;
      }

      entry.count -= 1;
      return entry.count;
    }

    throw new Error("unexpected script");
  }

  async del(key) {
    if (!this.isReady) {
      throw new Error("mock Redis unavailable");
    }

    return this.state.delete(key) ? 1 : 0;
  }

  destroy() {
    this.destroyed = true;
    this.isOpen = false;
    this.isReady = false;
  }

  async quit() {
    this.quitCalled = true;
    this.isOpen = false;
    this.isReady = false;
  }

  async close() {
    this.closeCalled = true;
    this.isOpen = false;
    this.isReady = false;
  }
}

const createMockManager = ({
  state = new Map(),
  clientOptions = {},
  configOverrides = {},
} = {}) => {
  let client;
  let connectionOptions;
  const config = {
    RATE_LIMIT_STORE: "redis",
    REDIS_URL: "redis://redis.test:6379/0",
    REDIS_USERNAME: null,
    REDIS_PASSWORD: "test-only-password",
    REDIS_CONNECT_TIMEOUT_MS: 1000,
    ...configOverrides,
  };
  const manager = createRateLimitStoreManager({
    config,
    clientFactory: (options) => {
      connectionOptions = options;
      client = new MockRedisClient(state, clientOptions);
      return client;
    },
  });

  return {
    manager,
    getClient: () => client,
    getConnectionOptions: () => connectionOptions,
    state,
  };
};

const initialize = (store, windowMs = 1000) => store.init({ windowMs });

test("separate limiter instances share Redis counters and expiry", async () => {
  const state = new Map();
  const first = createMockManager({ state });
  const second = createMockManager({ state });
  await Promise.all([first.manager.connect(), second.manager.connect()]);

  const firstStore = first.manager.createStore("auth:login:");
  const secondStore = second.manager.createStore("auth:login:");
  initialize(firstStore);
  initialize(secondStore);

  try {
    assert.equal((await firstStore.increment("client")).totalHits, 1);
    assert.equal((await secondStore.increment("client")).totalHits, 2);
    assert.equal(state.size, 1);
  } finally {
    await Promise.all([first.manager.disconnect(), second.manager.disconnect()]);
    state.clear();
  }
});

test("limiter policy prefixes keep counters independent", async () => {
  const { manager, state } = createMockManager();
  await manager.connect();
  const loginStore = manager.createStore("auth:login:");
  const registrationStore = manager.createStore("auth:registration:");
  initialize(loginStore);
  initialize(registrationStore);

  try {
    assert.equal((await loginStore.increment("same-ip")).totalHits, 1);
    assert.equal((await registrationStore.increment("same-ip")).totalHits, 1);
    assert.equal(state.size, 2);
  } finally {
    await manager.disconnect();
    state.clear();
  }
});

test("Render-compatible Redis credentials, TLS URL, timeout, and reconnect strategy are configured", async () => {
  const { manager, getConnectionOptions } = createMockManager({
    configOverrides: {
      REDIS_URL: "rediss://cache.test:6380/0",
      REDIS_USERNAME: "default",
      REDIS_PASSWORD: "test-only-password",
    },
  });

  await manager.connect();

  try {
    const options = getConnectionOptions();
    assert.equal(options.url, "rediss://cache.test:6380/0");
    assert.equal(options.username, "default");
    assert.equal(options.password, "test-only-password");
    assert.equal(options.disableOfflineQueue, true);
    assert.equal(options.socket.connectTimeout, 1000);
    assert.equal(options.socket.reconnectStrategy(0), 250);
    assert.equal(options.socket.reconnectStrategy(1), 500);
    assert.equal(options.socket.reconnectStrategy(8), 5000);
    assert.equal(options.socket.rejectUnauthorized, undefined);
  } finally {
    await manager.disconnect();
  }
});

test("counter expires at its configured window and resetKey clears it", async () => {
  const { manager, state } = createMockManager();
  await manager.connect();
  const store = manager.createStore("auth:reset:");
  initialize(store, 20);

  try {
    assert.equal((await store.increment("client")).totalHits, 1);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal((await store.increment("client")).totalHits, 1);

    await store.resetKey("client");
    assert.equal(state.size, 0);
    assert.equal((await store.increment("client")).totalHits, 1);
  } finally {
    await manager.disconnect();
    state.clear();
  }
});

test("Redis connection failure rejects startup without exposing configuration", async () => {
  const { manager, getClient } = createMockManager({
    clientOptions: { failConnect: true },
    configOverrides: {
      REDIS_URL: "rediss://private.redis.test:6380/3",
      REDIS_PASSWORD: "private-test-password",
    },
  });

  await assert.rejects(
    manager.connect(),
    (error) => {
      assert.equal(error.message, "Rate-limit Redis connection failed.");
      assert.equal(error.message.includes("private-test-password"), false);
      assert.equal(error.message.includes("private.redis.test"), false);
      return true;
    }
  );
  assert.equal(getClient().destroyed, true);
  assert.equal(manager.isReady(), false);
});

test("Redis startup connection has a bounded timeout", async () => {
  const { manager, getClient } = createMockManager({
    clientOptions: { hangConnect: true },
    configOverrides: { REDIS_CONNECT_TIMEOUT_MS: 500 },
  });

  await assert.rejects(manager.connect(), {
    message: "Rate-limit Redis connection failed.",
  });
  assert.equal(getClient().destroyed, true);
});

test("rate limiting fails closed during Redis loss and recovers after reconnect", async () => {
  const { manager, getClient } = createMockManager();
  await manager.connect();
  const store = manager.createStore("auth:recovery:");
  initialize(store);

  try {
    getClient().isReady = false;
    await assert.rejects(
      store.increment("client"),
      (error) => error instanceof ApiError && error.statusCode === 503
    );
    assert.equal(manager.isReady(), false);

    getClient().isReady = true;
    assert.equal((await store.increment("client")).totalHits, 1);
    assert.equal(manager.isReady(), true);
  } finally {
    await manager.disconnect();
    getClient()?.state.clear();
  }
});

test("connect and graceful shutdown manage one Redis client", async () => {
  const { manager, getClient } = createMockManager();
  await manager.connect();
  const client = getClient();

  await manager.disconnect();

  assert.equal(client.closeCalled, true);
  assert.equal(client.quitCalled, false);
  assert.equal(manager.isReady(), false);
});

test("shutdown destroys an open Redis client that is reconnecting", async () => {
  const { manager, getClient } = createMockManager();
  await manager.connect();
  const client = getClient();
  client.isReady = false;

  await manager.disconnect();

  assert.equal(client.destroyed, true);
  assert.equal(client.closeCalled, false);
  assert.equal(manager.isReady(), false);
});

test("authentication limiter preserves 429 response and trusted proxy IP keys", async () => {
  const app = express();
  app.set("trust proxy", getTrustedProxySetting("production"));
  app.use(
    createAuthRateLimit({
      prefix: "proxy-test",
      windowMs: 60_000,
      limit: 1,
      message: "Too many login attempts. Please try again later.",
    })
  );
  app.get("/limited", (req, res) => res.status(200).send("ok"));

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const forwardedIp = "198.51.100.23";
    const first = await fetch(`${baseUrl}/limited`, {
      headers: { "X-Forwarded-For": forwardedIp },
    });
    const limited = await fetch(`${baseUrl}/limited`, {
      headers: { "X-Forwarded-For": forwardedIp },
    });
    const otherIp = await fetch(`${baseUrl}/limited`, {
      headers: { "X-Forwarded-For": "198.51.100.24" },
    });

    assert.equal(first.status, 200);
    assert.equal(limited.status, 429);
    assert.deepEqual(await limited.json(), {
      ...new ApiResponse(
        429,
        null,
        "Too many login attempts. Please try again later."
      ),
    });
    assert.equal(otherIp.status, 200);
  } finally {
    const closed = new Promise((resolve) => server.close(resolve));
    server.closeAllConnections();
    await closed;
  }
});

