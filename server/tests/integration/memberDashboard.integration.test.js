import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";
import test from "node:test";
import Attendance from "../../models/Attendance.js";
import Gym from "../../models/Gym.js";
import Invoice from "../../models/Invoice.js";
import Membership from "../../models/Membership.js";
import MembershipPlan from "../../models/MembershipPlan.js";
import Notification from "../../models/Notification.js";
import Payment from "../../models/Payment.js";
import User from "../../models/User.js";
import { testMongoConfig, assertSafeTestMongoUri } from "./testDatabaseConfig.js";
import { comparePassword, hashPassword } from "../../utils/password.js";
import { getAvailableTestPort } from "./testPorts.js";

const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CLIENT_ROOT = resolve(SERVER_ROOT, "..", "client");
const API_PORT = await getAvailableTestPort();
const VITE_PORT = await getAvailableTestPort([API_PORT]);
const API_BASE_URL = `http://127.0.0.1:${API_PORT}/api/v1`;
const BROWSER_BASE_URL = `http://127.0.0.1:${VITE_PORT}`;
const ACCESS_COOKIE_NAME = "fitzone_it_access";
const CSRF_COOKIE_NAME = "fitzone_it_csrf";
const INITIAL_PASSWORD = "FitZone#TempMemberA9";
const BROWSER_CHANGED_PASSWORD = "FitZone#BrowserChangedA9";
const API_CHANGED_PASSWORD = "FitZone#ApiChangedB9";
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const trackedIds = {
  users: [],
  gyms: [],
  plans: [],
  memberships: [],
  payments: [],
  invoices: [],
  attendance: [],
  notifications: [],
};
const authFlowEmails = [];

const delay = (milliseconds) =>
  new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));

const createTracked = async (model, bucket, fields) => {
  const document = await model.create(fields);
  trackedIds[bucket].push(document._id);
  return document;
};

const assertPortAvailable = async (port) => {
  const probe = createServer();

  await new Promise((resolveListen, rejectListen) => {
    probe.once("error", () => {
      rejectListen(new Error(`Required local test port ${port} is unavailable.`));
    });
    probe.listen(port, "127.0.0.1", () => {
      probe.close((error) => {
        if (error) {
          rejectListen(error);
          return;
        }
        resolveListen();
      });
    });
  });
};

const createIsolatedChildEnvironment = ({
  tempDirectory,
  port,
  clientUrl,
  includeVite = false,
}) => {
  const environment = {};

  for (const key of [
    "PATH",
    "SystemRoot",
    "WINDIR",
    "COMSPEC",
    "PATHEXT",
  ]) {
    if (process.env[key]) {
      environment[key] = process.env[key];
    }
  }

  environment.TEMP = tempDirectory;
  environment.TMP = tempDirectory;
  environment.NODE_OPTIONS = "";
  environment.DOTENV_CONFIG_PATH = join(tempDirectory, "fitzone-test-no-env");

  if (includeVite) {
    environment.NODE_ENV = "development";
    environment.VITE_API_BASE_URL = API_BASE_URL;
    return environment;
  }

  environment.PORT = String(port);
  environment.CLIENT_URL = clientUrl;
  environment.NODE_ENV = "test";
  environment.MONGODB_URI = testMongoConfig.uri;
  environment.JWT_ACCESS_SECRET = `${randomUUID().replaceAll("-", "")}${randomUUID().replaceAll("-", "")}`;
  environment.JWT_ACCESS_EXPIRES_IN = "30m";
  environment.COOKIE_NAME = ACCESS_COOKIE_NAME;
  environment.CSRF_COOKIE_NAME = CSRF_COOKIE_NAME;
  environment.JWT_ISSUER = "fitzone-member-integration-test";
  environment.JWT_AUDIENCE = "fitzone-member-integration-client";
  environment.EMAIL_PROVIDER = "resend";
  environment.RESEND_API_KEY = "re_test_integration";
  environment.EMAIL_FROM = "FITZONE <no-reply@example.test>";
  environment.EMAIL_REPLY_TO = "support@example.test";
  environment.CONTACT_RECIPIENT_EMAIL = "owner@example.test";
  environment.NODE_OPTIONS =
    `--import=${pathToFileURL(join(
      SERVER_ROOT,
      "tests",
      "integration",
      "mockResend.preload.js"
    )).href}`;
  environment.LOGIN_RATE_LIMIT_MAX = "1000";
  environment.LOGIN_RATE_LIMIT_WINDOW_MS = String(15 * 60 * 1000);
  return environment;
};

