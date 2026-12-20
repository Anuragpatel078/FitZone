import dotenv from "dotenv";

const isTestProcess =
  process.env.NODE_ENV === "test"
  || process.env.NODE_TEST_CONTEXT !== undefined;

if (!isTestProcess) {
  dotenv.config();
}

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

const isValidEmailHeader = (value) => {
  if (
    typeof value !== "string"
    || value.length > 320
    || /[\r\n\u0000-\u001f\u007f]/.test(value)
  ) {
    return false;
  }

  const match = /^(?:[^<>]*<([^<>]+)>|([^<>]+))$/.exec(value);
  const address = match?.[1]?.trim() || match?.[2]?.trim();
  return Boolean(
    address
    && /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(address)
  );
};

export const isValidJwtDuration = (value) => {
  if (typeof value !== "string" || !/^[1-9]\d*[smhd]$/i.test(value)) return false;
  const unitMs = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  const ms = Number(value.slice(0, -1)) * unitMs[value.at(-1).toLowerCase()];
  return Number.isSafeInteger(ms) && Number.isFinite(new Date(Date.now() + ms).getTime());
};

export const validateEmailConfiguration = ({
  provider = "none",
  apiKey,
  from,
  replyTo,
  contactRecipient,
}) => {
  const errors = [];
  const normalizedApiKey =
    typeof apiKey === "string" ? apiKey.trim() : apiKey;
  const normalizedFrom =
    typeof from === "string" ? from.trim() : from;
  const normalizedReplyTo =
    typeof replyTo === "string" ? replyTo.trim() : replyTo;

  if (
    normalizedApiKey
    && !/^re_[A-Za-z0-9_-]{1,253}$/.test(normalizedApiKey)
  ) {
    errors.push("RESEND_API_KEY must be a valid Resend API key.");
  }

  if (provider === "resend") {
    if (!normalizedApiKey) errors.push("RESEND_API_KEY is required when EMAIL_PROVIDER=resend.");
    if (!normalizedFrom) errors.push("EMAIL_FROM is required when EMAIL_PROVIDER=resend.");
    if (!contactRecipient?.trim()) {
      errors.push("CONTACT_RECIPIENT_EMAIL is required when EMAIL_PROVIDER=resend.");
    }
  }
  if (normalizedFrom && !isValidEmailHeader(from)) {
    errors.push(
      "EMAIL_FROM must be a valid sender email address, optionally with a display name."
    );
  }

  if (normalizedReplyTo && !isValidEmailHeader(replyTo)) {
    errors.push(
      "EMAIL_REPLY_TO must be a valid reply-to email address, optionally with a display name."
    );
  }

  const normalizedContactRecipient =
    typeof contactRecipient === "string"
      ? contactRecipient.trim()
      : contactRecipient;
  if (
    normalizedContactRecipient
    && !isValidEmailHeader(contactRecipient)
  ) {
    errors.push(
      "CONTACT_RECIPIENT_EMAIL must be a valid server-side recipient email address."
    );
  }

  return errors;
};

export const validateClientUrl = ({ nodeEnv, clientUrl }) => {
  const errors = [];
  let parsedClientUrl;

  try {
    parsedClientUrl = new URL(clientUrl);
  } catch {
    errors.push(
      "CLIENT_URL must be a canonical HTTP or HTTPS origin without a path, credentials, query, or fragment."
    );
    return errors;
  }

  if (
    !["http:", "https:"].includes(parsedClientUrl.protocol)
    || !parsedClientUrl.hostname
    || parsedClientUrl.hostname.includes("*")
    || parsedClientUrl.origin !== clientUrl
    || parsedClientUrl.username
    || parsedClientUrl.password
    || parsedClientUrl.search
    || parsedClientUrl.hash
  ) {
    errors.push(
      "CLIENT_URL must be a canonical HTTP or HTTPS origin without a path, credentials, query, or fragment."
    );
  }

  if (
    nodeEnv === "production"
    && parsedClientUrl.protocol !== "https:"
  ) {
    errors.push("CLIENT_URL must use HTTPS in production.");
  }

  return errors;
};

export const parseClientAllowedOrigins = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }

  return value.split(",").map((origin) => origin.trim());
};

export const validateClientAllowedOrigins = ({ nodeEnv, origins }) => {
  if (!Array.isArray(origins)) {
    return [
      "CLIENT_ALLOWED_ORIGINS must be a comma-separated list of exact origins.",
    ];
  }

  if (origins.length > 10 || origins.some((origin) => !origin)) {
    return [
      "CLIENT_ALLOWED_ORIGINS must contain at most 10 non-empty exact origins.",
    ];
  }

  return origins.flatMap((origin) =>
    validateClientUrl({ nodeEnv, clientUrl: origin }).length > 0
      ? [
          "CLIENT_ALLOWED_ORIGINS entries must be canonical origins without wildcards; production entries must use HTTPS.",
        ]
      : []
  );
};

