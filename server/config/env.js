import dotenv from "dotenv";

dotenv.config();

const requiredEnvironmentVariables = [
  "PORT",
  "CLIENT_URL",
  "NODE_ENV",
  "MONGODB_URI",
  "JWT_ACCESS_SECRET",
  "JWT_ACCESS_EXPIRES_IN",
  "COOKIE_NAME",
  "JWT_ISSUER",
  "JWT_AUDIENCE",
];

export const validateRazorpayConfiguration = ({
  keyId,
  keySecret,
  webhookSecret,
}) => {
  const errors = [];
  const normalizedKeyId =
    typeof keyId === "string" ? keyId.trim() : keyId;
  const normalizedKeySecret =
    typeof keySecret === "string" ? keySecret.trim() : keySecret;
  const normalizedWebhookSecret =
    typeof webhookSecret === "string"
      ? webhookSecret.trim()
      : webhookSecret;
  const hasKeyId =
    normalizedKeyId !== null
    && normalizedKeyId !== undefined
    && normalizedKeyId !== "";
  const hasKeySecret =
    normalizedKeySecret !== null
    && normalizedKeySecret !== undefined
    && normalizedKeySecret !== "";

  if (hasKeyId !== hasKeySecret) {
    errors.push(
      "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured together."
    );
  }

  if (
    hasKeyId
    && (
      typeof normalizedKeyId !== "string"
      || !/^rzp_(?:test|live)_[A-Za-z0-9_-]{1,128}$/.test(
        normalizedKeyId
      )
    )
  ) {
    errors.push(
      "RAZORPAY_KEY_ID must be a valid Razorpay test or live key ID."
    );
  }

  if (
    hasKeySecret
    && (
      typeof normalizedKeySecret !== "string"
      || normalizedKeySecret.length > 512
    )
  ) {
    errors.push("RAZORPAY_KEY_SECRET is longer than supported.");
  }

  if (
    normalizedWebhookSecret !== null
    && normalizedWebhookSecret !== undefined
    && (
      typeof normalizedWebhookSecret !== "string"
      || normalizedWebhookSecret.length < 16
      || normalizedWebhookSecret.length > 512
    )
  ) {
    errors.push(
      "RAZORPAY_WEBHOOK_SECRET must be between 16 and 512 characters when set."
    );
  }

  if (
    normalizedWebhookSecret
    && (!hasKeyId || !hasKeySecret)
  ) {
    errors.push(
      "Razorpay webhook processing requires the Razorpay key pair for provider verification."
    );
  }

  return errors;
};

const hasWeakJwtSecret = (secret) => {
  if (new Set(secret).size < 4) {
    return true;
  }

  for (
    let patternLength = 1;
    patternLength <= Math.floor(secret.length / 2);
    patternLength += 1
  ) {
    if (
      secret.length % patternLength === 0 &&
      secret ===
        secret.slice(0, patternLength).repeat(secret.length / patternLength)
    ) {
      return true;
    }
  }

  return /^(?:change[-_]?me|replace[-_]?with|jwt[-_]?secret|secret)$/i.test(
    secret
  );
};

