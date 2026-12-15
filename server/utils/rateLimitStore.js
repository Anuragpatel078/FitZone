import { createClient } from "redis";
import ApiError from "./ApiError.js";
import env from "../config/env.js";

const incrementScript = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
return { count, redis.call("PTTL", KEYS[1]) }
`;

const decrementScript = `
local count = tonumber(redis.call("GET", KEYS[1]) or "0")
if count <= 1 then
  return redis.call("DEL", KEYS[1])
end
return redis.call("DECR", KEYS[1])
`;

class RedisRateLimitStore {
  constructor(prefix, getClient) {
    this.prefix = `fitzone:rate-limit:${prefix}`;
    this.localKeys = false;
    this.windowMs = 0;
    this.getClient = getClient;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  async increment(key) {
    try {
      const result = await this.getClient().eval(incrementScript, {
        keys: [`${this.prefix}${key}`],
        arguments: [String(this.windowMs)],
      });

      const [totalHits, remainingTtl] = result;
      return {
        totalHits: Number(totalHits),
        resetTime: new Date(Date.now() + Math.max(Number(remainingTtl), 0)),
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(503, "Rate limiting is temporarily unavailable.");
    }
  }

  async decrement(key) {
    try {
      await this.getClient().eval(decrementScript, {
        keys: [`${this.prefix}${key}`],
        arguments: [],
      });
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(503, "Rate limiting is temporarily unavailable.");
    }
  }

  async resetKey(key) {
    try {
      await this.getClient().del(`${this.prefix}${key}`);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(503, "Rate limiting is temporarily unavailable.");
    }
  }
}

export const createRateLimitStoreManager = ({
  config,
  clientFactory = createClient,
}) => {
  let redisClient;

  const getRedisClient = () => {
    if (!redisClient?.isReady) {
      throw new ApiError(503, "Rate limiting is temporarily unavailable.");
    }

    return redisClient;
  };

  const createStore = (prefix = "") =>
    config.RATE_LIMIT_STORE === "memory"
      ? undefined
      : new RedisRateLimitStore(prefix, getRedisClient);

  const connect = async () => {
    if (config.RATE_LIMIT_STORE === "memory" || redisClient?.isReady) {
      return;
    }

    if (redisClient?.isOpen) {
      await redisClient.connect();
      return;
    }

    redisClient = clientFactory({
      url: config.REDIS_URL,
      username: config.REDIS_USERNAME ?? undefined,
      password: config.REDIS_PASSWORD ?? undefined,
      disableOfflineQueue: true,
      socket: {
        connectTimeout: config.REDIS_CONNECT_TIMEOUT_MS,
        reconnectStrategy: (retries) =>
          Math.min(250 * 2 ** retries, 5000),
      },
    });

    redisClient.on("error", () => {
      console.error("Rate-limit Redis connection error.");
    });

    let startupTimeout;
    try {
      const connected = await Promise.race([
        redisClient.connect().then(() => true),
        new Promise((resolve) => {
          startupTimeout = setTimeout(
            () => resolve(false),
            config.REDIS_CONNECT_TIMEOUT_MS * 2
          );
        }),
      ]);
      if (!connected) {
        throw new Error("Redis startup connection timed out.");
      }
    } catch {
      clearTimeout(startupTimeout);
      redisClient.destroy();
      redisClient = undefined;
      throw new Error("Rate-limit Redis connection failed.");
    }
    clearTimeout(startupTimeout);
  };

  const isReady = () =>
    config.RATE_LIMIT_STORE === "memory" || Boolean(redisClient?.isReady);

  const disconnect = async () => {
    const client = redisClient;
    redisClient = undefined;

    if (client?.isReady) {
      await client.close();
    } else if (client?.isOpen) {
      client.destroy();
    }
  };

  return Object.freeze({
    createStore,
    connect,
    isReady,
    disconnect,
    mode: config.RATE_LIMIT_STORE,
  });
};

const rateLimitStoreManager = createRateLimitStoreManager({ config: env });

export const createRateLimitStore = rateLimitStoreManager.createStore;
export const connectRateLimitStore = rateLimitStoreManager.connect;
export const isRateLimitStoreReady = rateLimitStoreManager.isReady;
export const disconnectRateLimitStore = rateLimitStoreManager.disconnect;
export const rateLimitStoreMode = rateLimitStoreManager.mode;
