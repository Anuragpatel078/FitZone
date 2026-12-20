import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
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
import Trainer from "../../models/Trainer.js";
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
const ACCESS_COOKIE_NAME = "fitzone_owner_it_access";
const CSRF_COOKIE_NAME = "fitzone_owner_it_csrf";
const TEST_PASSWORD = "FitZone#OwnerIntegrationA9";
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const trackedIds = {
  users: [],
  gyms: [],
  plans: [],
  memberships: [],
  payments: [],
  invoices: [],
  trainers: [],
  attendance: [],
  notifications: [],
};

const delay = (milliseconds) =>
  new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));

const createTracked = async (model, bucket, fields) => {
  const document = await model.create(fields);
  trackedIds[bucket].push(document._id);
  return document;
};

const trackApiCreatedId = (bucket, value) => {
  assert.match(value, /^[a-f\d]{24}$/i);
  trackedIds[bucket].push(new mongoose.Types.ObjectId(value));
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

const createIsolatedChildEnvironment = (
  tempDirectory,
  clientUrl = BROWSER_BASE_URL
) => {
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
  environment.PORT = String(API_PORT);
  environment.CLIENT_URL = clientUrl;
  environment.NODE_ENV = "test";
  environment.MONGODB_URI = testMongoConfig.uri;
  environment.JWT_ACCESS_SECRET =
    `${randomUUID().replaceAll("-", "")}${randomUUID().replaceAll("-", "")}`;
  environment.JWT_ACCESS_EXPIRES_IN = "30m";
  environment.COOKIE_NAME = ACCESS_COOKIE_NAME;
  environment.CSRF_COOKIE_NAME = CSRF_COOKIE_NAME;
  environment.JWT_ISSUER = "fitzone-owner-integration-test";
  environment.JWT_AUDIENCE = "fitzone-owner-integration-client";
  environment.EMAIL_PROVIDER = "none";
  environment.LOGIN_RATE_LIMIT_MAX = "1000";
  environment.LOGIN_RATE_LIMIT_WINDOW_MS = String(15 * 60 * 1000);

  return environment;
};

const startServer = (tempDirectory, clientUrl) => {
  const serverFile = join(SERVER_ROOT, "server.js");
  const child = spawn(process.execPath, [serverFile], {
    cwd: tempDirectory,
    env: createIsolatedChildEnvironment(tempDirectory, clientUrl),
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

const startVite = async (tempDirectory) => {
  const viteFile = join(CLIENT_ROOT, "node_modules", "vite", "bin", "vite.js");
  const configFile = join(tempDirectory, "fitzone.owner.integration.vite.config.mjs");
  const baseConfigUrl = pathToFileURL(join(CLIENT_ROOT, "vite.config.js")).href;
  await writeFile(
    configFile,
    `import baseConfig from ${JSON.stringify(baseConfigUrl)};\nexport default { ...baseConfig, envDir: ${JSON.stringify(tempDirectory)} };\n`,
    { flag: "wx" }
  );
  const environment = {};
  for (const key of ["PATH", "SystemRoot", "WINDIR", "COMSPEC", "PATHEXT"]) {
    if (process.env[key]) {
      environment[key] = process.env[key];
    }
  }
  environment.TEMP = tempDirectory;
  environment.TMP = tempDirectory;
  environment.NODE_OPTIONS = "";
  environment.DOTENV_CONFIG_PATH = join(tempDirectory, "fitzone-test-no-env");
  environment.NODE_ENV = "development";
  environment.VITE_API_BASE_URL = `${API_BASE_URL}`;

  const child = spawn(process.execPath, [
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
    env: environment,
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

const waitForBrowserQa = async ({
  email,
  runId,
  signalPath,
  viteProcess,
}) => {
  const resolvedSignalPath = resolve(signalPath);
  const resolvedTempRoot = resolve(tmpdir()) + sep;
  if (!resolvedSignalPath.startsWith(resolvedTempRoot)) {
    throw new Error("Owner browser QA marker must be inside the OS temp directory.");
  }

  try {
    await stat(resolvedSignalPath);
    throw new Error("Owner browser QA marker already exists.");
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  console.log(`BROWSER_QA_READY ${email} ${BROWSER_BASE_URL}/login`);

  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    try {
      const marker = (await readFile(resolvedSignalPath, "utf8")).trim();
      if (marker !== runId) {
        throw new Error("Owner browser QA marker did not match this test run.");
      }
      return;
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    if (viteProcess.exitCode !== null || viteProcess.signalCode !== null) {
      throw new Error("The isolated frontend server exited during owner browser QA.");
    }
    await delay(250);
  }

  throw new Error("Owner browser QA did not signal completion before the timeout.");
};

const waitForHttp = async (child, url, expectedStatus, timeoutMilliseconds) => {
  const deadline = Date.now() + timeoutMilliseconds;

  while (Date.now() < deadline) {
    if (child.spawnFailure) {
      throw new Error("Could not start the isolated FITZONE API process.");
    }
    if (child.exitCode !== null || child.signalCode !== null) {
      const diagnostic = child.startupOutput.trim();
      throw new Error(
        `The isolated FITZONE API exited before becoming ready.${diagnostic ? `\n${diagnostic}` : ""}`
      );
    }

    try {
      const response = await fetch(url);
      if (response.status === expectedStatus) {
        return;
      }
    } catch {
      // The API may need a short interval to bind after connecting to MongoDB.
    }

    await delay(200);
  }

  throw new Error("The isolated FITZONE API did not become ready in time.");
};

const stopServer = async (child) => {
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

const login = async (email) => {
  const result = await requestJson("/auth/login", {
    method: "POST",
    body: { email, password: TEST_PASSWORD },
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

const mutate = async (session, path, method, body) => {
  const csrf = await getCsrf(session.cookie);
  return requestJson(path, {
    method,
    cookie: csrf.cookie,
    csrfToken: csrf.token,
    body,
  });
};

const assertStatus = (result, statusCode) => {
  assert.equal(
    result.response.status,
    statusCode,
    `Expected HTTP ${statusCode} from the owner API.`
  );
};

const assertApiSuccess = (result) => {
  assert.equal(result.payload.success, true);
  assert.equal(typeof result.payload.data, "object");
};

const assertNoStore = (result) => {
  assert.match(result.response.headers.get("cache-control") ?? "", /no-store/i);
};

const SENSITIVE_FIELD = /(?:password|token|secret|signature|credential|razorpay|idempotency)/i;

const assertNoSensitiveFields = (value) => {
  if (Array.isArray(value)) {
    value.forEach(assertNoSensitiveFields);
    return;
  }
  if (!value || typeof value !== "object") {
    return;
  }

  for (const [key, nestedValue] of Object.entries(value)) {
    assert.doesNotMatch(key, SENSITIVE_FIELD);
    assertNoSensitiveFields(nestedValue);
  }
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

const createGym = (runId, owner, suffix) => createTracked(Gym, "gyms", {
  name: `Integration ${suffix} Gym ${runId}`,
  description: "Isolated owner integration fixture.",
  owner: owner._id,
  address: {
    line1: "1 Test Street",
    city: "Testville",
    state: "Test State",
    postalCode: "00000",
    country: "Testland",
  },
  contactInfo: {
    email: `${suffix}-${runId}@fitzone.test`,
    phone: "+1 555 010 1000",
  },
});

const createPlan = (runId, gym, suffix) =>
  createTracked(MembershipPlan, "plans", {
    name: `Integration ${suffix} Plan ${runId}`,
    description: "Isolated membership-plan fixture.",
    duration: 30,
    price: 2500,
    features: ["Test access"],
    isActive: true,
    isPublished: false,
    gym: gym._id,
  });

const createTrainer = (runId, gym, suffix) =>
  createTracked(Trainer, "trainers", {
    name: `Integration ${suffix} Trainer ${runId.slice(0, 8)}`,
    email: `${suffix}-trainer-${runId}@fitzone.test`,
    phone: "+1 555 010 2000",
    specialization: "Strength",
    experience: 5,
    bio: "Isolated trainer fixture.",
    availability: "Weekdays",
    isActive: true,
    isPublished: false,
    gym: gym._id,
  });

const createMembership = (user, gym, plan, {
  status = "active",
  startOffsetDays = -10,
  endOffsetDays = 30,
} = {}) => {
  const now = new Date();
  return createTracked(Membership, "memberships", {
    user: user._id,
    gym: gym._id,
    membershipPlan: plan._id,
    startDate: new Date(now.getTime() + startOffsetDays * DAY_IN_MILLISECONDS),
    endDate: new Date(now.getTime() + endOffsetDays * DAY_IN_MILLISECONDS),
    status,
  });
};

const createFixture = async (runId) => {
  const passwordHash = await hashPassword(TEST_PASSWORD);
  const ownerA = await createUser(runId, "owner-a", "owner", passwordHash);
  const ownerB = await createUser(runId, "owner-b", "owner", passwordHash);
  const memberA = await createUser(runId, "member-a", "user", passwordHash);
  const memberA2 = await createUser(runId, "member-a2", "user", passwordHash);
  const memberA3 = await createUser(runId, "member-a3", "user", passwordHash);
  const memberB = await createUser(runId, "member-b", "user", passwordHash);

  const gymA1 = await createGym(runId, ownerA, "owner-a-north");
  const gymA2 = await createGym(runId, ownerA, "owner-a-south");
  const gymB = await createGym(runId, ownerB, "owner-b");
  const planA1 = await createPlan(runId, gymA1, "owner-a-north");
  const planA2 = await createPlan(runId, gymA2, "owner-a-south");
  const planB = await createPlan(runId, gymB, "owner-b");

  const previousMembership = await createMembership(
    memberA,
    gymA1,
    planA1,
    { status: "expired", startOffsetDays: -100, endOffsetDays: -70 }
  );
  const membershipA1 = await createMembership(
    memberA,
    gymA1,
    planA1,
    { startOffsetDays: -20, endOffsetDays: 5 }
  );
  const membershipA2 = await createMembership(
    memberA2,
    gymA2,
    planA2,
    { startOffsetDays: -10, endOffsetDays: 60 }
  );
  const membershipA3 = await createMembership(
    memberA3,
    gymA1,
    planA1,
    { startOffsetDays: -5, endOffsetDays: 20 }
  );
  const membershipB = await createMembership(
    memberB,
    gymB,
    planB,
    { startOffsetDays: -5, endOffsetDays: 25 }
  );

  const providerSentinel = `provider-secret-${runId}`;
  const paymentA1 = await createTracked(Payment, "payments", {
    user: memberA._id,
    membership: membershipA1._id,
    amount: 1250,
    currency: "INR",
    status: "completed",
    razorpayOrderId: `order-${runId}`,
    razorpayPaymentId: `payment-${runId}`,
    idempotencyKey: `idempotency-${runId}`,
  });
  const paymentA2 = await createTracked(Payment, "payments", {
    user: memberA2._id,
    membership: membershipA2._id,
    amount: 25,
    currency: "USD",
    status: "completed",
  });
  const paymentB = await createTracked(Payment, "payments", {
    user: memberB._id,
    membership: membershipB._id,
    amount: 900,
    currency: "CAD",
    status: "completed",
  });
  const invoiceA1 = await createTracked(Invoice, "invoices", {
    user: memberA._id,
    membership: membershipA1._id,
    gym: gymA1._id,
    payment: paymentA1._id,
    paymentReference: `pay-${runId}`,
    invoiceNumber: `FZ-2026-${runId.replace(/[^A-F\d]/gi, "").slice(0, 12).toUpperCase()}`,
    currency: "INR",
    amount: 1250,
    discount: 0,
    tax: 0,
    total: 1250,
    lines: [{
      description: "Membership",
      quantity: 1,
      amount: 1250,
      discount: 0,
      tax: 0,
      total: 1250,
    }],
    status: "paid",
    billingSnapshot: {
      billedTo: {
        name: memberA.name,
        email: memberA.email,
      },
      billedBy: {
        gymName: gymA1.name,
        address: gymA1.address,
      },
      membership: {
        planName: "Annual",
        startDate: membershipA1.startDate,
        endDate: membershipA1.endDate,
      },
      taxTreatment: "not_configured",
    },
    issuedAt: new Date(),
  });

  const now = new Date();
  const todayUtc = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  ));
  const attendanceA1 = await createTracked(Attendance, "attendance", {
    user: memberA._id,
    gym: gymA1._id,
    checkIn: new Date(now.getTime() - 120_000),
    attendanceDate: todayUtc,
    method: "manual",
  });
  const attendanceA2 = await createTracked(Attendance, "attendance", {
    user: memberA2._id,
    gym: gymA2._id,
    checkIn: new Date(now.getTime() - 300_000),
    checkOut: new Date(now.getTime() - 240_000),
    attendanceDate: todayUtc,
    method: "QR",
  });
  const attendanceB = await createTracked(Attendance, "attendance", {
    user: memberB._id,
    gym: gymB._id,
    checkIn: new Date(now.getTime() - 180_000),
    checkOut: new Date(now.getTime() - 120_000),
    attendanceDate: todayUtc,
    method: "manual",
  });
  await createTracked(Notification, "notifications", {
    user: memberA._id,
    title: `Owner integration notification ${runId}`,
    message: "Only an isolated fixture notification.",
    type: "membership",
    isRead: false,
  });
  const trainerA1 = await createTrainer(runId, gymA1, "owner-a-north");
  const trainerA2 = await createTrainer(runId, gymA2, "owner-a-south");

  return {
    ownerA,
    ownerB,
    memberA,
    memberA2,
    memberA3,
    memberB,
    gymA1,
    gymA2,
    gymB,
    planA1,
    planA2,
    planB,
    previousMembership,
    membershipA1,
    membershipA2,
    membershipA3,
    membershipB,
    paymentA1,
    paymentA2,
    paymentB,
    invoiceA1,
    attendanceA1,
    attendanceA2,
    attendanceB,
    trainerA1,
    trainerA2,
    providerSentinel,
    todayDate: todayUtc.toISOString().slice(0, 10),
    runId,
  };
};

const cleanupTrackedRecords = async () => {
  // Include only API side effects tied to this run's fixture IDs.
  const generatedNotifications = await Notification.find({
    user: { $in: trackedIds.users },
    gym: { $in: trackedIds.gyms },
    sourceKey: { $in: trackedIds.attendance.flatMap((id) => [
      `attendance-checkin:${id}`,
      `owner-attendance-checkin:${id}`,
    ]) },
  }).select("_id").lean();
  trackedIds.notifications.push(...generatedNotifications.map(({ _id }) => _id));

  const cleanupTargets = [
    [Invoice, trackedIds.invoices],
    [Payment, trackedIds.payments],
    [Attendance, trackedIds.attendance],
    [Notification, trackedIds.notifications],
    [Membership, trackedIds.memberships],
    [Trainer, trackedIds.trainers],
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
    throw new AggregateError(errors, "Could not clean all owner test records.");
  }
};

const ownerReadPaths = (date) => [
  "/dashboard/overview",
  "/members",
  "/memberships",
  "/membership-plans",
  "/trainers",
  "/attendance/gyms",
  `/reports?startDate=${date}&endDate=${date}`,
  "/settings",
  "/cms",
];

test("owner APIs integrate with the isolated MongoDB and actual Express server", async (t) => {
  const runId = randomUUID();
  const browserSignalPath = process.env.FITZONE_OWNER_BROWSER_QA_DONE_FILE;
  let tempDirectory;
  let apiProcess;
  let viteProcess;
  let fixture;
  let ownerASession;
  let ownerBSession;
  let memberSession;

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
      throw new Error("Owner browser QA marker must be inside the OS temp directory.");
    }
  }

  try {
    await assertPortAvailable(API_PORT);
    if (browserSignalPath) {
      await assertPortAvailable(VITE_PORT);
    }
    tempDirectory = await mkdtemp(join(tmpdir(), "fitzone-owner-api-"));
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
    const storedOwner = await User.findById(fixture.ownerA._id)
      .select("+password +failedLoginAttempts +lockUntil")
      .lean();
    assert.ok(storedOwner, "Owner integration fixture was persisted.");
    assert.equal(storedOwner.isActive, true);
    assert.equal(await comparePassword(TEST_PASSWORD, storedOwner.password), true);
    assert.equal(storedOwner.failedLoginAttempts ?? 0, 0);
    assert.ok(
      !storedOwner.lockUntil || storedOwner.lockUntil <= new Date(),
      "Owner integration fixture is not locked."
    );
    apiProcess = startServer(
      tempDirectory,
      browserSignalPath ? BROWSER_BASE_URL : undefined
    );
    await waitForHttp(apiProcess, `${API_BASE_URL}/health`, 200, 20_000);

    ownerASession = await login(fixture.ownerA.email);
    ownerBSession = await login(fixture.ownerB.email);
    memberSession = await login(fixture.memberA.email);

    await t.test("all owner modules enforce authentication, role, and no-store", async () => {
      for (const path of ownerReadPaths(fixture.todayDate)) {
        const anonymous = await requestJson(path);
        assertStatus(anonymous, 401);
        assertNoStore(anonymous);

        const member = await requestJson(path, { cookie: memberSession.cookie });
        assertStatus(member, 403);
        assertNoStore(member);
      }
    });

    await t.test("dashboard aggregates only owned gyms and honors explicit selection", async () => {
      const allGyms = await requestJson(
        `/dashboard/overview?startDate=${fixture.todayDate}&endDate=${fixture.todayDate}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(allGyms, 200);
      assertNoStore(allGyms);
      assertApiSuccess(allGyms);
      assert.equal(allGyms.payload.data.gyms.length, 2);
      assert.equal(allGyms.payload.data.scope.gymId, null);
      assert.equal(allGyms.payload.data.scope.name, "All gyms");
      assert.equal(allGyms.payload.data.summary.totalMembers, 3);
      assert.equal(allGyms.payload.data.summary.activeMemberships, 3);
      assert.equal(allGyms.payload.data.summary.expiringMemberships, 1);
      assert.deepEqual(allGyms.payload.data.summary.completedRevenue, [
        { currency: "INR", amount: 1250, paymentCount: 1 },
        { currency: "USD", amount: 25, paymentCount: 1 },
      ]);
      assert.deepEqual(allGyms.payload.data.summary.attendanceToday, {
        date: fixture.todayDate,
        total: 2,
        checkedOut: 1,
        currentlyCheckedIn: 1,
      });
      assert.equal(
        allGyms.payload.data.recentPayments.some(
          (payment) => payment.id === String(fixture.paymentB._id)
        ),
        false
      );
      assertNoSensitiveFields(allGyms.payload.data);
      assert.equal(
        JSON.stringify(allGyms.payload.data).includes(fixture.providerSentinel),
        false
      );

      const selectedGym = await requestJson(
        `/dashboard/overview?gymId=${fixture.gymA1._id}&startDate=${fixture.todayDate}&endDate=${fixture.todayDate}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(selectedGym, 200);
      assert.equal(selectedGym.payload.data.scope.gymId, String(fixture.gymA1._id));
      assert.equal(selectedGym.payload.data.summary.totalMembers, 2);
      assert.equal(selectedGym.payload.data.summary.activeMemberships, 2);
      assert.deepEqual(selectedGym.payload.data.summary.completedRevenue, [
        { currency: "INR", amount: 1250, paymentCount: 1 },
      ]);
      assert.equal(selectedGym.payload.data.summary.attendanceToday.total, 1);

      const foreignGym = await requestJson(
        `/dashboard/overview?gymId=${fixture.gymB._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(foreignGym, 404);

      const invalidQuery = await requestJson(
        "/dashboard/overview?startDate=not-a-date",
        { cookie: ownerASession.cookie }
      );
      assertStatus(invalidQuery, 400);
    });

    await t.test("members and memberships are owner-scoped with safe histories", async () => {
      const members = await requestJson("/members?page=1&limit=2", {
        cookie: ownerASession.cookie,
      });
      assertStatus(members, 200);
      assertNoStore(members);
      assertApiSuccess(members);
      assert.equal(members.payload.data.pagination.total, 3);
      assert.equal(members.payload.data.members.length, 2);
      assert.equal(
        members.payload.data.members.some(
          (entry) => entry.member.id === String(fixture.memberB._id)
        ),
        false
      );

      const memberDetails = await requestJson(
        `/members/${fixture.memberA._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(memberDetails, 200);
      assert.equal(memberDetails.payload.data.member.id, String(fixture.memberA._id));
      assert.equal(memberDetails.payload.data.memberships.length, 2);
      assert.equal(memberDetails.payload.data.paymentHistory.length, 1);
      assertNoSensitiveFields(memberDetails.payload.data);

      const foreignMember = await requestJson(
        `/members/${fixture.memberB._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(foreignMember, 404);

      const invalidPagination = await requestJson("/members?limit=101", {
        cookie: ownerASession.cookie,
      });
      assertStatus(invalidPagination, 400);

      const rejectedUpdate = await mutate(
        ownerASession,
        `/members/${fixture.memberA._id}`,
        "PATCH",
        { name: "Should not apply", email: "attacker@fitzone.test" }
      );
      assertStatus(rejectedUpdate, 400);

      const missingCsrf = await requestJson(`/members/${fixture.memberA._id}`, {
        method: "PATCH",
        cookie: ownerASession.cookie,
        body: { name: "Should not apply" },
      });
      assertStatus(missingCsrf, 403);

      const updateMember = await mutate(
        ownerASession,
        `/members/${fixture.memberA._id}`,
        "PATCH",
        { name: `Updated member ${runId.slice(0, 8)}`, phone: "+1 555 010 3030" }
      );
      assertStatus(updateMember, 200);
      assert.equal(updateMember.payload.data.member.name, `Updated member ${runId.slice(0, 8)}`);
      const persistedMember = await User.findById(fixture.memberA._id).lean();
      assert.equal(persistedMember.name, `Updated member ${runId.slice(0, 8)}`);
      assert.equal(persistedMember.phone, "+1 555 010 3030");

      const memberships = await requestJson("/memberships?page=1&limit=20", {
        cookie: ownerASession.cookie,
      });
      assertStatus(memberships, 200);
      assertNoStore(memberships);
      assert.equal(memberships.payload.data.pagination.total, 4);
      assert.equal(
        memberships.payload.data.memberships.some(
          (entry) => entry.member.id === String(fixture.memberB._id)
        ),
        false
      );

      const membershipDetails = await requestJson(
        `/memberships/${fixture.membershipA1._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(membershipDetails, 200);
      assert.equal(
        membershipDetails.payload.data.membership.id,
        String(fixture.membershipA1._id)
      );
      assert.equal(
        membershipDetails.payload.data.paymentHistory[0].amount,
        1250
      );
      assert.equal(
        membershipDetails.payload.data.invoiceHistory[0].invoiceNumber,
        fixture.invoiceA1.invoiceNumber
      );
      assertNoSensitiveFields(membershipDetails.payload.data);

      const foreignMembership = await requestJson(
        `/memberships/${fixture.membershipB._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(foreignMembership, 404);

      const blockedMembershipUpdate = await mutate(
        ownerASession,
        `/memberships/${fixture.membershipA1._id}`,
        "PATCH",
        { status: "expired" }
      );
      assertStatus(blockedMembershipUpdate, 501);
      assert.equal(
        (await Membership.findById(fixture.membershipA1._id).lean()).status,
        "active"
      );
    });

    await t.test("membership plans and trainers support owner-scoped reads and mutations", async () => {
      const ownerPlans = await requestJson("/membership-plans?page=1&limit=20", {
        cookie: ownerASession.cookie,
      });
      assertStatus(ownerPlans, 200);
      assertNoStore(ownerPlans);
      assert.equal(ownerPlans.payload.data.pagination.total, 2);

      const planDetails = await requestJson(
        `/membership-plans/${fixture.planA1._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(planDetails, 200);
      assert.equal(
        planDetails.payload.data.plan.id,
        String(fixture.planA1._id)
      );
      assertNoSensitiveFields(planDetails.payload.data);

      const foreignPlan = await requestJson(
        `/membership-plans/${fixture.planB._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(foreignPlan, 404);

      const ambiguousPlanCreate = await mutate(
        ownerASession,
        "/membership-plans",
        "POST",
        { name: `Ambiguous ${runId}`, duration: 30, price: 10 }
      );
      assertStatus(ambiguousPlanCreate, 409);

      const createdPlan = await mutate(
        ownerBSession,
        "/membership-plans",
        "POST",
        {
          name: `Created plan ${runId}`,
          description: "Created through the owner API.",
          duration: 45,
          price: 500,
          features: ["API-created access"],
        }
      );
      if (
        createdPlan.response.status === 201
        && createdPlan.payload?.data?.plan?.id
      ) {
        trackApiCreatedId("plans", createdPlan.payload.data.plan.id);
      }
      assertStatus(createdPlan, 201);
      assertNoStore(createdPlan);
      const createdPlanId = createdPlan.payload.data.plan.id;
      assert.equal(createdPlan.payload.data.plan.duration, 45);

      const foreignPlanDetails = await requestJson(
        `/membership-plans/${createdPlanId}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(foreignPlanDetails, 404);

      const updatedPlan = await mutate(
        ownerBSession,
        `/membership-plans/${createdPlanId}`,
        "PATCH",
        { price: 525, description: "Updated through the owner API." }
      );
      assertStatus(updatedPlan, 200);
      assert.equal(updatedPlan.payload.data.plan.price, 525);
      const persistedPlan = await MembershipPlan.findById(createdPlanId).lean();
      assert.equal(persistedPlan.gym.toString(), fixture.gymB._id.toString());
      assert.equal(persistedPlan.price, 525);

      const immutablePlan = await mutate(
        ownerASession,
        `/membership-plans/${fixture.planA1._id}`,
        "PATCH",
        { price: 1 }
      );
      assertStatus(immutablePlan, 409);
      assert.equal(
        (await MembershipPlan.findById(fixture.planA1._id).lean()).price,
        2500
      );

      const invalidPlanFilter = await requestJson(
        "/membership-plans?isActive=invalid",
        { cookie: ownerASession.cookie }
      );
      assertStatus(invalidPlanFilter, 400);

      const ownerTrainers = await requestJson("/trainers?page=1&limit=20", {
        cookie: ownerASession.cookie,
      });
      assertStatus(ownerTrainers, 200);
      assertNoStore(ownerTrainers);
      assert.equal(ownerTrainers.payload.data.pagination.total, 2);

      const trainerDetails = await requestJson(
        `/trainers/${fixture.trainerA1._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(trainerDetails, 200);
      assert.equal(
        trainerDetails.payload.data.trainer.id,
        String(fixture.trainerA1._id)
      );
      assertNoSensitiveFields(trainerDetails.payload.data);

      const foreignTrainer = await requestJson(
        `/trainers/${fixture.trainerA2._id}`,
        { cookie: ownerBSession.cookie }
      );
      assertStatus(foreignTrainer, 404);

      const createdTrainer = await mutate(
        ownerBSession,
        "/trainers",
        "POST",
        {
          name: `Created trainer ${runId.slice(0, 8)}`,
          email: `created-trainer-${runId}@fitzone.test`,
          phone: "+1 555 010 4040",
          specialization: "Mobility",
          experience: 4,
          bio: "Created through the owner API.",
          availability: "Weekends",
        }
      );
      if (
        createdTrainer.response.status === 201
        && createdTrainer.payload?.data?.trainer?.id
      ) {
        trackApiCreatedId("trainers", createdTrainer.payload.data.trainer.id);
      }
      assertStatus(createdTrainer, 201);
      const createdTrainerId = createdTrainer.payload.data.trainer.id;
      assert.equal(
        createdTrainer.payload.data.trainer.gymId,
        String(fixture.gymB._id)
      );

      const updatedTrainer = await mutate(
        ownerBSession,
        `/trainers/${createdTrainerId}`,
        "PATCH",
        { specialization: "Movement", experience: 6 }
      );
      assertStatus(updatedTrainer, 200);
      assert.equal(
        updatedTrainer.payload.data.trainer.specialization,
        "Movement"
      );

      const disabledTrainer = await mutate(
        ownerBSession,
        `/trainers/${createdTrainerId}/status`,
        "PATCH",
        { isActive: false }
      );
      assertStatus(disabledTrainer, 200);
      assert.equal(disabledTrainer.payload.data.trainer.isActive, false);

      const invalidTrainerFilter = await requestJson(
        "/trainers?status=unknown",
        { cookie: ownerASession.cookie }
      );
      assertStatus(invalidTrainerFilter, 400);
    });

    await t.test("attendance and reports use only the authenticated owner's gyms", async () => {
      const gyms = await requestJson("/attendance/gyms", {
        cookie: ownerASession.cookie,
      });
      assertStatus(gyms, 200);
      assert.equal(gyms.payload.data.gyms.length, 2);
      assertNoStore(gyms);

      const attendanceList = await requestJson(
        `/attendance?startDate=${fixture.todayDate}&endDate=${fixture.todayDate}&page=1&limit=10`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(attendanceList, 200);
      assert.equal(attendanceList.payload.data.pagination.total, 2);
      assert.equal(
        attendanceList.payload.data.attendance.some(
          (entry) => entry.id === String(fixture.attendanceB._id)
        ),
        false
      );
      assertNoSensitiveFields(attendanceList.payload.data);

      const attendanceDetails = await requestJson(
        `/attendance/${fixture.attendanceA1._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(attendanceDetails, 200);
      assert.equal(
        attendanceDetails.payload.data.attendance.member.id,
        String(fixture.memberA._id)
      );

      const foreignAttendance = await requestJson(
        `/attendance/${fixture.attendanceB._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(foreignAttendance, 404);

      const summaryBefore = await requestJson(
        `/attendance/summary?date=${fixture.todayDate}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(summaryBefore, 200);
      assert.deepEqual(
        {
          total: summaryBefore.payload.data.total,
          checkedOut: summaryBefore.payload.data.checkedOut,
          currentlyCheckedIn: summaryBefore.payload.data.currentlyCheckedIn,
        },
        { total: 2, checkedOut: 1, currentlyCheckedIn: 1 }
      );

      const invalidDates = await requestJson(
        `/attendance?startDate=${fixture.todayDate}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(invalidDates, 400);

      const checkedOut = await mutate(
        ownerASession,
        `/attendance/${fixture.attendanceA1._id}/check-out`,
        "PATCH"
      );
      assertStatus(checkedOut, 200);
      assert.ok(checkedOut.payload.data.attendance.checkOut);

      const createdCheckIn = await mutate(
        ownerASession,
        "/attendance/check-in",
        "POST",
        {
          memberId: String(fixture.memberA3._id),
          gymId: String(fixture.gymA1._id),
        }
      );
      if (
        createdCheckIn.response.status === 201
        && createdCheckIn.payload?.data?.attendance?.id
      ) {
        trackApiCreatedId(
          "attendance",
          createdCheckIn.payload.data.attendance.id
        );
      }
      assertStatus(createdCheckIn, 201);
      const checkInId = createdCheckIn.payload.data.attendance.id;
      assert.equal(
        createdCheckIn.payload.data.attendance.member.id,
        String(fixture.memberA3._id)
      );

      const foreignMemberCheckIn = await mutate(
        ownerASession,
        "/attendance/check-in",
        "POST",
        {
          memberId: String(fixture.memberB._id),
          gymId: String(fixture.gymA1._id),
        }
      );
      assertStatus(foreignMemberCheckIn, 409);

      const checkedOutApiCheckIn = await mutate(
        ownerASession,
        `/attendance/${checkInId}/check-out`,
        "PATCH"
      );
      assertStatus(checkedOutApiCheckIn, 200);

      const reports = await requestJson(
        `/reports?startDate=${fixture.todayDate}&endDate=${fixture.todayDate}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(reports, 200);
      assertNoStore(reports);
      assert.equal(reports.payload.data.revenue.paymentCount, 2);
      assert.deepEqual(
        reports.payload.data.revenue.currencies.map((entry) => entry.currency),
        ["INR", "USD"]
      );
      assert.equal(reports.payload.data.memberships.currentActive, 3);
      assert.equal(reports.payload.data.memberships.expired, 1);
      assert.equal(reports.payload.data.attendance.visits, 3);
      assert.equal(reports.payload.data.attendance.checkedOut, 3);
      assertNoSensitiveFields(reports.payload.data);

      const ownerBReports = await requestJson(
        `/reports?startDate=${fixture.todayDate}&endDate=${fixture.todayDate}`,
        { cookie: ownerBSession.cookie }
      );
      assertStatus(ownerBReports, 200);
      assert.equal(ownerBReports.payload.data.revenue.paymentCount, 1);
      assert.deepEqual(
        ownerBReports.payload.data.revenue.currencies.map(
          (entry) => entry.currency
        ),
        ["CAD"]
      );

      const invalidReportRange = await requestJson(
        `/reports?startDate=${fixture.todayDate}&endDate=2020-01-01`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(invalidReportRange, 400);
    });

    await t.test("settings and CMS mutations persist only inside the owned gym scope", async () => {
      const settings = await requestJson("/settings", {
        cookie: ownerASession.cookie,
      });
      assertStatus(settings, 200);
      assertNoStore(settings);
      assert.equal(settings.payload.data.gyms.length, 2);
      assert.equal(
        settings.payload.data.profile.id,
        String(fixture.ownerA._id)
      );
      assertNoSensitiveFields(settings.payload.data);

      const gymSettings = await requestJson(
        `/settings/gyms/${fixture.gymA1._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(gymSettings, 200);
      assert.equal(
        gymSettings.payload.data.gym.id,
        String(fixture.gymA1._id)
      );
      assertNoSensitiveFields(gymSettings.payload.data);

      const foreignGymSettings = await requestJson(
        `/settings/gyms/${fixture.gymB._id}`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(foreignGymSettings, 404);

      const profileWithoutCsrf = await requestJson("/settings/profile", {
        method: "PATCH",
        cookie: ownerASession.cookie,
        body: { name: "Should not apply" },
      });
      assertStatus(profileWithoutCsrf, 403);

      const rejectedOwnerFields = await mutate(
        ownerASession,
        "/settings/profile",
        "PATCH",
        { email: "changed@fitzone.test", role: "user" }
      );
      assertStatus(rejectedOwnerFields, 400);

      const ownerProfileUpdate = await mutate(
        ownerASession,
        "/settings/profile",
        "PATCH",
        { name: `Updated owner ${runId.slice(0, 8)}`, phone: "+1 555 010 5050" }
      );
      assertStatus(ownerProfileUpdate, 200);
      assert.equal(
        ownerProfileUpdate.payload.data.profile.name,
        `Updated owner ${runId.slice(0, 8)}`
      );
      const persistedOwner = await User.findById(fixture.ownerA._id).lean();
      assert.equal(persistedOwner.email, fixture.ownerA.email);
      assert.equal(persistedOwner.role, "owner");
      assert.equal(persistedOwner.phone, "+1 555 010 5050");

      const gymUpdate = await mutate(
        ownerASession,
        `/settings/gyms/${fixture.gymA1._id}`,
        "PATCH",
        {
          description: "Updated isolated gym description.",
          contactInfo: { phone: "+1 555 010 6060" },
          facilities: ["Cardio", "Weights"],
        }
      );
      assertStatus(gymUpdate, 200);
      assert.equal(
        gymUpdate.payload.data.gym.description,
        "Updated isolated gym description."
      );
      const persistedGym = await Gym.findById(fixture.gymA1._id).lean();
      assert.equal(persistedGym.contactInfo.phone, "+1 555 010 6060");
      assert.deepEqual(persistedGym.facilities, ["Cardio", "Weights"]);

      const cmsGyms = await requestJson("/cms", {
        cookie: ownerASession.cookie,
      });
      assertStatus(cmsGyms, 200);
      assert.equal(cmsGyms.payload.data.gyms.length, 2);
      assertNoStore(cmsGyms);

      const cms = await requestJson(`/cms/gyms/${fixture.gymA1._id}`, {
        cookie: ownerASession.cookie,
      });
      assertStatus(cms, 200);
      assert.equal(cms.payload.data.gym.id, String(fixture.gymA1._id));
      assert.equal(cms.payload.data.sections.about.status, "draft");

      const foreignCms = await requestJson(`/cms/gyms/${fixture.gymB._id}`, {
        cookie: ownerASession.cookie,
      });
      assertStatus(foreignCms, 404);

      const aboutContent = {
        headline: "Integration gym",
        introduction: "A private owner integration gym.",
        description: "Test-only published content.",
        mission: "Verify owner CMS persistence.",
        imageUrl: null,
      };
      const publishedAbout = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/about`,
        "PATCH",
        { action: "publish", ...aboutContent }
      );
      assertStatus(publishedAbout, 200);
      assert.equal(
        publishedAbout.payload.data.sections.about.status,
        "published"
      );
      const draftAbout = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/about`,
        "PATCH",
        { action: "draft", ...aboutContent, headline: "Draft headline" }
      );
      assertStatus(draftAbout, 200);
      assert.equal(
        draftAbout.payload.data.sections.about.hasUnpublishedChanges,
        true
      );

      const facilities = [{
        title: "Integration weights",
        description: "Fixture facility.",
        imageUrl: null,
        displayOrder: 0,
      }];
      const publishedFacilities = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/facilities`,
        "PATCH",
        { action: "publish", facilities }
      );
      assertStatus(publishedFacilities, 200);
      assert.equal(
        publishedFacilities.payload.data.sections.facilities.status,
        "published"
      );

      const cmsTrainers = await requestJson(
        `/cms/gyms/${fixture.gymA1._id}/trainers?page=1&limit=10`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(cmsTrainers, 200);
      assert.equal(cmsTrainers.payload.data.pagination.total, 1);
      assert.equal(cmsTrainers.payload.data.trainers[0].isPublished, false);

      const cmsPlans = await requestJson(
        `/cms/gyms/${fixture.gymA1._id}/plans?page=1&limit=10`,
        { cookie: ownerASession.cookie }
      );
      assertStatus(cmsPlans, 200);
      assert.equal(cmsPlans.payload.data.pagination.total, 1);
      assert.equal(cmsPlans.payload.data.plans[0].isPublished, false);

      const publishedTrainer = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/trainers/${fixture.trainerA1._id}/publication`,
        "PATCH",
        { isPublished: true }
      );
      assertStatus(publishedTrainer, 200);
      assert.equal(publishedTrainer.payload.data.trainer.isPublished, true);

      const publishedPlan = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/plans/${fixture.planA1._id}/publication`,
        "PATCH",
        { isPublished: true }
      );
      assertStatus(publishedPlan, 200);
      assert.equal(publishedPlan.payload.data.plan.isPublished, true);

      const crossOwnerPublication = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/plans/${fixture.planB._id}/publication`,
        "PATCH",
        { isPublished: true }
      );
      assertStatus(crossOwnerPublication, 404);

      const unpublishAbout = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/about`,
        "PATCH",
        { action: "unpublish" }
      );
      assertStatus(unpublishAbout, 200);
      assert.equal(
        unpublishAbout.payload.data.sections.about.status,
        "draft"
      );

      const unpublishFacilities = await mutate(
        ownerASession,
        `/cms/gyms/${fixture.gymA1._id}/facilities`,
        "PATCH",
        { action: "unpublish" }
      );
      assertStatus(unpublishFacilities, 200);
      assert.equal(
        unpublishFacilities.payload.data.sections.facilities.status,
        "draft"
      );

      const finalGym = await Gym.findById(fixture.gymA1._id).lean();
      assert.equal(finalGym.websiteContent.aboutPublished, undefined);
      assert.equal(finalGym.websiteContent.facilitiesPublished, undefined);
    });

    if (browserSignalPath) {
      viteProcess = await startVite(tempDirectory);
      await waitForHttp(
        viteProcess,
        `${BROWSER_BASE_URL}/login`,
        200,
        20_000
      );
      await waitForBrowserQa({
        email: fixture.ownerA.email,
        runId,
        signalPath: browserSignalPath,
        viteProcess,
      });
    }
  } finally {
    const cleanupErrors = [];

    for (const child of [viteProcess, apiProcess]) {
      try {
        await stopServer(child);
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
      throw new AggregateError(cleanupErrors, "Owner integration cleanup failed.");
    }
  }
});