const validateEnvironment = () => {
  const errors = [];
  const port = Number(process.env.PORT);
  const nodeEnv = process.env.NODE_ENV;
  const clientUrl = process.env.CLIENT_URL;
  const mongoUri = process.env.MONGODB_URI;
  const jwtAccessSecret = process.env.JWT_ACCESS_SECRET;
  const jwtAccessExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN;
  const cookieName = process.env.COOKIE_NAME;
  const jwtIssuer = process.env.JWT_ISSUER;
  const jwtAudience = process.env.JWT_AUDIENCE;
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.trim() || null;
  const razorpayKeySecret =
    process.env.RAZORPAY_KEY_SECRET?.trim() || null;
  const razorpayWebhookSecret =
    process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || null;
  const csrfCookieName =
    process.env.CSRF_COOKIE_NAME || "fitzone_csrf_token";
  const emailProvider = process.env.EMAIL_PROVIDER || "none";
  const loginRateLimitMax = Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 5);
  const loginRateLimitWindowMs = Number(
    process.env.LOGIN_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000
  );
  const registrationRateLimitMax = Number(
    process.env.REGISTRATION_RATE_LIMIT_MAX ?? 5
  );
  const registrationRateLimitWindowMs = Number(
    process.env.REGISTRATION_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000
  );
  const passwordResetRateLimitMax = Number(
    process.env.PASSWORD_RESET_RATE_LIMIT_MAX ?? 3
  );
  const passwordResetRateLimitWindowMs = Number(
    process.env.PASSWORD_RESET_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000
  );
  const accountLockoutThreshold = Number(
    process.env.ACCOUNT_LOCKOUT_THRESHOLD ?? 10
  );
  const accountLockoutDurationMs = Number(
    process.env.ACCOUNT_LOCKOUT_DURATION_MS ?? 15 * 60 * 1000
  );

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    errors.push("PORT must be an integer between 1 and 65535.");
  }

  try {
    const parsedClientUrl = new URL(clientUrl);

    if (!["http:", "https:"].includes(parsedClientUrl.protocol)) {
      throw new Error("Unsupported protocol");
    }
  } catch {
    errors.push("CLIENT_URL must be a valid HTTP or HTTPS URL.");
  }

  if (!["development", "production", "test"].includes(nodeEnv)) {
    errors.push(
      "NODE_ENV must be one of: development, production, or test."
    );
  }

  if (
    typeof mongoUri !== "string" ||
    !/^mongodb(?:\+srv)?:\/\/\S+$/i.test(mongoUri)
  ) {
    errors.push(
      "MONGODB_URI must be a valid mongodb:// or mongodb+srv:// connection string."
    );
  }

  if (
    typeof jwtAccessSecret !== "string" ||
    jwtAccessSecret.length < 32 ||
    hasWeakJwtSecret(jwtAccessSecret)
  ) {
    errors.push(
      "JWT_ACCESS_SECRET must be at least 32 characters and sufficiently strong."
    );
  }

  if (
    typeof jwtAccessExpiresIn !== "string" ||
    !/^(?:\d+[smhd]|[1-9]\d*)$/i.test(jwtAccessExpiresIn)
  ) {
    errors.push(
      "JWT_ACCESS_EXPIRES_IN must be a positive duration such as 15m or 1h."
    );
  }

  if (
    typeof cookieName !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(cookieName)
  ) {
    errors.push(
      "COOKIE_NAME must contain only letters, numbers, underscores, or hyphens."
    );
  }

  if (
    typeof jwtIssuer !== "string" ||
    !jwtIssuer.trim()
  ) {
    errors.push("JWT_ISSUER must be a non-empty string.");
  }

  if (
    typeof jwtAudience !== "string" ||
    !jwtAudience.trim()
  ) {
    errors.push("JWT_AUDIENCE must be a non-empty string.");
  }

  if (
    typeof csrfCookieName !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(csrfCookieName)
  ) {
    errors.push(
      "CSRF_COOKIE_NAME must contain only letters, numbers, underscores, or hyphens."
    );
  }

  if (
    typeof emailProvider !== "string" ||
    !["none", "resend"].includes(emailProvider)
  ) {
    errors.push(
      "EMAIL_PROVIDER must be one of: none or resend."
    );
  }

  errors.push(
    ...validateRazorpayConfiguration({
      keyId: razorpayKeyId,
      keySecret: razorpayKeySecret,
      webhookSecret: razorpayWebhookSecret,
    })
  );

  const positiveIntegerConfigs = [
    ["LOGIN_RATE_LIMIT_MAX", loginRateLimitMax],
    ["LOGIN_RATE_LIMIT_WINDOW_MS", loginRateLimitWindowMs],
    ["REGISTRATION_RATE_LIMIT_MAX", registrationRateLimitMax],
    [
      "REGISTRATION_RATE_LIMIT_WINDOW_MS",
      registrationRateLimitWindowMs,
    ],
    ["PASSWORD_RESET_RATE_LIMIT_MAX", passwordResetRateLimitMax],
    [
      "PASSWORD_RESET_RATE_LIMIT_WINDOW_MS",
      passwordResetRateLimitWindowMs,
    ],
    ["ACCOUNT_LOCKOUT_THRESHOLD", accountLockoutThreshold],
    ["ACCOUNT_LOCKOUT_DURATION_MS", accountLockoutDurationMs],
  ];

  for (const [name, value] of positiveIntegerConfigs) {
    if (!Number.isInteger(value) || value < 1) {
      errors.push(`${name} must be a positive integer.`);
    }
  }

  const missingVariables = requiredEnvironmentVariables.filter(
    (variable) => !process.env[variable]
  );

  if (missingVariables.length > 0) {
    errors.push(`Missing required variables: ${missingVariables.join(", ")}.`);
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n${errors
        .map((error) => `- ${error}`)
        .join("\n")}`
    );
  }

  return {
    PORT: port,
    CLIENT_URL: clientUrl,
    NODE_ENV: nodeEnv,
    MONGODB_URI: mongoUri,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_ACCESS_EXPIRES_IN: jwtAccessExpiresIn,
    COOKIE_NAME: cookieName,
    CSRF_COOKIE_NAME: csrfCookieName,
    JWT_ISSUER: jwtIssuer,
    JWT_AUDIENCE: jwtAudience,
    EMAIL_PROVIDER: emailProvider,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RAZORPAY_KEY_ID: razorpayKeyId,
    RAZORPAY_KEY_SECRET: razorpayKeySecret,
    RAZORPAY_WEBHOOK_SECRET: razorpayWebhookSecret,
    LOGIN_RATE_LIMIT_MAX: loginRateLimitMax,
    LOGIN_RATE_LIMIT_WINDOW_MS: loginRateLimitWindowMs,
    REGISTRATION_RATE_LIMIT_MAX: registrationRateLimitMax,
    REGISTRATION_RATE_LIMIT_WINDOW_MS:
      registrationRateLimitWindowMs,
    PASSWORD_RESET_RATE_LIMIT_MAX: passwordResetRateLimitMax,
    PASSWORD_RESET_RATE_LIMIT_WINDOW_MS:
      passwordResetRateLimitWindowMs,
    ACCOUNT_LOCKOUT_THRESHOLD: accountLockoutThreshold,
    ACCOUNT_LOCKOUT_DURATION_MS: accountLockoutDurationMs,
  };
};

const env = Object.freeze(validateEnvironment());

export default env;
