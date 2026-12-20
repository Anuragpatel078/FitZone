import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const secret = () => randomBytes(32).toString("hex");
const envModule = new URL("../config/env.js", import.meta.url);
const template = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
const production = {
  NODE_ENV: "production", PORT: "10000", CLIENT_URL: "https://frontend.example.test",
  MONGODB_URI: "mongodb+srv://db.example.test/fitzone_stage",
  JWT_ACCESS_SECRET: secret(), JWT_ACCESS_EXPIRES_IN: "15m", JWT_ISSUER: "fitzone-api",
  JWT_AUDIENCE: "fitzone-web", COOKIE_NAME: "qa_access", CSRF_COOKIE_NAME: "qa_csrf",
  RATE_LIMIT_STORE: "redis", REDIS_URL: "rediss://cache.example.test:6379/0",
  REDIS_USERNAME: "default", REDIS_PASSWORD: secret(),
  MEDIA_STORAGE: "cloudinary", CLOUDINARY_CLOUD_NAME: "qa", CLOUDINARY_API_KEY: "123",
  CLOUDINARY_API_SECRET: secret(), EMAIL_PROVIDER: "resend", RESEND_API_KEY: "re_" + secret(),
  EMAIL_FROM: "qa@example.test", CONTACT_RECIPIENT_EMAIL: "owner@example.test",
  RAZORPAY_KEY_ID: "rzp_test_qa", RAZORPAY_KEY_SECRET: secret(), RAZORPAY_WEBHOOK_SECRET: secret(),
};

function validate(values) {
  const cwd = mkdtempSync(join(tmpdir(), "fitzone-env-"));
  try {
    // Only import the parser. No sockets are opened and dotenv sees an empty cwd.
    const result = spawnSync(process.execPath, ["--input-type=module", "-e",
      `import config from "${envModule.href}"; if (!config.PORT) process.exit(2);`], {
      env: { ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {}), ...values },
      cwd, windowsHide: true, encoding: "utf8",
    });
    if (result.error) throw result.error;
    return result;
  } finally {
    rmdirSync(cwd);
  }
}

test("Render configuration and local template validate with synthetic secrets", () => {
  const local = Object.fromEntries([...template.matchAll(/^([A-Z_]+)=(.*)$/gm)].map(([, key, value]) => [key, value.trim()]));
  assert.equal(validate({ ...local, JWT_ACCESS_SECRET: secret() }).status, 0);
  for (const hops of ["1", "2"]) {
    assert.equal(validate({ ...production, TRUST_PROXY_HOPS: hops }).status, 0);
  }
});

test("invalid production values fail closed without exposing secrets", () => {
  for (const [key, value] of Object.entries({
    CLIENT_URL: "http://localhost:5173", TRUST_PROXY_HOPS: "3",
    CSRF_COOKIE_NAME: production.COOKIE_NAME, JWT_ACCESS_EXPIRES_IN: "15",
    RATE_LIMIT_STORE: "memory", REDIS_PASSWORD: "", MEDIA_STORAGE: "local",
    CLOUDINARY_API_SECRET: "", EMAIL_FROM: "", RAZORPAY_KEY_SECRET: "",
  })) {
    const result = validate({ ...production, [key]: value });
    assert.equal(result.status, 1, key);
    assert.match(result.stderr, /Invalid environment configuration/);
    assert.ok(!result.stderr.includes(production.JWT_ACCESS_SECRET));
  }
});

test("server example includes every application key and no test switches", () => {
  const code = readFileSync(envModule, "utf8");
  const keys = [...code.matchAll(/process\.env\.([A-Z_]+)/g)]
    .map(([, key]) => key).filter((key) => key !== "NODE_TEST_CONTEXT");
  const listed = [...template.matchAll(/^(?:# )?([A-Z_]+)=/gm)].map(([, key]) => key);
  assert.deepEqual(listed.sort(), [...new Set(keys)].sort());
});
