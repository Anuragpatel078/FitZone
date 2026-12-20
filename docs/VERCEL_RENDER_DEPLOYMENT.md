# Deploy FITZONE on Vercel and Render

Use the provider-assigned `vercel.app` and `onrender.com` addresses. The website needs no custom domain. A verified **email sender** is a separate requirement for sending to other people.

Start with an isolated staging project, database, cache, Cloudinary product environment and Razorpay Test Mode. The [environment reference](ENVIRONMENT_VARIABLES.md) includes copyable templates. Work through the [release checklist](DEPLOYMENT_CHECKLIST.md) in order. A working local build does not certify any hosted provider.

## What is ready in the repository

- Vite builds the React application. Same-origin browser requests go to `/api/v1`. Vercel forwards them to one fixed server, then falls back to the SPA for other page routes. The API sets `Cache-Control: no-store` before parsing or rate limiting. Both API rewrite rules also request no caching.
- Express binds `0.0.0.0` on Render's injected `PORT`. Startup connects the rate-limit store and MongoDB before listening. `SIGTERM` and `SIGINT` stop new requests, allow connections to drain, force remaining connections closed after 25 seconds if needed and disconnect both clients. Check this during a staging restart.
- The owner setup script, payment index utility, contact delivery, recipient-only notifications, CMS, transactional payment verification and image cleanup are in the server. Nothing in this guide deploys automatically.
- One public gym is supported. Do not create another to test this installation. The owner portal is login-only.

## Dashboard settings at a glance

| Service | Choose | Set |
|---|---|---|
| Render Web Service | Git repo, Node runtime, root `server` | Build `npm ci`, start `npm start`, health path `/api/v1/health/ready`, supported Node 24 patch, injected port |
| Vercel | Same repo, Vite preset, root `client` | Install `npm ci`, build `npm run build`, output `dist`, Node 24.x, `VITE_API_BASE_URL=/api/v1` |
| Atlas | A transaction-capable cluster and dedicated named database | Database user scoped to this database, restricted IP access, TLS, backups |
| Render Key Value | Same workspace and region as API | Enable internal authentication, choose `noeviction`, prefer the private endpoint |
| Cloudinary | Isolated product environment | Server API key and secret with upload and deletion access, cloud name |
| Resend | Sending API key and authorized From address | Gym mailbox for contact, optional monitored reply address |
| Razorpay | Test Mode | Test key pair, separate webhook signing secret, captured and failed payment events |

## Ordered installation

### 1. Prepare the Git repository

Review `git status --short` and `git diff --check`. Verify that `git ls-files client/package.json client/package-lock.json server/package.json server/package-lock.json client/vercel.json` lists all five files. Include reviewed new JS, tests and docs when you prepare the deployment revision. Keep real environment files, uploads, node_modules and build output out of Git. Make that reviewed revision available to both hosts. Their builds read Git, not an uncommitted workstation. Use the same revision on both hosts. Check the lockfiles with `npm ci` in clean checkouts of each directory.

### 2. Create Atlas and a database user

Create a staging cluster in Atlas near the Render region. Select a replica set or supported sharded deployment with transactions. Pick a dedicated database name such as `fitzone_stage`. Collections are created at initialization. Create a **database user**, separate from Atlas dashboard access, with read/write and required collection/index permissions scoped to that database. Scope any extra migration privileges to the maintenance window. In Connect → Drivers choose Node.js and copy the SRV URI privately. Insert the actual database name before the query, percent-encode username and password components, and retain TLS. Check backups and restore access. See [Atlas connections](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/).

### 3. Configure database networking

Set up the Atlas project IP access list. Allow a temporary trusted administrative IP only if needed. Finish the API allowlist at step 10 when Render shows outbound ranges. Avoid unrestricted access. If using an independent Cron Job, allow its outbound ranges too. Shared Render ranges make the database credential and its narrow scope particularly important.

### 4. Create Render Key Value

