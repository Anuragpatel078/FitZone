import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";
import test from "node:test";
import Gym from "../../models/Gym.js";
import Invoice from "../../models/Invoice.js";
import Membership from "../../models/Membership.js";
import MembershipPlan from "../../models/MembershipPlan.js";
import Notification from "../../models/Notification.js";
import Payment from "../../models/Payment.js";
import RazorpayWebhookEvent from "../../models/RazorpayWebhookEvent.js";
import User from "../../models/User.js";
import { hashPassword } from "../../utils/password.js";
import { assertSafeTestMongoUri, testMongoConfig } from
  "./testDatabaseConfig.js";
import { getAvailableTestPort } from "./testPorts.js";
import {
  assertSafeTestReplicaSetUri,
  testReplicaSetConfig,
} from "./testReplicaSetDatabaseConfig.js";

const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const API_PORT = await getAvailableTestPort();
const API_BASE_URL = `http://127.0.0.1:${API_PORT}/api/v1`;
const useReplicaSet = process.env.FITZONE_PAYMENT_REPLICA_TEST === "1";
const paymentMongoConfig = useReplicaSet
  ? testReplicaSetConfig
  : testMongoConfig;
const ACCESS_COOKIE_NAME = "fitzone_payment_it_access";
const CSRF_COOKIE_NAME = "fitzone_payment_it_csrf";
const TEST_PASSWORD = "FitZone#PaymentIntegrationA9";
const PAYMENT_KEY_ID = "rzp_test_fitzone_integration";
const PAYMENT_KEY_SECRET = "fitzone-local-mock-payment-secret";

const delay = (milliseconds) =>
  new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));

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

const createChildEnvironment = (tempDirectory, runId) => {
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
  environment.PORT = String(API_PORT);
  environment.CLIENT_URL = "http://127.0.0.1:5173";
  environment.NODE_ENV = "test";
  environment.MONGODB_URI = paymentMongoConfig.uri;
  environment.JWT_ACCESS_SECRET =
    `${randomUUID().replaceAll("-", "")}${randomUUID().replaceAll("-", "")}`;
  environment.JWT_ACCESS_EXPIRES_IN = "30m";
  environment.COOKIE_NAME = ACCESS_COOKIE_NAME;
  environment.CSRF_COOKIE_NAME = CSRF_COOKIE_NAME;
  environment.JWT_ISSUER = "fitzone-payment-integration-test";
  environment.JWT_AUDIENCE = "fitzone-payment-integration-client";
  environment.EMAIL_PROVIDER = "none";
  environment.RAZORPAY_KEY_ID = PAYMENT_KEY_ID;
  environment.RAZORPAY_KEY_SECRET = PAYMENT_KEY_SECRET;
  environment.RAZORPAY_WEBHOOK_SECRET = `fitzone-webhook-${runId}`;
  environment.LOGIN_RATE_LIMIT_MAX = "1000";

  return environment;
};

const startServer = (tempDirectory, runId) => {
  const serverFile = join(SERVER_ROOT, "server.js");
  const preloadFile = join(
    SERVER_ROOT,
    "tests",
    "integration",
    "mockRazorpay.preload.js"
  );
  const child = spawn(
    process.execPath,
    ["--import", pathToFileURL(preloadFile).href, serverFile],
    {
      cwd: tempDirectory,
      env: createChildEnvironment(tempDirectory, runId),
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    }
  );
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

const waitForApi = async (child) => {
  const deadline = Date.now() + 20_000;

  while (Date.now() < deadline) {
    if (child.spawnFailure || child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `The isolated API exited before becoming ready.${child.startupOutput ? `\n${child.startupOutput.trim()}` : ""}`
      );
    }

    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      if (response.status === 200) {
        return;
      }
    } catch {
      // The API may need a short interval to bind after starting.
    }

    await delay(200);
  }

  throw new Error("The isolated FITZONE API did not become ready in time.");
};