export const isAllowedClientOrigin = (origin, allowedOrigins) =>
  !origin || allowedOrigins.includes(origin);

export const validateRateLimitConfiguration = ({
  nodeEnv,
  store,
  redisUrl,
  redisUsername,
  redisPassword,
  connectTimeoutMs,
}) => {
  const errors = [];
  const normalizedStore =
    typeof store === "string" ? store.trim().toLowerCase() : store;
  const normalizedUrl =
    typeof redisUrl === "string" ? redisUrl.trim() : redisUrl;
  const hasRedisPassword =
    typeof redisPassword === "string" && redisPassword.length > 0;

  if (!["memory", "redis"].includes(normalizedStore)) {
    errors.push("RATE_LIMIT_STORE must be either memory or redis.");
  }

  if (nodeEnv === "production" && normalizedStore !== "redis") {
    errors.push("RATE_LIMIT_STORE must be redis in production.");
  }

  if (normalizedStore === "redis" && !normalizedUrl) {
    errors.push("REDIS_URL is required when RATE_LIMIT_STORE is redis.");
  }

  if (normalizedUrl) {
    try {
      const parsedUrl = new URL(normalizedUrl);
      const databaseNumber = parsedUrl.pathname.slice(1);
      if (
        !["redis:", "rediss:"].includes(parsedUrl.protocol)
        || !parsedUrl.hostname
        || parsedUrl.username
        || parsedUrl.password
        || parsedUrl.search
        || parsedUrl.hash
        || !/^\/(?:0|[1-9]\d*)?$/.test(parsedUrl.pathname)
        || (
          databaseNumber
          && !Number.isSafeInteger(Number(databaseNumber))
        )
      ) {
        throw new Error("Unsupported Redis URL.");
      }
    } catch {
      errors.push(
        "REDIS_URL must be a valid redis:// or rediss:// URL without embedded credentials."
      );
    }
  }

  if (
    redisUsername
    && (
      typeof redisUsername !== "string"
      || redisUsername.length > 128
      || /[\u0000-\u0020\u007f]/.test(redisUsername)
    )
  ) {
    errors.push("REDIS_USERNAME must be a valid Redis ACL username.");
  }

  if (redisUsername && !hasRedisPassword) {
    errors.push("REDIS_PASSWORD is required when REDIS_USERNAME is set.");
  }

  if (
    nodeEnv === "production"
    && normalizedStore === "redis"
    && !hasRedisPassword
  ) {
    errors.push("REDIS_PASSWORD is required for production Redis.");
  }

  if (
    nodeEnv === "production"
    && normalizedStore === "redis"
    && hasRedisPassword
    && redisPassword.length < 32
  ) {
    errors.push(
      "REDIS_PASSWORD must be at least 32 characters in production."
    );
  }

  if (
    hasRedisPassword
    && redisPassword.length > 1024
  ) {
    errors.push("REDIS_PASSWORD is longer than supported.");
  }

  if (
    hasRedisPassword
    && /[\u0000-\u001f\u007f]/.test(redisPassword)
  ) {
    errors.push("REDIS_PASSWORD must not contain control characters.");
  }

  if (
    !Number.isInteger(connectTimeoutMs)
    || connectTimeoutMs < 500
    || connectTimeoutMs > 30_000
  ) {
    errors.push(
      "REDIS_CONNECT_TIMEOUT_MS must be an integer between 500 and 30000."
    );
  }

  return errors;
};