const startChild = (executable, args, options) => {
  const child = spawn(executable, args, {
    ...options,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.spawnFailure = null;
  child.startupOutput = "";
  const captureOutput = (chunk) => {
    child.startupOutput = `${child.startupOutput}${chunk.toString()}`.slice(-6000);
  };
  child.stdout.on("data", captureOutput);
  child.stderr.on("data", captureOutput);
  child.on("error", (error) => {
    child.spawnFailure = error;
  });

  return child;
};

const waitForHttp = async (child, url, expectedStatus, timeoutMilliseconds) => {
  const deadline = Date.now() + timeoutMilliseconds;

  while (Date.now() < deadline) {
    if (child.spawnFailure) {
      throw new Error("Could not start a local FITZONE test process.");
    }
    if (child.exitCode !== null || child.signalCode !== null) {
      const diagnostic = child.startupOutput.trim();
      throw new Error(
        `A local FITZONE test process exited before becoming ready.${diagnostic ? `\n${diagnostic}` : ""}`
      );
    }

    try {
      const response = await fetch(url);
      if (response.status === expectedStatus) {
        return;
      }
    } catch {
      // The service may need a short interval to bind after the process starts.
    }

    await delay(200);
  }

  throw new Error("A local FITZONE test service did not become ready in time.");
};

const stopChild = async (child) => {
  if (
    !child
    || !child.pid
    || child.spawnFailure
    || child.exitCode !== null
    || child.signalCode !== null
  ) {
    return;
  }

  const exited = new Promise((resolveExit) => {
    child.once("exit", resolveExit);
  });
  child.kill();

  const stopped = await Promise.race([
    exited.then(() => true),
    delay(5000).then(() => false),
  ]);
  if (!stopped) {
    child.kill("SIGKILL");
    await exited;
  }
};

const setCookieFromResponse = (response, cookieName) => {
  const cookieHeaders = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie")].filter(Boolean);
  const cookieHeader = cookieHeaders.find((value) =>
    value.startsWith(`${cookieName}=`)
  );

  assert.ok(cookieHeader, `Expected ${cookieName} cookie from the API.`);
  return cookieHeader.split(";", 1)[0];
};

const requestJson = async (path, {
  method = "GET",
  cookie,
  csrfToken,
  body,
} = {}) => {
  const headers = { Accept: "application/json" };
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Expected a JSON response from ${path}.`);
  }

  return { response, payload };
};

const login = async (email, password) => {
  const result = await requestJson("/auth/login", {
    method: "POST",
    body: { email, password },
  });

  assert.equal(
    result.response.status,
    200,
    `Test account login failed. ${result.payload?.message || ""}`
  );
  assert.equal(result.payload.success, true);
  return {
    cookie: setCookieFromResponse(result.response, ACCESS_COOKIE_NAME),
    payload: result.payload,
  };
};

const getCsrf = async (sessionCookie) => {
  const result = await requestJson("/auth/csrf-token", {
    cookie: sessionCookie,
  });

  assert.equal(result.response.status, 200);
  assert.equal(result.payload.success, true);
  assert.equal(typeof result.payload.data.csrfToken, "string");

  const csrfCookie = setCookieFromResponse(result.response, CSRF_COOKIE_NAME);
  return {
    cookie: `${sessionCookie}; ${csrfCookie}`,
    token: result.payload.data.csrfToken,
  };
};

const assertStatus = (result, statusCode) => {
  assert.equal(
    result.response.status,
    statusCode,
    `Expected HTTP ${statusCode} from the member API. ${result.payload?.message || ""}`
  );
};

const assertApiSuccess = (result) => {
  assert.equal(result.payload.success, true);
  assert.equal(typeof result.payload.data, "object");
};

const createUser = async (runId, suffix, role, passwordHash) =>
  createTracked(User, "users", {
    name: `Integration ${suffix} ${runId.slice(0, 8)}`,
    email: `${suffix}-${runId}@fitzone.test`,
    password: passwordHash,
    role,
    isActive: true,
    emailVerified: true,
    isEmailVerified: true,
    emailVerificationTokenHash: `verify-${suffix}-${runId}`,
    emailVerificationExpires: new Date(Date.now() + DAY_IN_MILLISECONDS),
    passwordResetTokenHash: `reset-${suffix}-${runId}`,
    passwordResetExpiresAt: new Date(Date.now() + DAY_IN_MILLISECONDS),
    tokenVersion: 0,
  });

const createFixture = async (runId) => {
  const initialPasswordHash = await hashPassword(INITIAL_PASSWORD);
  const memberA = await createUser(runId, "member-a", "user", initialPasswordHash);
  const memberB = await createUser(runId, "member-b", "user", initialPasswordHash);
  const emptyMember = await createUser(
    runId,
    "member-empty",
    "user",
    initialPasswordHash
  );
  const owner = await createUser(runId, "owner", "owner", initialPasswordHash);

  const gym = await createTracked(Gym, "gyms", {
    name: `Integration Gym ${runId}`,
    owner: owner._id,
    address: {
      line1: "1 Test Street",
      city: "Testville",
      state: "Test State",
      postalCode: "00000",
      country: "Testland",
    },
  });
  const plan = await createTracked(MembershipPlan, "plans", {
    name: `Integration Plan ${runId}`,
    description: "Isolated integration-test membership plan.",
    duration: 30,
    price: 2500,
    isActive: true,
    isPublished: false,
    gym: gym._id,
  });

  const now = new Date();
  const todayUtc = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  ));
  const yesterdayUtc = new Date(todayUtc.getTime() - DAY_IN_MILLISECONDS);
  const currentMembership = await createTracked(Membership, "memberships", {
    user: memberA._id,
    gym: gym._id,
    membershipPlan: plan._id,
    startDate: new Date(now.getTime() - 2 * DAY_IN_MILLISECONDS),
    endDate: new Date(now.getTime() + 28 * DAY_IN_MILLISECONDS),
    status: "active",
  });
  const previousMembership = await createTracked(Membership, "memberships", {
    user: memberA._id,
    gym: gym._id,
    membershipPlan: plan._id,
    startDate: new Date(now.getTime() - 90 * DAY_IN_MILLISECONDS),
    endDate: new Date(now.getTime() - 60 * DAY_IN_MILLISECONDS),
    status: "expired",
  });
  const memberBMembership = await createTracked(Membership, "memberships", {
    user: memberB._id,
    gym: gym._id,
    membershipPlan: plan._id,
    startDate: new Date(now.getTime() - 1 * DAY_IN_MILLISECONDS),
    endDate: new Date(now.getTime() + 29 * DAY_IN_MILLISECONDS),
    status: "active",
  });

  const paymentSecret = `test-provider-secret-${runId}`;
  const memberAPayment = await createTracked(Payment, "payments", {
    user: memberA._id,
    membership: currentMembership._id,
    amount: 2500,
    currency: "INR",
    status: "completed",
    razorpayOrderId: `order-${runId}`,
    razorpayPaymentId: `payment-${runId}`,
    idempotencyKey: `idempotency-${runId}`,
  });
  const memberASecondPayment = await createTracked(Payment, "payments", {
    user: memberA._id,
    membership: currentMembership._id,
    amount: 500,
    currency: "INR",
    status: "failed",
  });
  const memberBPayment = await createTracked(Payment, "payments", {
    user: memberB._id,
    membership: memberBMembership._id,
    amount: 2500,
    currency: "INR",
    status: "completed",
  });

  const invoice = await createTracked(Invoice, "invoices", {
    user: memberA._id,
    membership: currentMembership._id,
    gym: gym._id,
    payment: memberAPayment._id,
    paymentReference: `pay_${runId.replaceAll("-", "")}`,
    invoiceNumber: `FZ-2026-${runId.replace(/[^A-F\d]/gi, "").slice(0, 12).toUpperCase()}`,
    currency: "INR",
    amount: 2500,
    discount: 0,
    tax: 0,
    total: 2500,
    lines: [{
      description: "Monthly membership",
      quantity: 1,
      amount: 2500,
      discount: 0,
      tax: 0,
      total: 2500,
    }],
    status: "paid",
    billingSnapshot: {
      billedTo: {
        name: memberA.name,
        email: memberA.email,
      },
      billedBy: {
        gymName: gym.name,
        address: gym.address,
      },
      membership: {
        planName: "Monthly",
        startDate: currentMembership.startDate,
        endDate: currentMembership.endDate,
      },
      taxTreatment: "not_configured",
    },
    issuedAt: now,
  });

  const createAttendance = (user, attendanceDate, hours) =>
    createTracked(Attendance, "attendance", {
      user: user._id,
      gym: gym._id,
      attendanceDate,
      checkIn: new Date(attendanceDate.getTime() + hours * 60 * 60 * 1000),
      checkOut: new Date(attendanceDate.getTime() + (hours + 1) * 60 * 60 * 1000),
      method: "manual",
    });
  const memberATodayAttendance = await createAttendance(memberA, todayUtc, 8);
  const memberAYesterdayAttendance = await createAttendance(memberA, yesterdayUtc, 8);
  const memberBAttendance = await createAttendance(memberB, todayUtc, 9);

  const memberANotification = await createTracked(Notification, "notifications", {
    user: memberA._id,
    title: `Test notification ${runId}`,
    message: "Only visible to the isolated test member.",
    type: "membership",
    isRead: false,
  });
  const memberAReadNotification = await createTracked(Notification, "notifications", {
    user: memberA._id,
    title: `Read notification ${runId}`,
    message: "A read notification for pagination checks.",
    type: "general",
    isRead: true,
  });
  const memberBNotification = await createTracked(Notification, "notifications", {
    user: memberB._id,
    title: `Private member B ${runId}`,
    message: "Must not appear in member A responses.",
    type: "general",
    isRead: false,
  });

  return {
    memberA,
    memberB,
    emptyMember,
    owner,
    gym,
    plan,
    currentMembership,
    previousMembership,
    memberBMembership,
    memberAPayment,
    memberASecondPayment,
    memberBPayment,
    invoice,
    memberATodayAttendance,
    memberAYesterdayAttendance,
    memberBAttendance,
    memberANotification,
    memberAReadNotification,
    memberBNotification,
    paymentSecret,
    todayDate: todayUtc.toISOString().slice(0, 10),
    runId,
  };
};

const startServer = (tempDirectory) => {
  const serverFile = join(SERVER_ROOT, "server.js");
  return startChild(process.execPath, [serverFile], {
    cwd: tempDirectory,
    env: createIsolatedChildEnvironment({
      tempDirectory,
      port: API_PORT,
      clientUrl: BROWSER_BASE_URL,
    }),
  });
};

const startVite = async (tempDirectory) => {
  const viteFile = join(CLIENT_ROOT, "node_modules", "vite", "bin", "vite.js");
  const configFile = join(tempDirectory, "fitzone.integration.vite.config.mjs");
  const baseConfigUrl = pathToFileURL(
    join(CLIENT_ROOT, "vite.config.js")
  ).href;
  await writeFile(
    configFile,
    `import baseConfig from ${JSON.stringify(baseConfigUrl)};\nexport default { ...baseConfig, envDir: ${JSON.stringify(tempDirectory)} };\n`,
    { flag: "wx" }
  );
  return startChild(process.execPath, [
    viteFile,
    CLIENT_ROOT,
    "--config",
    configFile,
    "--host",
    "127.0.0.1",
    "--port",
    String(VITE_PORT),
    "--strictPort",
  ], {
    cwd: tempDirectory,
    env: createIsolatedChildEnvironment({
      tempDirectory,
      port: VITE_PORT,
      clientUrl: BROWSER_BASE_URL,
      includeVite: true,
    }),
  });
};

const waitForBrowserQa = async ({
  email,
  runId,
  signalPath,
  viteProcess,
}) => {
  if (!signalPath) {
    return;
  }

  const resolvedSignalPath = resolve(signalPath);
  const resolvedTempRoot = resolve(tmpdir()) + sep;
  if (!resolvedSignalPath.startsWith(resolvedTempRoot)) {
    throw new Error("Browser QA completion marker must be inside the OS temp directory.");
  }

  try {
    await stat(resolvedSignalPath);
    throw new Error("Browser QA completion marker already exists.");
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  console.log(`BROWSER_QA_READY ${email} ${BROWSER_BASE_URL}/login`);

  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    try {
      const marker = await readFile(resolvedSignalPath, "utf8");
      const markerValue = marker.trim();
      if (
        markerValue !== runId
        && markerValue !== `${runId}:password-changed`
      ) {
        throw new Error("Browser QA completion marker did not match this test run.");
      }
      return markerValue.endsWith(":password-changed");
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    if (viteProcess.exitCode !== null || viteProcess.signalCode !== null) {
      throw new Error("The isolated frontend server exited during browser QA.");
    }
    await delay(250);
  }

  throw new Error("Browser QA did not signal completion before the timeout.");
};

const cleanupTrackedRecords = async () => {
  for (const email of authFlowEmails) {
    const user = await User.findOne({ email }).select("_id");
    if (
      user
      && !trackedIds.users.some((id) => String(id) === String(user._id))
    ) {
      trackedIds.users.push(user._id);
    }
  }

  // Include only API side effects tied to this run's fixture IDs.
  const generatedNotifications = await Notification.find({
    user: { $in: trackedIds.users },
    sourceKey: { $in: trackedIds.users.map((id) => `registration:${id}`) },
  }).select("_id").lean();
  trackedIds.notifications.push(...generatedNotifications.map(({ _id }) => _id));

  const cleanupTargets = [
    [Invoice, trackedIds.invoices],
    [Payment, trackedIds.payments],
    [Attendance, trackedIds.attendance],
    [Notification, trackedIds.notifications],
    [Membership, trackedIds.memberships],
    [MembershipPlan, trackedIds.plans],
    [Gym, trackedIds.gyms],
    [User, trackedIds.users],
  ];
  const errors = [];

  for (const [model, ids] of cleanupTargets) {
    if (ids.length === 0) {
      continue;
    }
    try {
      await model.deleteMany({ _id: { $in: ids } });
    } catch (error) {
      errors.push(error);
    }
  }

  if (errors.length > 0) {
    throw new AggregateError(errors, "Could not clean all test-owned MongoDB records.");
  }
};

test("member APIs integrate with the isolated MongoDB and actual Express server", async (t) => {
  const runId = randomUUID();
  const fixtureEmail = `member-a-${runId}@fitzone.test`;
  const browserSignalPath = process.env.FITZONE_BROWSER_QA_DONE_FILE;
  let tempDirectory;
  let apiProcess;
  let viteProcess;
  let fixture;
  let browserPasswordChanged = false;
  let memberASession;
  let memberBSession;
  let emptyMemberSession;
  let ownerSession;

  assertSafeTestMongoUri(testMongoConfig.uri);
  assert.deepEqual(testMongoConfig, {
    uri: "mongodb://127.0.0.1:27018/fitzone_step1248_test",
    host: "127.0.0.1",
    port: 27018,
    databaseName: "fitzone_step1248_test",
  });
  if (browserSignalPath) {
    const resolvedSignalPath = resolve(browserSignalPath);
    const resolvedTempRoot = resolve(tmpdir()) + sep;
    if (!resolvedSignalPath.startsWith(resolvedTempRoot)) {
      throw new Error("Browser QA completion marker must be inside the OS temp directory.");
    }
  }

  try {
    await assertPortAvailable(API_PORT);
    if (browserSignalPath) {
      await assertPortAvailable(VITE_PORT);
    }

    tempDirectory = await mkdtemp(join(tmpdir(), "fitzone-member-api-"));
    try {
      await stat(join(tempDirectory, ".env"));
      throw new Error("Refusing to start integration services beside an environment file.");
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    await mongoose.connect(testMongoConfig.uri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true,
    });
    await mongoose.connection.db.admin().command({ ping: 1 });
    assert.equal(mongoose.connection.host, testMongoConfig.host);
    assert.equal(Number(mongoose.connection.port), testMongoConfig.port);
    assert.equal(
      mongoose.connection.db.databaseName,
      testMongoConfig.databaseName
    );

    fixture = await createFixture(runId);
    const storedMember = await User.findById(fixture.memberA._id)
      .select("+password +failedLoginAttempts +lockUntil")
      .lean();
    assert.ok(storedMember, "Member integration fixture was persisted.");
    assert.equal(storedMember.isActive, true);
    assert.equal(await comparePassword(INITIAL_PASSWORD, storedMember.password), true);
    assert.equal(storedMember.failedLoginAttempts ?? 0, 0);
    apiProcess = startServer(tempDirectory);
    await waitForHttp(
      apiProcess,
      `${API_BASE_URL}/health`,
      200,
      20_000
    );

    await t.test("live process and database readiness health checks are distinct", async () => {
      const live = await requestJson("/health");
      const ready = await requestJson("/health/ready");

      assertStatus(live, 200);
      assertStatus(ready, 200);
      assert.equal(ready.response.headers.get("cache-control"), "no-store");
    });

    await t.test("registration and recovery handle mocked Resend failures without losing active tokens", async () => {
      const failedEmail = `delivery-fail-${runId}@fitzone.test`;
      authFlowEmails.push(failedEmail);
      const failedRegistration = await requestJson("/auth/register", {
        method: "POST",
        body: {
          name: "Delivery Failure Member",
          email: failedEmail,
          phone: "+1 555 010 1111",
          password: INITIAL_PASSWORD,
        },
      });

      assertStatus(failedRegistration, 201);
      assert.equal(failedRegistration.payload.data.emailDeliveryStatus, "failed");
      assert.doesNotMatch(failedRegistration.payload.message, /email sent/i);
      assert.equal(
        failedRegistration.response.headers.get("x-fitzone-verification-token"),
        null
      );
      assert.doesNotMatch(JSON.stringify(failedRegistration.payload), /passwordResetTokenHash|emailVerificationTokenHash/);

      const failedUser = await User.findOne({ email: failedEmail }).select(
        "+emailVerificationTokenHash +emailVerificationExpires +passwordResetTokenHash +passwordResetExpiresAt"
      );
      assert.ok(failedUser);
      assert.equal(failedUser.isEmailVerified, false);
      assert.equal(typeof failedUser.emailVerificationTokenHash, "string");
      assert.ok(
        failedUser.emailVerificationExpires.getTime() - Date.now()
          > 23 * 60 * 60 * 1000
      );
      const previousResetHash = createHash("sha256")
        .update(`previous-reset-${runId}`)
        .digest("hex");
      const previousResetExpiry = new Date(Date.now() + 15 * 60 * 1000);
      failedUser.passwordResetTokenHash = previousResetHash;
      failedUser.passwordResetExpiresAt = previousResetExpiry;
      await failedUser.save();
      const originalVerificationHash = failedUser.emailVerificationTokenHash;
      const originalVerificationExpiry = failedUser.emailVerificationExpires;

      const failedResend = await requestJson("/auth/resend-verification", {
        method: "POST",
        body: { email: failedEmail },
      });
      assertStatus(failedResend, 200);
      const afterFailedResend = await User.findOne({ email: failedEmail }).select(
        "+emailVerificationTokenHash +emailVerificationExpires"
      );
      assert.equal(
        afterFailedResend.emailVerificationTokenHash,
        originalVerificationHash
      );
      assert.equal(
        afterFailedResend.emailVerificationExpires.getTime(),
        originalVerificationExpiry.getTime()
      );

      const failedReset = await requestJson("/auth/forgot-password", {
        method: "POST",
        body: { email: failedEmail },
      });
      assertStatus(failedReset, 200);
      assert.equal(
        failedReset.payload.message,
        "If an account exists for this email, password reset instructions may be available."
      );
      const afterFailedReset = await User.findOne({ email: failedEmail }).select(
        "+passwordResetTokenHash +passwordResetExpiresAt"
      );
      assert.equal(afterFailedReset.passwordResetTokenHash, previousResetHash);
      assert.equal(
        afterFailedReset.passwordResetExpiresAt.getTime(),
        previousResetExpiry.getTime()
      );

      const successfulEmail = `delivery-success-${runId}@fitzone.test`;
      authFlowEmails.push(successfulEmail);
      const successfulRegistration = await requestJson("/auth/register", {
        method: "POST",
        body: {
          name: "Delivery Success Member",
          email: successfulEmail,
          phone: "+1 555 010 2222",
          password: INITIAL_PASSWORD,
        },
      });
      assertStatus(successfulRegistration, 201);
      assert.equal(successfulRegistration.payload.data.emailDeliveryStatus, "sent");

      const beforeResend = await User.findOne({
        email: successfulEmail,
      }).select("+emailVerificationTokenHash");
      const successfulResend = await requestJson("/auth/resend-verification", {
        method: "POST",
        body: { email: successfulEmail },
      });
      assertStatus(successfulResend, 200);
      const afterResend = await User.findOne({
        email: successfulEmail,
      }).select("+emailVerificationTokenHash +emailVerificationExpires");
      assert.notEqual(
        afterResend.emailVerificationTokenHash,
        beforeResend.emailVerificationTokenHash
      );
      assert.ok(afterResend.emailVerificationExpires > new Date());
      assert.ok(
        afterResend.emailVerificationExpires.getTime() - Date.now()
          > 23 * 60 * 60 * 1000
      );

      const thirdResend = await requestJson("/auth/resend-verification", {
        method: "POST",
        body: { email: successfulEmail },
      });
      const rateLimitedResend = await requestJson("/auth/resend-verification", {
        method: "POST",
        body: { email: successfulEmail },
      });
      assertStatus(thirdResend, 200);
      assertStatus(rateLimitedResend, 429);

      const successfulReset = await requestJson("/auth/forgot-password", {
        method: "POST",
        body: { email: successfulEmail },
      });
      const unknownReset = await requestJson("/auth/forgot-password", {
        method: "POST",
        body: { email: `unknown-${runId}@fitzone.test` },
      });
      assertStatus(successfulReset, 200);
      assertStatus(unknownReset, 200);
      assert.deepEqual(successfulReset.payload, unknownReset.payload);
      const rateLimitedForgot = await requestJson("/auth/forgot-password", {
        method: "POST",
        body: { email: successfulEmail },
      });
      assertStatus(rateLimitedForgot, 429);
      const resetUser = await User.findOne({
        email: successfulEmail,
      }).select("+passwordResetTokenHash +passwordResetExpiresAt");
      assert.equal(typeof resetUser.passwordResetTokenHash, "string");
      assert.ok(resetUser.passwordResetExpiresAt > new Date());
      assert.ok(
        resetUser.passwordResetExpiresAt.getTime() - Date.now()
          <= 15 * 60 * 1000
      );
    });

    await t.test("verification and reset tokens expire, are single-use, and stay out of responses and logs", async () => {
      const verificationToken = `verification-token-${runId}`;
      const expiredVerificationToken = `expired-verification-${runId}`;
      const resetToken = `password-reset-token-${runId}`;
      const expiredResetToken = `expired-reset-${runId}`;
      const passwordHash = await hashPassword(INITIAL_PASSWORD);
      const validExpiry = new Date(Date.now() + 15 * 60 * 1000);
      const expiredAt = new Date(Date.now() - 1000);
      const verificationUser = await createTracked(User, "users", {
        name: `Verification Lifecycle ${runId}`,
        email: `verification-lifecycle-${runId}@fitzone.test`,
        password: passwordHash,
        role: "user",
        isEmailVerified: false,
        emailVerified: false,
        emailVerificationTokenHash: createHash("sha256")
          .update(verificationToken)
          .digest("hex"),
        emailVerificationExpires: validExpiry,
      });
      const expiredVerificationUser = await createTracked(User, "users", {
        name: `Expired Verification ${runId}`,
        email: `expired-verification-${runId}@fitzone.test`,
        password: passwordHash,
        role: "user",
        isEmailVerified: false,
        emailVerified: false,
        emailVerificationTokenHash: createHash("sha256")
          .update(expiredVerificationToken)
          .digest("hex"),
        emailVerificationExpires: expiredAt,
      });
      const resetUser = await createTracked(User, "users", {
        name: `Reset Lifecycle ${runId}`,
        email: `reset-lifecycle-${runId}@fitzone.test`,
        password: passwordHash,
        role: "user",
        tokenVersion: 0,
        passwordResetTokenHash: createHash("sha256")
          .update(resetToken)
          .digest("hex"),
        passwordResetExpiresAt: validExpiry,
      });
      const expiredResetUser = await createTracked(User, "users", {
        name: `Expired Reset ${runId}`,
        email: `expired-reset-${runId}@fitzone.test`,
        password: passwordHash,
        role: "user",
        passwordResetTokenHash: createHash("sha256")
          .update(expiredResetToken)
          .digest("hex"),
        passwordResetExpiresAt: expiredAt,
      });

      const verified = await requestJson(
        `/auth/verify-email?token=${encodeURIComponent(verificationToken)}`
      );
      assertStatus(verified, 200);
      assert.equal(
        verified.response.headers.get("cache-control"),
        "no-store, no-cache, must-revalidate, private"
      );
      assert.doesNotMatch(JSON.stringify(verified.payload), /token=|verification-token-/i);

      const verificationReplay = await requestJson(
        `/auth/verify-email?token=${encodeURIComponent(verificationToken)}`
      );
      const expiredVerification = await requestJson(
        `/auth/verify-email?token=${encodeURIComponent(expiredVerificationToken)}`
      );
      const invalidVerification = await requestJson(
        `/auth/verify-email?token=invalid-${runId}`
      );
      assertStatus(verificationReplay, 400);
      assertStatus(expiredVerification, 400);
      assertStatus(invalidVerification, 400);

      const verifiedRecord = await User.findById(verificationUser._id).select(
        "+emailVerificationTokenHash +emailVerificationExpires"
      );
      assert.equal(verifiedRecord.isEmailVerified, true);
      assert.equal(verifiedRecord.emailVerified, true);
      assert.equal(verifiedRecord.emailVerificationTokenHash, undefined);
      assert.equal(verifiedRecord.emailVerificationExpires, undefined);
      const expiredVerificationRecord = await User.findById(
        expiredVerificationUser._id
      ).select("+emailVerificationTokenHash");
      assert.equal(expiredVerificationRecord.isEmailVerified, false);
      assert.equal(
        expiredVerificationRecord.emailVerificationTokenHash,
        createHash("sha256").update(expiredVerificationToken).digest("hex")
      );

      const reset = await requestJson("/auth/reset-password", {
        method: "POST",
        body: {
          token: resetToken,
          password: "FitZone#ResetLifecycleA9",
        },
      });
      assertStatus(reset, 200);
      assert.doesNotMatch(JSON.stringify(reset.payload), /token=|password-reset-token-/i);

      const resetReplay = await requestJson("/auth/reset-password", {
        method: "POST",
        body: {
          token: resetToken,
          password: "FitZone#ResetLifecycleB9",
        },
      });
      const expiredReset = await requestJson("/auth/reset-password", {
        method: "POST",
        body: {
          token: expiredResetToken,
          password: "FitZone#ResetLifecycleC9",
        },
      });
      assertStatus(resetReplay, 400);
      assertStatus(expiredReset, 400);

      const resetRecord = await User.findById(resetUser._id).select(
        "+password +passwordResetTokenHash +passwordResetExpiresAt +tokenVersion"
      );
      assert.equal(resetRecord.passwordResetTokenHash, undefined);
      assert.equal(resetRecord.passwordResetExpiresAt, undefined);
      assert.equal(resetRecord.tokenVersion, 1);
      assert.equal(
        await comparePassword("FitZone#ResetLifecycleA9", resetRecord.password),
        true
      );
      const expiredResetRecord = await User.findById(expiredResetUser._id).select(
        "+passwordResetTokenHash +passwordResetExpiresAt +tokenVersion"
      );
      assert.equal(
        expiredResetRecord.passwordResetTokenHash,
        createHash("sha256").update(expiredResetToken).digest("hex")
      );
      assert.equal(expiredResetRecord.tokenVersion ?? 0, 0);

      for (const token of [
        verificationToken,
        expiredVerificationToken,
        resetToken,
        expiredResetToken,
      ]) {
        assert.equal(apiProcess.startupOutput.includes(token), false);
      }
      assert.ok(apiProcess.startupOutput.includes("%5BREDACTED%5D"));
    });

    await t.test("unverified members are restricted until verification and can still log out", async () => {
      const passwordHash = await hashPassword(INITIAL_PASSWORD);
      const pendingEmail = `pending-access-${runId}@fitzone.test`;
      const verificationEmail = `verify-access-${runId}@fitzone.test`;
      const verificationToken = `access-verification-${runId}`;
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
      const pendingMember = await createTracked(User, "users", {
        name: `Pending Access ${runId}`,
        email: pendingEmail,
        password: passwordHash,
        role: "user",
        isActive: true,
        emailVerified: false,
        isEmailVerified: false,
      });
      const verificationMember = await createTracked(User, "users", {
        name: `Verification Access ${runId}`,
        email: verificationEmail,
        password: passwordHash,
        role: "user",
        isActive: true,
        emailVerified: false,
        isEmailVerified: false,
        emailVerificationTokenHash: createHash("sha256")
          .update(verificationToken)
          .digest("hex"),
        emailVerificationExpires: expiresAt,
      });

      const pendingSession = await login(pendingMember.email, INITIAL_PASSWORD);
      assert.equal(pendingSession.payload.data.user.isEmailVerified, false);
      const currentUser = await requestJson("/auth/me", {
        cookie: pendingSession.cookie,
      });
      assertStatus(currentUser, 200);
      assert.equal(currentUser.payload.data.user.isEmailVerified, false);

      const deniedOverview = await requestJson("/member/overview", {
        cookie: pendingSession.cookie,
      });
      assertStatus(deniedOverview, 403);
      assert.equal(
        deniedOverview.payload.message,
        "Email verification is required to access this resource."
      );
      const deniedPasswordChange = await requestJson("/auth/change-password", {
        method: "PATCH",
        cookie: pendingSession.cookie,
        body: {
          currentPassword: INITIAL_PASSWORD,
          newPassword: "FitZone#UnverifiedChangeA9",
        },
      });
      assertStatus(deniedPasswordChange, 403);

      const csrf = await getCsrf(pendingSession.cookie);
      const logout = await requestJson("/auth/logout", {
        method: "POST",
        cookie: csrf.cookie,
        csrfToken: csrf.token,
      });
      assertStatus(logout, 200);
      const loggedOut = await requestJson("/auth/me", {
        cookie: pendingSession.cookie,
      });
      assertStatus(loggedOut, 401);

      const verificationSession = await login(
        verificationMember.email,
        INITIAL_PASSWORD
      );
      const beforeVerification = await requestJson("/member/profile", {
        cookie: verificationSession.cookie,
      });
      assertStatus(beforeVerification, 403);

      const verified = await requestJson(
        `/auth/verify-email?token=${encodeURIComponent(verificationToken)}`
      );
      assertStatus(verified, 200);
      assert.doesNotMatch(JSON.stringify(verified.payload), /access-verification-/i);
      const enabledProfile = await requestJson("/member/profile", {
        cookie: verificationSession.cookie,
      });
      assertStatus(enabledProfile, 200);
      const persistedVerification = await User.findById(verificationMember._id)
        .select("+emailVerificationTokenHash +emailVerificationExpires")
        .lean();
      assert.equal(persistedVerification.isEmailVerified, true);
      assert.equal(persistedVerification.emailVerificationTokenHash, undefined);
      assert.equal(persistedVerification.emailVerificationExpires, undefined);
    });

    const anonOverview = await requestJson("/member/overview");
    assertStatus(anonOverview, 401);

    memberASession = await login(fixture.memberA.email, INITIAL_PASSWORD);
    memberBSession = await login(fixture.memberB.email, INITIAL_PASSWORD);
    emptyMemberSession = await login(fixture.emptyMember.email, INITIAL_PASSWORD);
    ownerSession = await login(fixture.owner.email, INITIAL_PASSWORD);

    await t.test("owner role is denied and member identity is never request-selected", async () => {
      for (const path of [
        "/member/overview",
        "/member/payments",
        "/member/attendance",
        "/member/notifications",
        "/member/profile",
      ]) {
        const result = await requestJson(path, { cookie: ownerSession.cookie });
        assertStatus(result, 403);
      }

      const ownerCsrf = await getCsrf(ownerSession.cookie);
      const ownerMutation = await requestJson("/member/profile", {
        method: "PATCH",
        cookie: ownerCsrf.cookie,
        csrfToken: ownerCsrf.token,
        body: { name: "Must not be applied" },
      });
      assertStatus(ownerMutation, 403);

      const userSelectedIdentity = await requestJson(
        `/member/payments?userId=${fixture.memberB._id}`,
        { cookie: memberASession.cookie }
      );
      assertStatus(userSelectedIdentity, 400);
    });

    await t.test("overview and histories return only the authenticated member's MongoDB records", async () => {
      const overview = await requestJson("/member/overview", {
        cookie: memberASession.cookie,
      });
      assertStatus(overview, 200);
      assertApiSuccess(overview);
      assert.equal(overview.payload.data.profile.id, String(fixture.memberA._id));
      assert.equal(
        overview.payload.data.membership.current.id,
        String(fixture.currentMembership._id)
      );
      assert.equal(
        overview.payload.data.membership.current.plan.name,
        fixture.plan.name
      );
      assert.ok(overview.payload.data.membership.current.expiresInDays > 0);
      assert.equal(
        overview.payload.data.membership.previous[0].id,
        String(fixture.previousMembership._id)
      );
      assert.equal(overview.payload.data.notifications.unreadCount, 1);
      assert.deepEqual(
        new Set(
          overview.payload.data.notifications.recent.map((entry) => entry.id)
        ),
        new Set([
          String(fixture.memberANotification._id),
          String(fixture.memberAReadNotification._id),
        ])
      );

      const payments = await requestJson("/member/payments?limit=10", {
        cookie: memberASession.cookie,
      });
      assertStatus(payments, 200);
      assertApiSuccess(payments);
      assert.equal(payments.payload.data.pagination.total, 2);
      assert.deepEqual(
        new Set(payments.payload.data.payments.map((entry) => entry.id)),
        new Set([
          String(fixture.memberAPayment._id),
          String(fixture.memberASecondPayment._id),
        ])
      );
      assert.equal(
        payments.payload.data.payments.some(
          (entry) => entry.id === String(fixture.memberBPayment._id)
        ),
        false
      );
      const paymentWithInvoice = payments.payload.data.payments.find(
        (entry) => entry.id === String(fixture.memberAPayment._id)
      );
      assert.equal(paymentWithInvoice.invoice.invoiceNumber, fixture.invoice.invoiceNumber);
      assert.deepEqual(
        Object.keys(paymentWithInvoice).sort(),
        ["amount", "createdAt", "currency", "id", "invoice", "membershipId", "status", "updatedAt"].sort()
      );

      const attendance = await requestJson("/member/attendance?limit=10", {
        cookie: memberASession.cookie,
      });
      assertStatus(attendance, 200);
      assertApiSuccess(attendance);
      assert.equal(attendance.payload.data.pagination.total, 2);
      assert.deepEqual(
        new Set(attendance.payload.data.attendance.map((entry) => entry.id)),
        new Set([
          String(fixture.memberATodayAttendance._id),
          String(fixture.memberAYesterdayAttendance._id),
        ])
      );
      assert.equal(
        attendance.payload.data.attendance.some(
          (entry) => entry.id === String(fixture.memberBAttendance._id)
        ),
        false
      );

      const notifications = await requestJson("/member/notifications?limit=10", {
        cookie: memberASession.cookie,
      });
      assertStatus(notifications, 200);
      assertApiSuccess(notifications);
      assert.equal(notifications.payload.data.pagination.total, 2);
      assert.equal(
        notifications.payload.data.notifications.some(
          (entry) => entry.id === String(fixture.memberBNotification._id)
        ),
        false
      );

      const memberBPayments = await requestJson("/member/payments", {
        cookie: memberBSession.cookie,
      });
      assertStatus(memberBPayments, 200);
      assert.deepEqual(
        memberBPayments.payload.data.payments.map((entry) => entry.id),
        [String(fixture.memberBPayment._id)]
      );
      const memberBAttendance = await requestJson("/member/attendance", {
        cookie: memberBSession.cookie,
      });
      assertStatus(memberBAttendance, 200);
      assert.deepEqual(
        memberBAttendance.payload.data.attendance.map((entry) => entry.id),
        [String(fixture.memberBAttendance._id)]
      );
    });

    await t.test("empty histories, pagination, and UTC attendance filters behave correctly", async () => {
      const emptyOverview = await requestJson("/member/overview", {
        cookie: emptyMemberSession.cookie,
      });
      assertStatus(emptyOverview, 200);
      assert.equal(emptyOverview.payload.data.membership.current, null);
      assert.deepEqual(emptyOverview.payload.data.membership.previous, []);
      assert.equal(emptyOverview.payload.data.notifications.unreadCount, 0);
      assert.deepEqual(emptyOverview.payload.data.notifications.recent, []);

      for (const [path, collectionName] of [
        ["/member/payments", "payments"],
        ["/member/attendance", "attendance"],
        ["/member/notifications", "notifications"],
      ]) {
        const emptyHistory = await requestJson(path, {
          cookie: emptyMemberSession.cookie,
        });
        assertStatus(emptyHistory, 200);
        assert.deepEqual(emptyHistory.payload.data[collectionName], []);
        assert.equal(emptyHistory.payload.data.pagination.total, 0);
      }

      const firstPaymentPage = await requestJson("/member/payments?page=1&limit=1", {
        cookie: memberASession.cookie,
      });
      const secondPaymentPage = await requestJson("/member/payments?page=2&limit=1", {
        cookie: memberASession.cookie,
      });
      assert.equal(firstPaymentPage.payload.data.payments.length, 1);
      assert.equal(secondPaymentPage.payload.data.payments.length, 1);
      assert.equal(firstPaymentPage.payload.data.pagination.total, 2);
      assert.notEqual(
        firstPaymentPage.payload.data.payments[0].id,
        secondPaymentPage.payload.data.payments[0].id
      );

      const todayAttendance = await requestJson(
        `/member/attendance?startDate=${fixture.todayDate}&endDate=${fixture.todayDate}`,
        { cookie: memberASession.cookie }
      );
      assertStatus(todayAttendance, 200);
      assert.equal(todayAttendance.payload.data.attendance.length, 1);
      assert.equal(
        todayAttendance.payload.data.attendance[0].id,
        String(fixture.memberATodayAttendance._id)
      );
      assert.equal(todayAttendance.payload.data.dateRange.endInclusive, true);
      assert.equal(todayAttendance.payload.data.dateRange.timeZone, "UTC");

      for (const path of [
        "/member/payments?limit=101",
        `/member/attendance?startDate=bad&endDate=${fixture.todayDate}`,
        `/member/attendance?startDate=${fixture.todayDate}&endDate=2020-01-01`,
        `/member/overview?userId=${fixture.memberB._id}`,
      ]) {
        const invalidQuery = await requestJson(path, {
          cookie: memberASession.cookie,
        });
        assertStatus(invalidQuery, 400);
      }
    });

    await t.test("profile mutations require CSRF, reject protected inputs, and persist allowed fields", async () => {
      const profile = await requestJson("/member/profile", {
        cookie: memberASession.cookie,
      });
      assertStatus(profile, 200);
      assertApiSuccess(profile);
      assert.deepEqual(
        Object.keys(profile.payload.data.profile).sort(),
        ["email", "id", "name", "phone", "profileImage"].sort()
      );
      assert.equal(
        JSON.stringify(profile.payload).includes(fixture.paymentSecret),
        false
      );
      assert.equal(
        JSON.stringify(profile.payload).includes(`reset-${fixture.runId}`),
        false
      );

      const missingCsrf = await requestJson("/member/profile", {
        method: "PATCH",
        cookie: memberASession.cookie,
        body: { name: "No CSRF" },
      });
      assertStatus(missingCsrf, 403);

      const csrf = await getCsrf(memberASession.cookie);
      const invalidCsrf = await requestJson("/member/profile", {
        method: "PATCH",
        cookie: csrf.cookie,
        csrfToken: "invalid-token",
        body: { name: "Invalid CSRF" },
      });
      assertStatus(invalidCsrf, 403);

      const protectedFields = await requestJson("/member/profile", {
        method: "PATCH",
        cookie: csrf.cookie,
        csrfToken: csrf.token,
        body: {
          email: `attacker-${fixture.runId}@fitzone.test`,
          role: "owner",
        },
      });
      assertStatus(protectedFields, 400);

      for (const body of [
        { phone: "12" },
        { profileImage: "http://images.example.test/avatar.png" },
      ]) {
        const invalidProfile = await requestJson("/member/profile", {
          method: "PATCH",
          cookie: csrf.cookie,
          csrfToken: csrf.token,
          body,
        });
        assertStatus(invalidProfile, 400);
      }

      const updatedName = `API Updated ${fixture.runId.slice(0, 8)}`;
      const updatedPhone = "+1 555 010 2026";
      const updatedImage = `https://images.example.test/${fixture.runId}.png`;
      const updatedProfile = await requestJson("/member/profile", {
        method: "PATCH",
        cookie: csrf.cookie,
        csrfToken: csrf.token,
        body: {
          name: updatedName,
          phone: updatedPhone,
          profileImage: updatedImage,
        },
      });
      assertStatus(updatedProfile, 200);
      assert.equal(updatedProfile.payload.data.profile.name, updatedName);
      assert.equal(updatedProfile.payload.data.profile.phone, updatedPhone);
      assert.equal(updatedProfile.payload.data.profile.profileImage, updatedImage);

      const persistedUser = await User.findById(fixture.memberA._id).lean();
      assert.equal(persistedUser.name, updatedName);
      assert.equal(persistedUser.phone, updatedPhone);
      assert.equal(persistedUser.profileImage, updatedImage);
      assert.equal(persistedUser.email, fixtureEmail);
      assert.equal(persistedUser.role, "user");
    });

    if (browserSignalPath) {
      await assertPortAvailable(VITE_PORT);
      viteProcess = await startVite(tempDirectory);
      await waitForHttp(
        viteProcess,
        `${BROWSER_BASE_URL}/login`,
        200,
        20_000
      );
      browserPasswordChanged = await waitForBrowserQa({
        email: fixtureEmail,
        runId,
        signalPath: browserSignalPath,
        viteProcess,
      });
    }

    await t.test("password changes verify credentials, rotate sessions, and persist only a hash", async () => {
      const currentPassword = browserPasswordChanged
        ? BROWSER_CHANGED_PASSWORD
        : INITIAL_PASSWORD;
      const versionBeforeChange = await User.findById(fixture.memberA._id)
        .select("+tokenVersion")
        .lean();
      assert.ok(versionBeforeChange);
      const currentSession = await login(fixture.memberA.email, currentPassword);
      const csrf = await getCsrf(currentSession.cookie);

      const wrongCurrentPassword = await requestJson("/member/change-password", {
        method: "PATCH",
        cookie: csrf.cookie,
        csrfToken: csrf.token,
        body: {
          currentPassword: "WrongCurrent#A9",
          newPassword: API_CHANGED_PASSWORD,
        },
      });
      assertStatus(wrongCurrentPassword, 401);

      const protectedPasswordInput = await requestJson("/member/change-password", {
        method: "PATCH",
        cookie: csrf.cookie,
        csrfToken: csrf.token,
        body: {
          currentPassword,
          newPassword: API_CHANGED_PASSWORD,
          role: "owner",
        },
      });
      assertStatus(protectedPasswordInput, 400);

      const passwordChange = await requestJson("/member/change-password", {
        method: "PATCH",
        cookie: csrf.cookie,
        csrfToken: csrf.token,
        body: {
          currentPassword,
          newPassword: API_CHANGED_PASSWORD,
        },
      });
      assertStatus(passwordChange, 200);
      assert.equal(passwordChange.payload.data, null);
      assert.equal(
        passwordChange.payload.message,
        "Password changed successfully. Please log in again."
      );
      const invalidatedSessionProfile = await requestJson("/member/profile", {
        cookie: currentSession.cookie,
      });
      assertStatus(invalidatedSessionProfile, 401);

      const persistedMember = await User.findById(fixture.memberA._id)
        .select("+password +tokenVersion")
        .lean();
      assert.equal(
        persistedMember.tokenVersion,
        (versionBeforeChange.tokenVersion ?? 0) + 1
      );
      assert.notEqual(persistedMember.password, INITIAL_PASSWORD);
      assert.equal(await comparePassword(API_CHANGED_PASSWORD, persistedMember.password), true);
      assert.equal(await comparePassword(currentPassword, persistedMember.password), false);

      const oldPasswordLogin = await requestJson("/auth/login", {
        method: "POST",
        body: { email: fixture.memberA.email, password: currentPassword },
      });
      assertStatus(oldPasswordLogin, 401);
      const newSession = await login(fixture.memberA.email, API_CHANGED_PASSWORD);
      const newProfile = await requestJson("/member/profile", {
        cookie: newSession.cookie,
      });
      assertStatus(newProfile, 200);

      const logoutCsrf = await getCsrf(newSession.cookie);
      const logout = await requestJson("/auth/logout", {
        method: "POST",
        cookie: logoutCsrf.cookie,
        csrfToken: logoutCsrf.token,
      });
      assertStatus(logout, 200);
      const loggedOutProfile = await requestJson("/member/profile", {
        cookie: newSession.cookie,
      });
      assertStatus(loggedOutProfile, 401);
    });
  } finally {
    const cleanupErrors = [];

    for (const child of [viteProcess, apiProcess]) {
      try {
        await stopChild(child);
      } catch (error) {
        cleanupErrors.push(error);
      }
    }

    if (mongoose.connection.readyState === 1) {
      try {
        await cleanupTrackedRecords();
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    try {
      await mongoose.disconnect();
    } catch (error) {
      cleanupErrors.push(error);
    }
    if (tempDirectory) {
      try {
        await rm(tempDirectory, { recursive: true, force: false });
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, "Member API integration cleanup failed.");
    }
  }
});