const stopServer = async (child) => {
  if (
    !child?.pid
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

const getCookie = (response, cookieName) => {
  const cookieHeaders = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie")].filter(Boolean);
  const cookie = cookieHeaders.find((value) =>
    value.startsWith(`${cookieName}=`)
  );

  assert.ok(cookie, `Expected ${cookieName} cookie from the API.`);
  return cookie.split(";", 1)[0];
};

const requestJson = async (path, {
  method = "GET",
  cookie,
  csrfToken,
  body,
  headers: extraHeaders = {},
} = {}) => {
  const headers = { Accept: "application/json", ...extraHeaders };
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

  return { response, payload: await response.json() };
};

const createSession = async (email) => {
  const login = await requestJson("/auth/login", {
    method: "POST",
    body: { email, password: TEST_PASSWORD },
  });
  assert.equal(
    login.response.status,
    200,
    `Test account login failed. ${login.payload?.message || ""}`
  );
  return getCookie(login.response, ACCESS_COOKIE_NAME);
};

const createCsrfSession = async (accessCookie) => {
  const result = await requestJson("/auth/csrf-token", {
    cookie: accessCookie,
  });
  assert.equal(result.response.status, 200);
  return {
    cookie: `${accessCookie}; ${getCookie(result.response, CSRF_COOKIE_NAME)}`,
    token: result.payload.data.csrfToken,
  };
};

const sign = (secret, value) =>
  createHmac("sha256", secret).update(value).digest("hex");

const verifyCheckoutPayment = ({ session, payment, paymentId }) =>
  requestJson("/checkout/verify", {
    method: "POST",
    cookie: session.cookie,
    csrfToken: session.token,
    body: {
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: sign(
        PAYMENT_KEY_SECRET,
        `${payment.razorpayOrderId}|${paymentId}`
      ),
    },
  });

const sendWebhook = async ({
  eventId,
  secret,
  event,
  payment,
}) => {
  const rawBody = JSON.stringify({
    event,
    payload: { payment: { entity: payment } },
  });
  const response = await fetch(`${API_BASE_URL}/webhooks/razorpay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Razorpay-Event-Id": eventId,
      "X-Razorpay-Signature": sign(secret, rawBody),
    },
    body: rawBody,
  });

  return { response, payload: await response.json() };
};

const assertStatus = (result, expected) => {
  assert.equal(
    result.response.status,
    expected,
    `Expected HTTP ${expected}; received ${JSON.stringify(result.payload)}`
  );
};

test("checkout, webhook replay, and CMS publishing integrate with isolated MongoDB", async (t) => {
  const runId = randomUUID();
  const emailSuffix = runId.replaceAll("-", "");
  const idempotencyKey = `payment_${emailSuffix}`;
  const webhookSecret = `fitzone-webhook-${runId}`;
  const failedPaymentId = `pay_failed${emailSuffix}`;
  const capturedPaymentId = `pay_captured${emailSuffix}`;
  const conflictPaymentId = `pay_conflict${emailSuffix}`;
  const failedEventId = `event_failed_${emailSuffix}`;
  const capturedEventId = `event_captured_${emailSuffix}`;
  const conflictIdempotencyKey = `conflict_${emailSuffix}`;
  let tempDirectory;
  let apiProcess;
  let owner;
  let member;
  let conflictMember;
  let gym;
  let plan;

  if (useReplicaSet) {
    assertSafeTestReplicaSetUri(paymentMongoConfig.uri);
    assert.deepEqual(paymentMongoConfig, testReplicaSetConfig);
  } else {
    assertSafeTestMongoUri(paymentMongoConfig.uri);
    assert.deepEqual(paymentMongoConfig, {
      uri: "mongodb://127.0.0.1:27018/fitzone_step1248_test",
      host: "127.0.0.1",
      port: 27018,
      databaseName: "fitzone_step1248_test",
    });
  }

  try {
    await assertPortAvailable(API_PORT);
    tempDirectory = await mkdtemp(join(tmpdir(), "fitzone-payment-it-"));
    try {
      await stat(join(tempDirectory, ".env"));
      throw new Error("Refusing to start integration services beside an environment file.");
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    await mongoose.connect(paymentMongoConfig.uri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true,
    });
    await mongoose.connection.db.admin().command({ ping: 1 });
    assert.equal(mongoose.connection.host, paymentMongoConfig.host);
    assert.equal(Number(mongoose.connection.port), paymentMongoConfig.port);
    assert.equal(mongoose.connection.db.databaseName, paymentMongoConfig.databaseName);
    assert.equal(
      await Gym.countDocuments(),
      0,
      "The public API integration fixture requires an otherwise empty test database."
    );

    const passwordHash = await hashPassword(TEST_PASSWORD);
    owner = await User.create({
      name: `Payment test owner ${emailSuffix.slice(0, 8)}`,
      email: `owner-${emailSuffix}@fitzone.test`,
      password: passwordHash,
      role: "owner",
      isActive: true,
      emailVerified: true,
      isEmailVerified: true,
    });
    member = await User.create({
      name: `Payment test member ${emailSuffix.slice(0, 8)}`,
      email: `member-${emailSuffix}@fitzone.test`,
      password: passwordHash,
      role: "user",
      isActive: true,
      emailVerified: true,
      isEmailVerified: true,
    });
    gym = await Gym.create({
      name: `Payment integration gym ${emailSuffix.slice(0, 8)}`,
      owner: owner._id,
      address: {
        line1: "1 Test Lane",
        city: "Test City",
        state: "Test State",
        postalCode: "00000",
        country: "Test",
      },
    });
    plan = await MembershipPlan.create({
      name: `Integration plan ${emailSuffix.slice(0, 8)}`,
      description: "Isolated checkout integration fixture.",
      duration: 30,
      price: 125.5,
      features: ["Test-only feature"],
      isActive: true,
      isPublished: true,
      gym: gym._id,
    });

    apiProcess = startServer(tempDirectory, runId);
    await waitForApi(apiProcess);

    const memberAccess = await createSession(member.email);
    const memberSession = await createCsrfSession(memberAccess);
    const ownerAccess = await createSession(owner.email);
    const ownerSession = await createCsrfSession(ownerAccess);

    await t.test("checkout creates and reuses a pending order without exposing secrets", async () => {
      const anonymous = await requestJson("/checkout/orders", {
        method: "POST",
        body: { planId: String(plan._id) },
        headers: { "Idempotency-Key": idempotencyKey },
      });
      assertStatus(anonymous, 401);

      const ownerCheckout = await requestJson("/checkout/orders", {
        method: "POST",
        cookie: ownerSession.cookie,
        csrfToken: ownerSession.token,
        body: { planId: String(plan._id) },
        headers: { "Idempotency-Key": idempotencyKey },
      });
      assertStatus(ownerCheckout, 403);

      const withoutCsrf = await requestJson("/checkout/orders", {
        method: "POST",
        cookie: memberSession.cookie,
        body: { planId: String(plan._id) },
        headers: { "Idempotency-Key": idempotencyKey },
      });
      assertStatus(withoutCsrf, 403);

      const created = await requestJson("/checkout/orders", {
        method: "POST",
        cookie: memberSession.cookie,
        csrfToken: memberSession.token,
        body: { planId: String(plan._id) },
        headers: { "Idempotency-Key": idempotencyKey },
      });
      assertStatus(created, 201);
      assert.equal(created.payload.success, true);
      assert.equal(created.response.headers.get("cache-control"), "no-store");
      const order = created.payload.data.order;
      assert.match(order.id, /^order_[A-Za-z0-9]+$/);
      assert.equal(order.amount, 12550);
      assert.equal(order.currency, "INR");
      assert.equal(order.keyId, PAYMENT_KEY_ID);
      assert.equal(JSON.stringify(order).includes(PAYMENT_KEY_SECRET), false);
      assert.equal(JSON.stringify(order).includes(webhookSecret), false);

      const payment = await Payment.findOne({
        user: member._id,
        idempotencyKey,
      })
        .select("+idempotencyKey")
        .lean();
      assert.ok(payment);
      assert.equal(payment.amount, 125.5);
      assert.equal(payment.currency, "INR");
      assert.equal(payment.status, "pending");
      assert.equal(payment.razorpayOrderId, order.id);
      assert.equal(payment.idempotencyKey, idempotencyKey);

      const membership = await Membership.findById(payment.membership).lean();
      assert.equal(membership.user.toString(), member._id.toString());
      assert.equal(membership.status, "pending");

      const agedAt = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      await Payment.collection.updateOne(
        { _id: payment._id },
        { $set: { createdAt: agedAt, updatedAt: agedAt } }
      );
      await Membership.collection.updateOne(
        { _id: payment.membership },
        {
          $set: {
            createdAt: agedAt,
            startDate: agedAt,
            endDate: new Date(agedAt.getTime() + 30 * 24 * 60 * 60 * 1000),
            updatedAt: agedAt,
          },
        }
      );

      const retry = await requestJson("/checkout/orders", {
        method: "POST",
        cookie: memberSession.cookie,
        csrfToken: memberSession.token,
        body: { planId: String(plan._id) },
        headers: { "Idempotency-Key": idempotencyKey },
      });
      assertStatus(retry, 200);
      assert.equal(retry.payload.data.order.id, order.id);
      assert.equal(await Payment.countDocuments({ user: member._id }), 1);
      assert.equal(await Membership.countDocuments({ user: member._id }), 1);
      assert.equal(
        (await Payment.findById(payment._id).lean()).createdAt.getTime(),
        agedAt.getTime(),
        "Retrying an aged pending order must not silently replace its age or order."
      );

      const duplicateRequests = await Promise.all([
        requestJson("/checkout/orders", {
          method: "POST",
          cookie: memberSession.cookie,
          csrfToken: memberSession.token,
          body: { planId: String(plan._id) },
          headers: { "Idempotency-Key": idempotencyKey },
        }),
        requestJson("/checkout/orders", {
          method: "POST",
          cookie: memberSession.cookie,
          csrfToken: memberSession.token,
          body: { planId: String(plan._id) },
          headers: { "Idempotency-Key": idempotencyKey },
        }),
      ]);
      for (const duplicate of duplicateRequests) {
        assertStatus(duplicate, 200);
        assert.equal(duplicate.payload.data.order.id, order.id);
      }
    });

    await t.test(
      useReplicaSet
        ? "payment transaction rolls back when invoice creation fails"
        : "captured verification fails closed without Mongo transactions",
      async () => {
      const payment = await Payment.findOne({
        user: member._id,
        idempotencyKey,
      }).lean();
      assert.ok(payment?.razorpayOrderId);
      let verification;
      if (useReplicaSet) {
        await MembershipPlan.collection.updateOne(
          { _id: plan._id },
          { $unset: { name: "" } }
        );
        try {
          verification = await verifyCheckoutPayment({
            session: memberSession,
            payment,
            paymentId: capturedPaymentId,
          });
        } finally {
          await MembershipPlan.collection.updateOne(
            { _id: plan._id },
            { $set: { name: plan.name } }
          );
        }
        assertStatus(verification, 409);
      } else {
        verification = await verifyCheckoutPayment({
          session: memberSession,
          payment,
          paymentId: capturedPaymentId,
        });
        assertStatus(verification, 503);
      }

      const unchangedPayment = await Payment.findById(payment._id).lean();
      const unchangedMembership = await Membership.findById(
        payment.membership
      ).lean();
      assert.equal(unchangedPayment.status, "pending");
      assert.equal(unchangedPayment.razorpayPaymentId, undefined);
      assert.equal(unchangedMembership.status, "pending");
      assert.equal(
        await Invoice.countDocuments({ payment: payment._id }),
        0,
        "A failed payment transaction must not leave an invoice."
      );
    });

    await t.test("failed webhook is persisted once and replay is idempotent", async () => {
      const payment = await Payment.findOne({
        user: member._id,
        idempotencyKey,
      }).lean();
      const webhookPayment = {
        id: failedPaymentId,
        order_id: payment.razorpayOrderId,
        amount: 12550,
        currency: "INR",
        status: "failed",
        captured: false,
      };
      const first = await sendWebhook({
        eventId: failedEventId,
        secret: webhookSecret,
        event: "payment.failed",
        payment: webhookPayment,
      });
      assertStatus(first, 200);
      assert.equal(first.payload.data.replayed, false);

      const replay = await sendWebhook({
        eventId: failedEventId,
        secret: webhookSecret,
        event: "payment.failed",
        payment: webhookPayment,
      });
      assertStatus(replay, 200);
      assert.equal(replay.payload.data.replayed, true);
      assert.equal(
        await RazorpayWebhookEvent.countDocuments({ eventId: failedEventId }),
        1
      );

      const unchangedPayment = await Payment.findById(payment._id).lean();
      const unchangedMembership = await Membership.findById(
        payment.membership
      ).lean();
      assert.equal(unchangedPayment.status, "pending");
      assert.equal(unchangedMembership.status, "pending");
    });

    await t.test(
      useReplicaSet
        ? "concurrent verification and webhook activate exactly once"
        : "captured webhook remains retryable when transactions are unavailable",
      async () => {
      const payment = await Payment.findOne({
        user: member._id,
        idempotencyKey,
      }).lean();
      const webhookPayment = {
        id: capturedPaymentId,
        order_id: payment.razorpayOrderId,
        amount: 12550,
        currency: "INR",
        status: "captured",
        captured: true,
      };

      if (!useReplicaSet) {
        const result = await sendWebhook({
          eventId: capturedEventId,
          secret: webhookSecret,
          event: "payment.captured",
          payment: webhookPayment,
        });
        assertStatus(result, 503);
        assert.equal(
          await RazorpayWebhookEvent.countDocuments({ eventId: capturedEventId }),
          0
        );
        assert.equal(
          (await Payment.findById(payment._id).lean()).status,
          "pending"
        );
        assert.equal(
          (await Membership.findById(payment.membership).lean()).status,
          "pending"
        );
        return;
      }

      const activationWindowStart = Date.now();
      const [verificationA, verificationB, webhook] = await Promise.all([
        verifyCheckoutPayment({
          session: memberSession,
          payment,
          paymentId: capturedPaymentId,
        }),
        verifyCheckoutPayment({
          session: memberSession,
          payment,
          paymentId: capturedPaymentId,
        }),
        sendWebhook({
          eventId: capturedEventId,
          secret: webhookSecret,
          event: "payment.captured",
          payment: webhookPayment,
        }),
      ]);
      const activationWindowEnd = Date.now();

      assertStatus(verificationA, 200);
      assertStatus(verificationB, 200);
      assertStatus(webhook, 200);
      assert.equal(
        await RazorpayWebhookEvent.countDocuments({ eventId: capturedEventId }),
        1
      );

      const completedPayment = await Payment.findById(payment._id)
        .select("+razorpayPaymentId")
        .lean();
      const activeMembership = await Membership.findById(payment.membership)
        .lean();
      const invoices = await Invoice.find({ payment: payment._id }).lean();
      assert.equal(completedPayment.status, "completed");
      assert.equal(completedPayment.razorpayPaymentId, capturedPaymentId);
      assert.equal(activeMembership.status, "active");
      assert.ok(activeMembership.startDate.getTime() >= activationWindowStart);
      assert.ok(activeMembership.startDate.getTime() <= activationWindowEnd);
      assert.equal(
        activeMembership.endDate.getTime() - activeMembership.startDate.getTime(),
        30 * 24 * 60 * 60 * 1000
      );
      assert.equal(invoices.length, 1);
      assert.equal(invoices[0].payment.toString(), payment._id.toString());
      assert.equal(
        verificationA.payload.data.invoiceNumber,
        verificationB.payload.data.invoiceNumber
      );

      const duplicateWebhook = await sendWebhook({
        eventId: capturedEventId,
        secret: webhookSecret,
        event: "payment.captured",
        payment: webhookPayment,
      });
      assertStatus(duplicateWebhook, 200);
      assert.equal(duplicateWebhook.payload.data.replayed, true);
      assert.equal(await Invoice.countDocuments({ payment: payment._id }), 1);
      assert.equal(
        await Invoice.countDocuments({ invoiceNumber: invoices[0].invoiceNumber }),
        1
      );
    });

    if (useReplicaSet) {
      await t.test("overlapping membership is denied and captured conflict is recoverable", async () => {
        const overlapCheckout = await requestJson("/checkout/orders", {
          method: "POST",
          cookie: memberSession.cookie,
          csrfToken: memberSession.token,
          body: { planId: String(plan._id) },
          headers: { "Idempotency-Key": `overlap_${emailSuffix}` },
        });
        assertStatus(overlapCheckout, 409);
        assert.equal(await Payment.countDocuments({ user: member._id }), 1);
        assert.equal(await Membership.countDocuments({ user: member._id }), 1);

        conflictMember = await User.create({
          name: `Conflict test member ${emailSuffix.slice(0, 8)}`,
          email: `conflict-member-${emailSuffix}@fitzone.test`,
          password: await hashPassword(TEST_PASSWORD),
          role: "user",
          isActive: true,
          emailVerified: true,
          isEmailVerified: true,
        });
        const conflictAccess = await createSession(conflictMember.email);
        const conflictSession = await createCsrfSession(conflictAccess);
        const conflictOrder = await requestJson("/checkout/orders", {
          method: "POST",
          cookie: conflictSession.cookie,
          csrfToken: conflictSession.token,
          body: { planId: String(plan._id) },
          headers: { "Idempotency-Key": conflictIdempotencyKey },
        });
        assertStatus(conflictOrder, 201);

        const conflictPayment = await Payment.findOne({
          user: conflictMember._id,
          idempotencyKey: conflictIdempotencyKey,
        }).lean();
        const capturedMembershipStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
        await Membership.create({
          user: conflictMember._id,
          gym: gym._id,
          membershipPlan: plan._id,
          startDate: capturedMembershipStart,
          endDate: new Date(capturedMembershipStart.getTime() + 30 * 24 * 60 * 60 * 1000),
          status: "active",
        });

        const conflictVerification = await verifyCheckoutPayment({
          session: conflictSession,
          payment: conflictPayment,
          paymentId: conflictPaymentId,
        });
        assertStatus(conflictVerification, 409);
        assert.match(conflictVerification.payload.message, /Do not pay again/);

        const preservedPayment = await Payment.findById(conflictPayment._id)
          .select("+razorpayPaymentId +reconciliationRequired")
          .lean();
        const pendingMembership = await Membership.findById(
          conflictPayment.membership
        ).lean();
        assert.equal(preservedPayment.status, "pending");
        assert.equal(preservedPayment.razorpayPaymentId, conflictPaymentId);
        assert.equal(preservedPayment.reconciliationRequired, true);
        assert.equal(pendingMembership.status, "pending");
        assert.equal(
          await Invoice.countDocuments({ payment: conflictPayment._id }),
          0
        );

        const retry = await verifyCheckoutPayment({
          session: conflictSession,
          payment: conflictPayment,
          paymentId: conflictPaymentId,
        });
        assertStatus(retry, 409);
        assert.match(retry.payload.message, /Do not pay again/);
      });
    }

    await t.test("published CMS content is public while draft edits stay private", async () => {
      const about = {
        headline: `Published ${emailSuffix.slice(0, 8)}`,
        introduction: "Visible test-only introduction.",
        description: "Isolated public CMS integration.",
        mission: "Verify publish and draft separation.",
        imageUrl: null,
      };
      const published = await requestJson(`/cms/gyms/${gym._id}/about`, {
        method: "PATCH",
        cookie: ownerSession.cookie,
        csrfToken: ownerSession.token,
        body: { action: "publish", ...about },
      });
      assertStatus(published, 200);
      assert.equal(published.payload.data.sections.about.status, "published");

      const publicContent = await requestJson("/public/website");
      assertStatus(publicContent, 200);
      assert.equal(publicContent.payload.data.about.headline, about.headline);

      const draft = await requestJson(`/cms/gyms/${gym._id}/about`, {
        method: "PATCH",
        cookie: ownerSession.cookie,
        csrfToken: ownerSession.token,
        body: { action: "draft", ...about, headline: "Private draft" },
      });
      assertStatus(draft, 200);
      const publicAfterDraft = await requestJson("/public/website");
      assertStatus(publicAfterDraft, 200);
      assert.equal(
        publicAfterDraft.payload.data.about.headline,
        about.headline
      );
    });
  } finally {
    const cleanupErrors = [];
    const runCleanup = async (cleanup) => {
      try {
        await cleanup();
      } catch (error) {
        cleanupErrors.push(error);
      }
    };

    try {
      await stopServer(apiProcess);
    } catch (error) {
      cleanupErrors.push(error);
    }

    if (mongoose.connection.readyState === 1) {
        const fixtureUserIds = [member?._id, conflictMember?._id].filter(Boolean);
        if (fixtureUserIds.length > 0) {
          await runCleanup(async () => {
            const ids = await Payment.distinct("_id", { user: { $in: fixtureUserIds } });
            await Notification.deleteMany({
              user: { $in: [owner?._id, ...fixtureUserIds].filter(Boolean) },
              gym: gym?._id,
              sourceKey: { $in: ids.flatMap((id) => [
                `payment-completed:${id}`,
                `owner-payment-completed:${id}`,
              ]) },
            });
          });
          await runCleanup(() => Invoice.deleteMany({
            user: { $in: fixtureUserIds },
          }));
          await runCleanup(() => Payment.deleteMany({
            user: { $in: fixtureUserIds },
          }));
          await runCleanup(() => Membership.deleteMany({
            user: { $in: fixtureUserIds },
          }));
          await runCleanup(() => User.deleteMany({
            _id: { $in: [owner?._id, ...fixtureUserIds].filter(Boolean) },
          }));
        } else if (owner) {
          await runCleanup(() => User.deleteOne({ _id: owner._id }));
        }
        await runCleanup(() => RazorpayWebhookEvent.deleteMany({
          eventId: { $in: [failedEventId, capturedEventId] },
        }));
      if (plan) {
        await runCleanup(() => MembershipPlan.deleteOne({ _id: plan._id }));
      }
      if (gym) {
        await runCleanup(() => Gym.deleteOne({ _id: gym._id }));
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
      throw new AggregateError(
        cleanupErrors,
        "Payment integration cleanup failed."
      );
    }
  }
});