In the Render Dashboard choose New → Key Value. Pick the same workspace and region as the API. In Connections enable **Internal Authentication** before attaching clients. Select `noeviction` so limit counters are not silently evicted. Review availability, persistence and memory alerts. A cache reset resets IP counters. Account locks persist in MongoDB. See [Render Key Value](https://render.com/docs/key-value).

### 5. Obtain Redis settings

In Connect select Internal. Split the supplied authenticated URL privately. Keep its actual scheme, host, port and database in `REDIS_URL`. Append `/0` when the URL lacks a path. Put the decoded ACL user, often `default`, in `REDIS_USERNAME` and the decoded password in `REDIS_PASSWORD`. Do not paste userinfo into the URL. Require a provider-issued password of at least 32 characters. If the provider value fails validation, use a compatible authenticated endpoint. Never pad a password or lower validation.

An internal `redis://` connection uses the private network without transport TLS. If TLS is required use a supported `rediss://` endpoint, such as Render's external connection restricted to the service egress IPs. Preserve certificate verification. Never send credentials over public plaintext Redis. Select `RATE_LIMIT_STORE=redis`. Production refuses in-memory limits. Staged checks must include a shared counter across processes, restart, connection failure and recovery.

### 6. Configure Cloudinary

Create or select an isolated product environment. Copy the cloud name, API key and matching secret from [Cloudinary API settings](https://cloudinary.com/documentation/node_integration) into Render. Choose `MEDIA_STORAGE=cloudinary`. The API processes JPEG, PNG and WebP images and stores WebP under `fitzone/<NODE_ENV>/images`. Use distinct staging credentials because hosted staging also uses production mode. Test upload, replacement, retained references and final removal. Follow [legacy migration and cleanup](#legacy-migration-and-cleanup) before retiring any existing storage.

### 7. Configure Resend

Create a sending key and verify an existing domain or subdomain you control in [Resend Domains](https://resend.com/docs/dashboard/domains/introduction). Add the requested DNS records, verify them and select a sender on that domain. An assigned Vercel site address supplies no such DNS control. Set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` and `CONTACT_RECIPIENT_EMAIL`. A valid `EMAIL_REPLY_TO` is optional. Contact mail goes to the configured inbox with the visitor as reply address.

For a private smoke test, [Resend's testing domain](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain) permits only the Resend account's own mailbox. Use `onboarding@resend.dev` as the test sender, that mailbox as the contact recipient and only that mailbox for the registration and reset test. Use an authorized sender and controlled recipients for broader staging. Provider acceptance does not prove inbox delivery. Check inbox, bounce logs, link origin and token expiry.

With `EMAIL_PROVIDER=none` no mail is sent. A member can register but remains unverified and cannot use protected member features or purchase. Registration reports an unavailable delivery. Resend and forgot-password responses remain generic to avoid account enumeration. Contact delivery reports failure. Do not set verification flags manually to simulate delivery.

### 8. Prepare Razorpay Test Mode

Use Razorpay Dashboard → Test Mode → API Keys. Generate the test pair, save the secret securely and confirm the ID starts with `rzp_test_`. Generate a different random webhook signing secret. Keep all three in the server secret store. Do not configure live keys. Review [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [webhook setup](https://razorpay.com/docs/webhooks/setup-edit-payments/). Keep the three settings unset together on first boot if index preparation is pending.

### 9. Create the Render Web Service

Choose New → Web Service, connect the reviewed repo and select the intended branch. Use the settings table above. Choose the same region as Key Value, use a plan with the required availability and private terminal access or arrange the trusted terminal in step 17. Set a supported exact Node 24 patch via Render `NODE_VERSION`, for example `24.24.0`. Confirm what the build actually uses. Leave `PORT` to Render. Keep auto-deploy disabled during coordinated setup. A provider-triggered initial build can fail validation before the remaining settings exist. Do not direct users to that build. See [Render Web Services](https://render.com/docs/web-services), [Node versions](https://render.com/docs/node-version) and [deploy controls](https://render.com/docs/deploys).

### 10. Copy the assigned Render hostname

Copy just the host from the service URL, with no scheme, path or trailing slash. In Render → service → Connect → Outbound copy every listed CIDR into the Atlas IP access list. Confirm network and database access before continuing. See [Render outbound IPs](https://render.com/docs/outbound-ip-addresses).

### 11. Reserve the Vercel project URL

Create or reserve the project in the Vercel team using a project without automatic Git deployment until step 16. An empty project can be created with `vercel project create <name>` from the [Vercel CLI](https://vercel.com/docs/cli/project). Use the actual stable production domain shown in Settings → Domains. If it needs to be assigned, use the available provider-assigned `vercel.app` domain for this project. Do not assume the hostname from the Git name or use a transient preview URL. Avoid exposing the placeholder build. Connect the Git repo only when the reviewed configuration is ready. See [Vercel projects](https://vercel.com/docs/projects/managing-projects).

### 12. Configure the frontend origin on Render

Set `CLIENT_URL=https://<actual-vercel-host>` with no trailing slash. It is the canonical CORS and email link origin. Leave `CLIENT_ALLOWED_ORIGINS` empty unless another exact trusted HTTPS origin is necessary. Avoid wildcard preview origins. A static rewrite points previews to the same backend. Use a separate staging project and isolated API, database and credentials for preview testing. CORS cannot isolate a backend from all non-browser clients.

### 13. Complete the Render environment

Use the [Render template and variable table](ENVIRONMENT_VARIABLES.md#render-web-service-template). Enter secrets in the service environment. Generate an independent JWT secret privately. Use distinct session and CSRF cookie names. Set `NODE_ENV=production` on hosted staging too. Omit `TRUST_PROXY_HOPS` during the controlled measurement described below. Its software default is not evidence of the correct network topology. Keep public traffic disabled until the path is verified. Do not put secrets in build commands, CLI arguments or Git. If deferring payment configuration, leave all three fields absent until step 18.

### 14. Replace exactly three destinations

Edit [client/vercel.json](../client/vercel.json). Replace only `your-render-service.onrender.com` in the following `destination` strings with the same actual hostname. Leave `https://` and the entire path untouched.

| Entry | Source | Destination pattern |
|---|---|---|
| `rewrites[0]` | `/api/v1` | `https://<render-host>/api/v1` |
| `rewrites[1]` | `/api/v1/:path*` | `https://<render-host>/api/v1/:path*` |
| `rewrites[2]` | `/uploads/:path*` | `https://<render-host>/uploads/:path*` |

Keep the SPA fallback last. Check `git grep -n your-render-service.onrender.com -- client/vercel.json` returns no matches after replacement. Make the updated configuration part of the reviewed Git deployment revision. There is no frontend Render URL variable. The same host goes in the Razorpay dashboard at step 19. See [Vercel rewrites](https://vercel.com/docs/routing/rewrites).

### 15. Configure the Vercel build

In the Vercel project select the table's root, Vite preset, commands, output and Node major. Set only `VITE_API_BASE_URL=/api/v1` for the target environment. Verify installation includes build-time dev dependencies. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) and [supported Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

### 16. Deploy API first, then frontend

Deploy the Web Service from the selected revision. On the assigned Render URL check `GET /api/v1/health` for liveness and `GET /api/v1/health/ready` for readiness. Expect HTTP 200. The latter returns 503 when MongoDB or the configured Redis connection is unavailable. Aliases `/api/health` and `/api/health/ready` work directly on Render. Use the versioned readiness path for the [Render health check](https://render.com/docs/health-checks). It does not check indexes, transaction support, provider keys, or delivery.

Connect and deploy the reviewed Vercel revision. Confirm the actual stable origin still matches `CLIENT_URL`. Request `/api/v1/health/ready` through Vercel and expect JSON, never React HTML. Verify both [ingress paths](#proxy-cookies-and-rate-limits). Stay in private staging until the remaining steps pass.

### 17. Provision the first owner and gym

Do this once, before opening registration. Use a private interactive [Render service shell](https://render.com/docs/ssh) if available. Otherwise use a trusted interactive terminal on the reviewed server revision with `npm ci` complete, an approved Atlas source IP and `MONGODB_URI` injected into the process by your secret manager. In either case work in `server`. The command reads no dotenv file. Confirm the account, environment, cluster and explicit application database name privately. Do not record the terminal or use a job log to collect a password.

1. Confirm authority to create this owner and verify control of the proposed email address. Prepare the legal gym name and complete billing address.
2. Run `npm run setup:initial`. Enter owner name, owner email, gym name, street address, city, state, postal code and country. This read-only preview checks inputs, database topology and existing installation, owner, email and gym records. It creates no indexes or collections. Stop if it reports an existing record. Use the existing administrator or account recovery instead.
3. On that same target, run `npm run setup:initial -- --apply`. Enter the fields again and type the exact database name. Enter the private owner password twice at the hidden prompts. Use a password manager. The validator requires uppercase, lowercase, number and special character, at least eight characters and at most 72 UTF-8 bytes. Never put it in an argument, configuration file or seed.
4. Apply verifies a unique user email index, hashes the password using the app helper, then inserts the installation marker, active owner and gym together in one transaction. The marker has a fixed primary key. A competing initializer cannot create another pair. A failed transaction can leave the email index in place. If output is interrupted, run preview and check the records before any further action. Never delete the marker to repeat setup.
5. Open `/login` on the Vercel origin. Select **Owner**, sign in and check `/owner/dashboard` and Settings. Confirm the sole gym belongs to this account. The command does not grant an email-verification flag or add public owner signup. It creates no sample users, plans, payments or published copy.
6. Save contact and billing details in Settings. Create an available plan in Membership Plans using duration in days and a positive INR price with at most two decimals. In Website Content publish the plan. Save About and Facilities drafts, preview privately and explicitly publish the intended sections. Active trainers need a separate publication toggle. The settings facilities list and published CMS cards are separate. Verify `/plans`, `/about`, `/facilities`, `/trainers` and `/contact` anonymously.

### 18. Prepare payment indexes

Keep checkout and incoming hooks disabled during migration. Confirm the database target, back up data and index definitions, verify restore access, check privileges and pause writers. Run `npm run ensure:payment-indexes` in the configured server environment. It checks transaction topology and duplicates before creating indexes. The only legacy replacement permitted is the plain nonunique `payments.membership_1`. It attempts restoration if rebuilding fails. This is a write operation. A custom or conflicting constraint requires review. On error stop, inspect for duplicates or conflicting definitions and reconcile with provider records. Do not delete payments or invoices to clear an error. Retry the command and inspect all eight indexes in Atlas.

| Collection | Required unique keys | Scope |
|---|---|---|
| payments | `razorpayOrderId` and `razorpayPaymentId` separately | Both sparse |
| payments | `user + idempotencyKey` | String keys only |
| payments | `membership` | Pending payments only |
| memberships | `user + gym + membershipPlan` | Pending memberships only |
| razorpaywebhookevents | `eventId` | All events |
| invoices | `payment` and `invoiceNumber` separately | All invoices |

Check the normal model indexes too, including unique user emails, sparse notification source keys and contact idempotency hashes. Readiness alone does not certify them. After a successful check set the three **test** payment fields on Render and restart if they were deferred.

### 19. Configure payment webhooks and reconciliation

In Razorpay Test Mode add the HTTPS webhook at `https://<actual-render-host>/api/v1/webhooks/razorpay`. Use the assigned Render hostname, not the Vercel proxy. Select `payment.captured` and `payment.failed` and enter exactly the separate `RAZORPAY_WEBHOOK_SECRET`. Confirm delivery status in the provider dashboard. No JWT or CSRF cookie belongs on this server-to-server request. The handler authenticates the raw request body and deduplicates by event ID.

A verified member starts `POST /api/v1/checkout/orders` with the plan ID and an idempotency key. The server computes paise. Cancel and retry reuse the order. The callback posts to `/api/v1/checkout/verify`. The server validates the signature against the stored order and secret, fetches provider state and checks IDs, currency, amount and capture. A signed webhook can finish the same transaction. Verified capture starts the full purchased duration and commits the payment, membership and invoice together. Replays must return one invoice. A failed attempt cannot downgrade a completed payment.

**Before taking money** verify member name and email, plan name, gym name and street, city, state, postal code and country. The invoice freezes those details. Missing billing data rolls back initial activation. Restore correct source data and retry the existing signed verification or provider delivery. Never issue another charge to repair an invoice. Review [payment operations](../server/PAYMENTS.md) for transaction recovery.

**Captured conflict procedure**

1. Tell the member not to pay again. Restrict further processing of the disputed order. Retain order, payment and event IDs, amount, currency, timestamp and the member, gym and plan identifiers in a private case record. Never record signatures, credentials or cookies.
2. Compare the Razorpay test dashboard with the matching Payment, Membership, Invoice and webhook event records. For an overlapping verified capture the Payment retains its provider ID, remains pending and has `reconciliationRequired=true`. The conflicting membership stays pending without a new invoice. Repeated verification returns a conflict. An unacknowledged delivery may be retried.
3. Distinguish a committed payment awaiting idempotent invoice recovery from a captured payment on hold. Check for any other active term for that same member, gym and plan. Do not clear flags, change dates manually, grant an extension, issue a refund or delete records as a retry mechanism.
4. Escalate the documented case to the authorized operator for a business decision. There is no automatic conflict resolver or renewal policy. Reconcile the authorized outcome against the provider ledger and access records, retain the audit trail and verify no duplicate invoice or access was created.

### 20. Verify the hosted release

Run every staging check in [the checklist](DEPLOYMENT_CHECKLIST.md). Record release IDs, timestamps and sanitized results. Check desktop, 390 px and 360 px widths. Confirm a real test-mode SDK opens under the deployed policy. It permits the checkout script from `checkout.razorpay.com`, API and checkout frames, exact payment connection hosts, Cloudinary delivery from `res.cloudinary.com` and the existing Google image/font hosts. Review any extra origin against provider evidence before narrowly allowing it. Never loosen CSP to all HTTPS. No browser smoke test with a mocked SDK proves the real integration.

### 21. Roll back and recover

Record the previous frontend and API revisions, variable versions, index definitions and backup identifiers before rollout. If an error occurs, stop new checkouts and public onboarding, preserve logs and provider event IDs, and roll back to a compatible pair of Vercel and Render revisions. Keep a compatible verified webhook receiver available for in-flight payments. Restore the matching rewrite targets, CORS origin and configuration privately. A Git rollback does not restore external data, secret versions or indexes.

For database or media corruption stop affected writers and cleanup, restore to a separate recovery target first and reconcile provider captures that occurred after the backup. Obtain operator approval before changing the live target. Never restore over newer payments without reconciliation. Verify cookies, both health paths, rate limits, a payment replay and invoice uniqueness before reopening. If an account secret is compromised rotate it through the provider and revalidate affected sessions or integrations.

## Proxy, cookies and rate limits

Browser path is Vercel → fixed external HTTPS rewrite → Render ingress → Express. Server-to-server webhook traffic and direct health checks reach Render without Vercel. The public Render origin can receive direct requests. CORS is a browser policy and does not authenticate a client. The frontend uses Axios credentials and the same-origin prefix. Both production cookies must be host-only on the Vercel origin, `HttpOnly`, `Secure`, `SameSite=Strict` and root path. Logout invalidates the token version and clears the matching session cookie. The CSRF endpoint issues a cookie and returns the corresponding token for `X-CSRF-Token`. A missing or stale token must fail a protected write. Never log either value.

**Do not guess proxy hops.** Production Express permits one or two numeric hops and defaults to one. Development and tests disable trust. In restricted staging, inspect the edge forwarding configuration and temporary access-controlled diagnostics for the socket peer, sanitized forwarded address sequence, Express `req.ip` and observed limiter grouping. Compare two known independent client networks on both paths, including requests with untrusted forwarding headers. Verify the trusted edges replace or remove incoming, client-controlled values. Do not add a public diagnostic endpoint. Remove the diagnostics after testing.

Select `TRUST_PROXY_HOPS` only if the measured value identifies the true client for both paths without accepting a client-supplied address. A shorter direct path can make a larger numeric setting unsafe. If neither setting is correct for all reachable routes, block rollout and change ingress policy or implement verified proxy trust before retesting. Do not rely on a CORS list or a claimed Vercel header for trust. See [Express proxy guidance](https://expressjs.com/en/guide/behind-proxies.html).

Check Vercel preserves methods, paths, query parameters, multiple Set-Cookie headers, request cookies, CSRF and idempotency headers, response status and body. Test protected GET, POST, PATCH and DELETE on disposable staging objects. Check that expired sessions return 401 and other roles 403. Inspect `Cache-Control` and cache indicators on success and error responses across two accounts. Sensitive responses must never be served as shared cache hits. See [Vercel external-origin cache behavior](https://vercel.com/changelog/vercels-cdn-now-respects-cache-control-headers-from-external-origins-by-default).

## Legacy migration and cleanup

Render service files are ephemeral. The third Vercel rewrite preserves `/uploads/...` paths only when the target actually has those bytes. It cannot recover files from an old Docker volume.

1. Inventory old paths in user profiles, trainer images, logos, covers and CMS drafts and published sections. Back up the database, media registry and legacy volume. Match paths to trusted files and record old-to-new mappings. Do not fetch arbitrary URLs from the database.
2. Use the authorized authenticated upload and assignment flow for the correct owner or member. Update the intended fields, preserve other references and republish CMS changes only when approved. Verify the asset, permissions, dimensions and public pages. Keep backups and the old volume through rollback.
3. Preview cleanup in `server` with `npm run cleanup:media -- --dry-run`. Defaults are 30 days and 50 eligible images. The command scans pages beyond referenced assets. It excludes pending assignments and current leases and checks user, trainer, gym and CMS references. Dry run reports counts without deleting objects. Inspect the registry separately if a count is unexpected.
4. Optional after backup and explicit operational approval, test a small disposable staging batch with `npm run cleanup:media -- --batch 5`. A live run deletes eligible Cloudinary assets and retains registry tombstones. Check provider errors, expiring deletion leases and retry outcomes. Do not schedule it until the preview, retention policy and restoration procedure are understood.
5. For an optional [Render Cron Job](https://render.com/docs/cronjobs), use the same repo, region, root `server`, Node runtime, `npm ci` build and server environment. Start with command `npm run cleanup:media -- --dry-run` and a weekly UTC schedule such as `0 3 * * 0`. Confirm Atlas access, env validation including a job-local port and counts. Switch to `npm run cleanup:media` only when approved. Alert on nonzero exits or failed counts. A normal web service runs no periodic cleanup.

## Decisions outside deployment configuration

- No public owner enrollment, second public gym, automatic renewal, automatic refund or override of an overlapping active membership. An ended term permits a separate new checkout.
- Invoices are browser-printable snapshots with nonsequential unique numbers, zero configured discount and tax, and no server-generated PDF. Confirm business, tax, numbering, legal terms, privacy and retention requirements before accepting live money.
- Generic `/api/v1/users` and manual `PATCH /api/v1/memberships/:membershipId` remain unsupported (501). Existing owner/member screens use the scoped routes. Membership activation is performed by payment verification.
- Notifications are in-app, per recipient, with read and mark-all controls. No external push service is required. Contact delivery uses Resend. A successful submission is not a ticketing workflow.

## Self-hosted Docker configuration

The repository's `compose.yaml`, backend/frontend Dockerfiles, and
`client/nginx/` configuration are retained for local development or an
independently operated self-hosted deployment. Vercel and Render do not consume
these files when deployed as the native static site and Node Web Service
described above. Their separate instructions remain in
[DEPLOYMENT.md](../DEPLOYMENT.md).
