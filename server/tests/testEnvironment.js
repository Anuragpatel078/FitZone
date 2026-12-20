import { randomBytes, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.DOTENV_CONFIG_PATH = join(
  tmpdir(),
  `fitzone-test-no-env-${process.pid}-${randomUUID()}`
);

Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "52149",
  CLIENT_URL: "http://127.0.0.1:5173",
  MONGODB_URI: "mongodb://127.0.0.1:27018/fitzone_step1248_test",
  JWT_ACCESS_SECRET: randomBytes(48).toString("hex"),
  JWT_ACCESS_EXPIRES_IN: "30m",
  COOKIE_NAME: "fitzone_test_access",
  CSRF_COOKIE_NAME: "fitzone_test_csrf",
  JWT_ISSUER: "fitzone-tests",
  JWT_AUDIENCE: "fitzone-test-client",
  EMAIL_PROVIDER: "none",
  RATE_LIMIT_STORE: "memory",
  MEDIA_STORAGE: "local",
});

for (const key of [
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "EMAIL_REPLY_TO",
  "CONTACT_RECIPIENT_EMAIL",
  "REDIS_URL",
  "REDIS_USERNAME",
  "REDIS_PASSWORD",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "CLOUDINARY_URL",
  "CLOUDINARY_ACCOUNT_URL",
  "CLOUDINARY_API_PROXY",
]) {
  delete process.env[key];
}