export const validateMediaStorageConfiguration = ({
  nodeEnv,
  storage,
  cloudName,
  apiKey,
  apiSecret,
}) => {
  const errors = [];
  const normalizedStorage =
    typeof storage === "string" ? storage.trim().toLowerCase() : storage;
  const credentials = [cloudName, apiKey, apiSecret];
  const configuredCredentials = credentials.filter(
    (value) => typeof value === "string" && value.length > 0
  ).length;

  if (!["local", "cloudinary"].includes(normalizedStorage)) {
    errors.push("MEDIA_STORAGE must be either local or cloudinary.");
  }

  if (nodeEnv === "production" && normalizedStorage !== "cloudinary") {
    errors.push("MEDIA_STORAGE must be cloudinary in production.");
  }

  if (
    configuredCredentials > 0
    && configuredCredentials !== credentials.length
  ) {
    errors.push(
      "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be configured together."
    );
  }

  if (normalizedStorage === "cloudinary" && configuredCredentials !== 3) {
    errors.push(
      "Cloudinary credentials are required when MEDIA_STORAGE is cloudinary."
    );
  }

  if (
    typeof cloudName === "string"
    && cloudName
    && (
      cloudName.length > 128
      || !/^[A-Za-z0-9_-]+$/.test(cloudName)
    )
  ) {
    errors.push("CLOUDINARY_CLOUD_NAME is invalid.");
  }

  for (const [name, value] of [
    ["CLOUDINARY_API_KEY", apiKey],
    ["CLOUDINARY_API_SECRET", apiSecret],
  ]) {
    if (
      typeof value === "string"
      && (
        value.length > 512
        || /[\u0000-\u001f\u007f]/.test(value)
      )
    ) {
      errors.push(`${name} is invalid.`);
    }
  }

  if (
    typeof apiKey === "string"
    && apiKey
    && !/^[A-Za-z0-9_-]{1,128}$/.test(apiKey)
  ) {
    errors.push("CLOUDINARY_API_KEY is invalid.");
  }

  if (
    typeof apiSecret === "string"
    && apiSecret.length > 0
    && (
      apiSecret.length < 16
      || /[\u0000-\u0020\u007f]/.test(apiSecret)
    )
  ) {
    errors.push(
      "CLOUDINARY_API_SECRET must be at least 16 characters and contain no whitespace."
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
  const clientAllowedOrigins = parseClientAllowedOrigins(
    process.env.CLIENT_ALLOWED_ORIGINS
  );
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
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || null;
  const emailFrom = process.env.EMAIL_FROM?.trim() || null;
  const emailReplyTo = process.env.EMAIL_REPLY_TO?.trim() || null;
  const contactRecipient =
    process.env.CONTACT_RECIPIENT_EMAIL?.trim() || null;
  const contactRateLimitMax = Number(
    process.env.CONTACT_RATE_LIMIT_MAX ?? 5
  );
  const contactRateLimitWindowMs = Number(
    process.env.CONTACT_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000
  );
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
  const rateLimitStore =
    process.env.RATE_LIMIT_STORE?.trim().toLowerCase()
    || (nodeEnv === "production" ? "redis" : "memory");
  const redisUrl = process.env.REDIS_URL?.trim() || null;
  const redisUsername = process.env.REDIS_USERNAME?.trim() || null;
  const redisPassword = process.env.REDIS_PASSWORD || null;
  const redisConnectTimeoutMs = Number(
    process.env.REDIS_CONNECT_TIMEOUT_MS ?? 5000
  );
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 1);
  const mediaStorage =
    process.env.MEDIA_STORAGE?.trim().toLowerCase()
    || (nodeEnv === "production" ? "cloudinary" : "local");
  const cloudinaryCloudName =
    process.env.CLOUDINARY_CLOUD_NAME?.trim() || null;
  const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY?.trim() || null;
  const cloudinaryApiSecret =
    process.env.CLOUDINARY_API_SECRET?.trim() || null;
  const mediaCleanupMinAgeMs = Number(
    process.env.MEDIA_CLEANUP_MIN_AGE_MS ?? 30 * 24 * 60 * 60 * 1000
  );
  const mediaCleanupBatchLimit = Number(
    process.env.MEDIA_CLEANUP_BATCH_LIMIT ?? 50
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

  if (![1, 2].includes(trustProxyHops)) {
    errors.push("TRUST_PROXY_HOPS must be either 1 or 2.");
  }

  if (!["development", "production", "test"].includes(nodeEnv)) {
    errors.push(
      "NODE_ENV must be one of: development, production, or test."
    );
  }

  errors.push(...validateClientUrl({ nodeEnv, clientUrl }));
  errors.push(
    ...validateClientAllowedOrigins({
      nodeEnv,
      origins: clientAllowedOrigins,
    })
  );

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
    !isValidJwtDuration(jwtAccessExpiresIn)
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
    csrfCookieName === cookieName ||
    typeof csrfCookieName !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(csrfCookieName)
  ) {
    errors.push(
      "CSRF_COOKIE_NAME must differ from COOKIE_NAME and contain only letters, numbers, underscores, or hyphens."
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
    ...validateEmailConfiguration({
      provider: emailProvider,
      apiKey: resendApiKey,
      from: process.env.EMAIL_FROM,
      replyTo: process.env.EMAIL_REPLY_TO,
      contactRecipient: process.env.CONTACT_RECIPIENT_EMAIL,
    })
  );


  errors.push(
    ...validateRazorpayConfiguration({
      keyId: razorpayKeyId,
      keySecret: razorpayKeySecret,
      webhookSecret: razorpayWebhookSecret,
    })
  );

  errors.push(
    ...validateRateLimitConfiguration({
      nodeEnv,
      store: rateLimitStore,
      redisUrl,
      redisUsername,
      redisPassword,
      connectTimeoutMs: redisConnectTimeoutMs,
    })
  );

  errors.push(
    ...validateMediaStorageConfiguration({
      nodeEnv,
      storage: mediaStorage,
      cloudName: cloudinaryCloudName,
      apiKey: cloudinaryApiKey,
      apiSecret: cloudinaryApiSecret,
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
    ["CONTACT_RATE_LIMIT_MAX", contactRateLimitMax],
    ["CONTACT_RATE_LIMIT_WINDOW_MS", contactRateLimitWindowMs],
    ["MEDIA_CLEANUP_MIN_AGE_MS", mediaCleanupMinAgeMs],
    ["MEDIA_CLEANUP_BATCH_LIMIT", mediaCleanupBatchLimit],
    ["ACCOUNT_LOCKOUT_THRESHOLD", accountLockoutThreshold],
    ["ACCOUNT_LOCKOUT_DURATION_MS", accountLockoutDurationMs],
  ];

  for (const [name, value] of positiveIntegerConfigs) {
    if (!Number.isInteger(value) || value < 1) {
      errors.push(`${name} must be a positive integer.`);
    }
  }

  if (
    mediaCleanupMinAgeMs < 60 * 60 * 1000
  ) {
    errors.push(
      "MEDIA_CLEANUP_MIN_AGE_MS must be at least 3600000."
    );
  }
  if (
    mediaCleanupBatchLimit > 500
  ) {
    errors.push(
      "MEDIA_CLEANUP_BATCH_LIMIT must not exceed 500."
    );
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
    CLIENT_ALLOWED_ORIGINS: clientAllowedOrigins,
    NODE_ENV: nodeEnv,
    MONGODB_URI: mongoUri,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_ACCESS_EXPIRES_IN: jwtAccessExpiresIn,
    COOKIE_NAME: cookieName,
    CSRF_COOKIE_NAME: csrfCookieName,
    JWT_ISSUER: jwtIssuer,
    JWT_AUDIENCE: jwtAudience,
    EMAIL_PROVIDER: emailProvider,
    RESEND_API_KEY: resendApiKey,
    EMAIL_FROM: emailFrom,
    EMAIL_REPLY_TO: emailReplyTo,
    CONTACT_RECIPIENT_EMAIL: contactRecipient,
    CONTACT_RATE_LIMIT_MAX: contactRateLimitMax,
    CONTACT_RATE_LIMIT_WINDOW_MS: contactRateLimitWindowMs,
    RAZORPAY_KEY_ID: razorpayKeyId,
    RAZORPAY_KEY_SECRET: razorpayKeySecret,
    RAZORPAY_WEBHOOK_SECRET: razorpayWebhookSecret,
    RATE_LIMIT_STORE: rateLimitStore,
    REDIS_URL: redisUrl,
    REDIS_USERNAME: redisUsername,
    REDIS_PASSWORD: redisPassword,
    REDIS_CONNECT_TIMEOUT_MS: redisConnectTimeoutMs,
    TRUST_PROXY_HOPS: trustProxyHops,
    MEDIA_STORAGE: mediaStorage,
    CLOUDINARY_CLOUD_NAME: cloudinaryCloudName,
    CLOUDINARY_API_KEY: cloudinaryApiKey,
    CLOUDINARY_API_SECRET: cloudinaryApiSecret,
    LOGIN_RATE_LIMIT_MAX: loginRateLimitMax,
    LOGIN_RATE_LIMIT_WINDOW_MS: loginRateLimitWindowMs,
    REGISTRATION_RATE_LIMIT_MAX: registrationRateLimitMax,
    REGISTRATION_RATE_LIMIT_WINDOW_MS:
      registrationRateLimitWindowMs,
    PASSWORD_RESET_RATE_LIMIT_MAX: passwordResetRateLimitMax,
    PASSWORD_RESET_RATE_LIMIT_WINDOW_MS:
      passwordResetRateLimitWindowMs,
    MEDIA_CLEANUP_MIN_AGE_MS: mediaCleanupMinAgeMs,
    MEDIA_CLEANUP_BATCH_LIMIT: mediaCleanupBatchLimit,
    ACCOUNT_LOCKOUT_THRESHOLD: accountLockoutThreshold,
    ACCOUNT_LOCKOUT_DURATION_MS: accountLockoutDurationMs,
  };
};

const env = Object.freeze(validateEnvironment());

export default env;
