# FITZONE backend testing

## Safety boundaries

The normal application starts through `server.js` and reads its database URI
from the application environment configuration. Do not use that startup path
for integration tests. Never copy an Atlas URI, production credentials, or
application `.env` values into a test command.

The dedicated integration-test configuration is
`tests/integration/testDatabaseConfig.js`. It is a fixed, immutable target:

- Host: `127.0.0.1`
- Host port: `27018`
- Database: `fitzone_step1248_test`
- URI scheme: standard `mongodb://` only
- Credentials: none; MongoDB is bound to loopback only

It does not load dotenv or read environment variables. Its guard rejects any
other host, port, database name, URI option, or embedded credentials. Test
code that connects to MongoDB must use this configuration and guard; do not
import the normal application database configuration from integration tests.

## Prerequisites

- Docker Desktop is installed and Docker Engine is running.
- The local `mongo:7` image is available. The setup script will not pull it.
- Host port `27018` and the dedicated resource names are unused.

## Setup and start

From `server` in PowerShell:

```powershell
.\scripts\setupMongoIntegrationTest.ps1
```

The script performs read-only conflict checks first. It refuses to proceed if
the Docker Engine is unavailable, the exact container/volume/network name is
already present, port `27018` is busy, or `mongo:7` is not present locally.
On success it creates only:

- Container: `fitzone-mongodb-test`
- Volume: `fitzone-mongodb-test-data`
- Network: `fitzone-mongodb-test-network`
- Loopback mapping: `127.0.0.1:27018` to container port `27017`

The container has a health check and uses no production or application
credentials. The setup script waits for health and runs the guarded connection
verification before reporting readiness. The Mongo image also creates an
anonymous `/data/configdb` volume; the persistent database files are on the
named FITZONE volume.

## Verify the guarded connection

```powershell
node .\scripts\verifyMongoIntegrationTest.js
```

The verifier connects using only the dedicated test configuration, pings the
server, and checks the actual host, port, and database name. It reports no
credentials or connection string. It does not import normal application
configuration or create test records.

## Member API integration tests

After the guarded connection check succeeds, run the real HTTP integration test
from `server`:

```powershell
node --test .\tests\integration\memberDashboard.integration.test.js
```

The test re-runs the guard before connecting, creates fixtures with unique
per-run identifiers, and starts the actual `server.js` in a fresh temporary
working directory with only test-specific environment values. It starts no
application using the normal `.env`. The API listens on port `5000`; the test
refuses to start if that port is occupied. Auth-email scenarios use a local
mock Resend preload and dummy test-only settings; it blocks all non-Resend
outbound requests. No provider credentials or real emails are used.

Every inserted document ID is tracked and cleanup deletes only those IDs from
the guarded test database. It does not drop a database or collection. If setup
or assertions fail, cleanup still attempts to stop the server, remove those
fixtures, close Mongo connections, and remove the temporary working directory.
The test does not perform destructive database tests.

For optional browser verification, set a unique completion-marker path under
`$env:TEMP` before running the same command:

```powershell
$marker = Join-Path $env:TEMP ('fitzone-browser-' + [guid]::NewGuid().ToString('N') + '.done')
$env:FITZONE_BROWSER_QA_DONE_FILE = $marker
node --test .\tests\integration\memberDashboard.integration.test.js
```

The test starts Vite on `127.0.0.1:5174`, with its environment directory in a
fresh temporary folder, then pauses and prints the test member email and URL.
After browser checks, write the run UUID shown in that email to the marker. If
the browser also changed that member's password, append
`:password-changed` to the UUID so the remaining API checks use the correct
test state. Remove only that exact marker after the test exits. Do not use a
real account or a normal application frontend process for this check.

## Owner API integration tests

After the guarded connection check succeeds, run the real owner API integration
test from `server`:

```powershell
node --test .\tests\integration\ownerDashboard.integration.test.js
```

The test re-runs the fixed MongoDB guard before connecting, starts the actual
Express server in a fresh temporary working directory, and uses test-only
owner/member accounts with cookie authentication and CSRF tokens. It exercises
dashboard aggregation and gym selection, members and memberships, plans,
trainers, attendance, reports, settings, and website CMS endpoints. Fixtures
include two separate owner scopes and are checked for cross-owner isolation.

The test creates data only in `fitzone_step1248_test`; fixture IDs, including
IDs returned from API-created plans, trainers, and attendance, are tracked for
cleanup. Cleanup deletes only those IDs, stops the API process, closes MongoDB,
and removes its temporary working directory. It does not drop a database or
collection, and it does not pass payment-provider or email credentials to the
application.

For owner browser QA, set a unique marker path under the OS temp directory
before running the owner suite:

```powershell
$marker = Join-Path $env:TEMP ('fitzone-owner-browser-' + [guid]::NewGuid().ToString('N') + '.done')
$env:FITZONE_OWNER_BROWSER_QA_DONE_FILE = $marker
node --test .\tests\integration\ownerDashboard.integration.test.js
```

