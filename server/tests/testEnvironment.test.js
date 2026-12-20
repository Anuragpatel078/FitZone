import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import test from "node:test";

test("test bootstrap uses synthetic configuration and cannot load project dotenv files", () => {
  assert.equal(process.env.NODE_ENV, "test");
  assert.equal(
    process.env.MONGODB_URI,
    "mongodb://127.0.0.1:27018/fitzone_step1248_test"
  );
  assert.ok(process.env.DOTENV_CONFIG_PATH.startsWith(tmpdir()));
  assert.equal(existsSync(process.env.DOTENV_CONFIG_PATH), false);
  assert.equal(process.env.EMAIL_PROVIDER, "none");
  assert.equal(process.env.RATE_LIMIT_STORE, "memory");

  for (const key of [
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "RESEND_API_KEY",
    "REDIS_URL",
    "REDIS_PASSWORD",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "CLOUDINARY_URL",
    "CLOUDINARY_ACCOUNT_URL",
    "CLOUDINARY_API_PROXY",
  ]) {
    assert.equal(process.env[key], undefined, `${key} must not inherit credentials.`);
  }
});