The test starts Vite against the same isolated API, prints the temporary owner
account and local login URL, then waits for a marker containing the run UUID
shown in that email. The marker is accepted only from the OS temp directory
and should be removed after the test exits.

## Checkout, webhook, and CMS integration tests

Run the isolated payment and CMS regression suite with:

```powershell
node --test .\tests\integration\paymentLifecycle.integration.test.js
```

The test starts the actual API with a test-only preload that mocks Razorpay
order/payment responses and rejects all other outbound requests. It exercises
authenticated checkout creation/idempotent retry, CSRF and role checks,
pending payment/membership consistency, failed webhook replay, and public
content visibility after CMS publishing. Its fixtures are scoped to one
run-specific owner, member, gym, plan, payment key, and webhook event IDs.

The bundled MongoDB test container is a standalone server. The payment
verification tests therefore assert that captured payments fail closed and
leave state unchanged when MongoDB transactions are unavailable; they cannot
prove successful transaction-based activation. A separate disposable
replica-set test environment is required for that live verification. The
existing mocked backend tests cover the successful transaction callback and
activation invariants without contacting a payment provider.

## Run existing tests

Backend unit tests use mocks/stubs where applicable and do not require the
MongoDB test container. Run them with the safe wrapper from `server`; it uses
a fresh temporary working directory without an application `.env`, a local
test-only Mongo URI, no payment or email credentials, and explicitly uses the
process-local memory limiter for unit tests. Redis behavior is tested with
in-memory Redis-client mocks; the unit suite does not contact a Redis server.
Nested integration tests are intentionally excluded from this unit-test
wrapper:

```powershell
.\scripts\runBackendUnitTestsSafely.ps1
```

## Transactional email configuration

Email delivery is disabled by default with `EMAIL_PROVIDER=none`. To enable
Resend in a deployment environment, set `EMAIL_PROVIDER=resend`,
`RESEND_API_KEY`, and `EMAIL_FROM`; `EMAIL_REPLY_TO` is optional. The sender
must be an address on a domain verified in the Resend dashboard. Keep
credentials in the deployment secret manager; never put real credentials in
`.env.example`, tests, or integration-test commands.

Missing email credentials leave delivery unavailable without preventing the
API from starting. Invalid configured key/sender formats fail environment
validation with messages that do not echo their values. Requests use the
Resend [`POST /emails` API](https://resend.com/docs/api-reference/emails/send-email)
with an eight-second timeout; provider response bodies and credentials are
not logged or returned to clients. Verification links target
`/verify-email?token=...` and expire after 24 hours; reset links target
`/reset-password?token=...` and expire after 15 minutes. The database
continues to store only token hashes, and the verification/reset APIs consume
valid tokens once.

The email tests use mocked fetch responses and never contact Resend. They run
as part of the safe backend unit-test wrapper:

```powershell
.\scripts\runBackendUnitTestsSafely.ps1
```

Frontend checks are run from `client`:

```powershell
npm run lint
npm run build
```

Use the test database guard for any future database-backed tests. Do not run
destructive integration tests until the test connection has been verified and
the tests have been reviewed to ensure all writes are scoped to
`fitzone_step1248_test`.

The member and owner integration suites run in `NODE_ENV=test`, which defaults
to the explicit process-local memory limiter. They do not require Redis and do
not verify cross-instance counters. For a live Redis check, use a separately
isolated test Redis instance and an explicit `RATE_LIMIT_STORE=redis` setting;
never point tests at production or shared developer Redis.

## Teardown

Teardown is deliberately interactive and removes only the exact, labeled test
container, volume, and network. It will refuse to proceed if another container
uses the test volume or is attached to the dedicated network. The Mongo image's
anonymous `/data/configdb` volume is removed with that exact container only
after the script verifies its mount point and confirms no other container uses
it.

```powershell
.\scripts\teardownMongoIntegrationTest.ps1
```

At the prompt, type the full confirmation string shown by the script. Do not
replace its resource names with wildcards or broad cleanup commands. The
teardown script is not part of test execution and must not be run without
explicit confirmation.

## Troubleshooting

- **Docker Engine unavailable:** Start Docker Desktop and wait for Engine to
  become ready. The setup script does not change Windows or Docker settings.
- **Name conflict:** Inspect the exact named resource. The setup script will
  not adopt, rename, or modify it.
- **Port conflict:** Free port `27018` yourself or request a reviewed port
  change; do not stop an unrelated process or container.
- **Health check timeout:** Inspect only `fitzone-mongodb-test` with
  `docker logs fitzone-mongodb-test` and `docker inspect
  fitzone-mongodb-test`. Do not remove unrelated resources.
- **Partial setup:** The script intentionally does not auto-delete resources
  after a failure. Inspect the exact labeled FITZONE test resources and use
  the confirmed teardown script if cleanup is needed.
