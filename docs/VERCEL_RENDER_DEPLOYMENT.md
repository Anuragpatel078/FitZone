# FITZONE Vercel and Render deployment

This is the production deployment path for Vite on Vercel and Express on
Render using their default provider domains. No deployment is performed by
these instructions. Replace only the explicitly marked Render service
placeholder after Render assigns the real service URL.

## Architecture without a custom domain

- Vercel hosts the static React/Vite frontend on its assigned `*.vercel.app`
  domain.
- Render runs the Express API on its assigned `*.onrender.com` domain.
- The browser calls only the Vercel origin at `/api/v1`. Vercel's external
  rewrite proxies that fixed path to Render, so the browser sees same-origin
  requests and the existing `Secure`, `HttpOnly`, `SameSite=Strict` cookies
  remain host-only on the Vercel domain.
- Vercel also proxies `/uploads/...` to Render to preserve legacy local media
  references while files still exist on the Render instance.
- MongoDB Atlas stores application data; Render Key Value stores distributed
  rate-limit counters. Cloudinary stores new public image uploads, Resend
  delivers account email, and Razorpay handles checkout.

The Render destination in [client/vercel.json](../client/vercel.json) is a
deliberate placeholder: `your-render-service.onrender.com`. Vercel's
`vercel.json` rewrite destination is static; it does not interpolate Vercel
environment variables. After creating the Render Web Service, replace that
hostname in all three proxy destinations with the exact service hostname
shown by Render, preserving `https://` and the existing paths. Do not put an
arbitrary request value in the destination or use a wildcard host. The
placeholder must be replaced before deploying Vercel or the proxy will fail.

An external rewrite acts as a reverse proxy and retains the browser-visible
Vercel URL. The method, body, query string, request headers and upstream
response headers (including `Set-Cookie`) are expected to pass through.
Vercel documents external rewrites as reverse proxies; verify cookie receipt,
CSRF, request bodies and query handling in a Vercel Preview deployment before
production. The Render hostname remains publicly reachable directly; the
proxy is not an authentication boundary and CORS is not a replacement for
authentication.

## Vercel frontend

Create a Vercel project from this repository with **Root Directory** `client`,
Vite preset, install command `npm ci`, build command `npm run build`, and
output directory `dist`. The project-level
[client/vercel.json](../client/vercel.json) routes `/api/v1` and
`/api/v1/*` to Render before the SPA fallback, routes legacy `/uploads/*` to
Render, and sends other paths to `index.html` for React Router navigation.
API responses are marked `no-store` and external rewrite caching is disabled
to prevent caching personalized responses.

Set this non-secret, public build variable in Production and Preview:

| Variable | Value | Secret? |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | No; it is embedded in browser code |

Do not set a Render URL or credentials in a `VITE_*` variable. The client
rejects external API URLs in production so requests cannot bypass the
same-origin proxy. Production defaults to `/api/v1`, not localhost; local
development retains `http://localhost:5000/api/v1`.
The CSP keeps API connections same-origin (plus Razorpay's documented
integration origins) and allows images only from the app, data/blob URLs,
Googleusercontent for existing Stitch imagery, and Cloudinary for uploaded
media. If a deliberately configured image uses another HTTPS host, review and
allowlist that exact host before using it; do not broaden `img-src` to all
HTTPS origins.

Preview deployments use the same fixed rewrite target. For a Preview to use
the production API, add its exact HTTPS Vercel origin to Render's optional
`CLIENT_ALLOWED_ORIGINS` list. To isolate Preview, use a separate Vercel
project/configuration whose rewrite points to a staging Render service and
database: this project's static `vercel.json` cannot select different
destinations by Vercel environment. Do not use a `*.vercel.app` CORS wildcard.
Without an explicit exact-origin entry, Preview API calls are rejected by
CORS.

Vercel documentation:

- [Vite framework](https://vercel.com/docs/frameworks/frontend/vite)
- [Build configuration](https://vercel.com/docs/builds/configure-a-build)
- [External rewrites](https://vercel.com/docs/routing/rewrites)
- [Environment variables](https://vercel.com/docs/environment-variables)

## Render API service

Create a Render **Web Service** from the repository using the Node runtime.
Set **Root Directory** to `server`, **Build Command** to `npm ci`, and
**Start Command** to `npm start`. Set Render's `NODE_VERSION` runtime setting
to a supported Node 24 release. Set the HTTP health-check path to
`/api/v1/health/ready`.

After service creation, copy its exact `https://<service>.onrender.com`
hostname into the Vercel rewrite destinations as described above. Set
`CLIENT_URL` on Render to the exact production Vercel origin, for example
`https://<project>.vercel.app`, without a trailing slash or path. The app
uses Render's injected `PORT` and binds to `0.0.0.0`; do not set a fixed port.
`CLIENT_URL` also supplies the canonical link host for account emails.

### Application environment variable reference

Configure these only in the Render Web Service's Environment page or a
protected environment group. Values below are formats/placeholders, not
credentials. Never paste secrets into Vercel or commit them.

| Variable | Required / platform | Secret? | Safe format / where obtained | Needed for |
| --- | --- | --- | --- | --- |
| `PORT` | Required at runtime; Render injects it | No | Use Render-provided integer; do not override | Startup |
| `NODE_ENV` | Required; Render | No | `production` | Startup/security flags |
| `CLIENT_URL` | Required; Render | No | Exact `https://<project>.vercel.app` origin from Vercel | Startup, CORS, email links |
| `CLIENT_ALLOWED_ORIGINS` | Optional; Render | No | Comma-separated exact HTTPS origins; Vercel Preview URLs | Preview CORS only |
| `MONGODB_URI` | Required; Render | **Yes** | Atlas-generated connection URI and least-privilege DB user | Startup/data |
| `JWT_ACCESS_SECRET` | Required; Render | **Yes** | Random secret, at least 32 characters | Startup/authentication |
| `JWT_ACCESS_EXPIRES_IN` | Required; Render | No | Duration such as `15m` | Startup/authentication |
| `COOKIE_NAME` | Required; Render | No | Cookie identifier such as `fitzone_access_token` | Startup/authentication |
| `CSRF_COOKIE_NAME` | Optional; Render | No | Cookie identifier; defaults to `fitzone_csrf_token` | CSRF |
| `JWT_ISSUER` | Required; Render | No | Stable non-empty identifier | Startup/token validation |
| `JWT_AUDIENCE` | Required; Render | No | Stable non-empty identifier | Startup/token validation |
| `RATE_LIMIT_STORE` | Required in production; Render | No | `redis` | Startup/rate limiting |
| `REDIS_URL` | Required in production; Render | No credentials; treat host as private | Credential-free `redis://` or `rediss://` URL from Render Key Value | Startup/rate limiting |
| `REDIS_USERNAME` | Optional by client; required when Key Value auth requires it; Render | No | `default` for authenticated internal Key Value | Redis auth |
| `REDIS_PASSWORD` | Required in production; Render | **Yes** | Render Key Value Internal Authentication password, 32+ characters | Startup/rate limiting |
| `REDIS_CONNECT_TIMEOUT_MS` | Optional; Render | No | Positive integer; default `5000` | Redis connection |
| `TRUST_PROXY_HOPS` | Optional; Render | No | `1` default; do not change without staging header verification | Client-IP rate-limit keys |
| `MEDIA_STORAGE` | Required in production; Render | No | `cloudinary` | Startup/media |
| `CLOUDINARY_CLOUD_NAME` | Required for production media; Render | No | Cloudinary dashboard cloud name | Startup/media |
| `CLOUDINARY_API_KEY` | Required for production media; Render | No; keep server-side | Cloudinary dashboard API key | Startup/media |
| `CLOUDINARY_API_SECRET` | Required for production media; Render | **Yes** | Cloudinary dashboard API secret | Startup/media |
| `MEDIA_CLEANUP_MIN_AGE_MS` | Optional; Render/Cron | No | `2592000000` by default (30 days); minimum `3600000` | Abandoned media cleanup |
| `MEDIA_CLEANUP_BATCH_LIMIT` | Optional; Render/Cron | No | `50` by default; maximum `500` | Abandoned media cleanup |
| `EMAIL_PROVIDER` | Optional at startup; Render | No | `resend` to enable email; default `none` | Verification/reset email |
| `RESEND_API_KEY` | Required when `EMAIL_PROVIDER=resend`; Render | **Yes** | Resend API key from its dashboard | Email delivery |
| `EMAIL_FROM` | Required when email is enabled; Render | No | Verified sender, e.g. `FITZONE <no-reply@your-domain>` | Email delivery |
| `EMAIL_REPLY_TO` | Optional; Render | No | Valid reply-to address | Email delivery |
| `CONTACT_RECIPIENT_EMAIL` | Required when `EMAIL_PROVIDER=resend`; Render | No | Verified mailbox or team address that receives public contact forms | Contact form delivery |
| `CONTACT_RATE_LIMIT_MAX` | Optional; Render | No | Positive integer; default `5` | Contact-form abuse protection |
| `CONTACT_RATE_LIMIT_WINDOW_MS` | Optional; Render | No | Positive milliseconds; default `900000` | Contact-form abuse protection |
| `RAZORPAY_KEY_ID` | Required with secret for checkout; Render | No; keep server-side | Razorpay test/live key ID | Checkout |
| `RAZORPAY_KEY_SECRET` | Required with key ID for checkout; Render | **Yes** | Razorpay dashboard secret | Checkout/provider verification |
| `RAZORPAY_WEBHOOK_SECRET` | Required for webhook verification; Render | **Yes** | Secret configured for the Razorpay webhook | Payment reconciliation |
| `LOGIN_RATE_LIMIT_MAX` | Optional; Render | No | Positive integer; default `5` | Login rate limit |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | Optional; Render | No | Positive milliseconds; default `900000` | Login rate limit |
| `REGISTRATION_RATE_LIMIT_MAX` | Optional; Render | No | Positive integer; default `5` | Registration rate limit |
| `REGISTRATION_RATE_LIMIT_WINDOW_MS` | Optional; Render | No | Positive milliseconds; default `900000` | Registration rate limit |
| `PASSWORD_RESET_RATE_LIMIT_MAX` | Optional; Render | No | Positive integer; default `3` | Password-reset rate limit |
| `PASSWORD_RESET_RATE_LIMIT_WINDOW_MS` | Optional; Render | No | Positive milliseconds; default `900000` | Password-reset rate limit |
| `ACCOUNT_LOCKOUT_THRESHOLD` | Optional; Render | No | Positive integer; default `10` | Account lockout |
| `ACCOUNT_LOCKOUT_DURATION_MS` | Optional; Render | No | Positive milliseconds; default `900000` | Account lockout |

`NODE_VERSION` is a Render runtime setting rather than an application
variable. The application environment validator reads the variables in this
table; browser-only Vite configuration is listed separately above.

## Render Key Value / Redis

Create a Render Key Value instance in the same Render region and workspace as
the API. Render Key Value is Redis-protocol compatible (new instances use
Valkey); the existing client uses Redis `EVAL`, `INCR`, `PEXPIRE`, and `DEL`
commands. Prefer the internal URL to avoid external network exposure.

Render Key Value does not require authentication for internal URLs by default.
Enable **Internal Authentication** before using it for production rate limits.
The authenticated internal URL includes credentials, but this application
rejects credentials embedded in `REDIS_URL`: set the credential-free URL in
`REDIS_URL`, and set the extracted username/password separately in
`REDIS_USERNAME` and `REDIS_PASSWORD`. Keep the password in Render's secret
environment-variable store. Check that the generated password satisfies the
backend's 32-character production minimum.

Render's internal connection URL uses `redis://` and does not provide TLS;
authentication and the same-region private network protect that connection.
Do not expose it to external clients.

Use `rediss://` when connecting through Render's external TLS endpoint or
another managed Redis endpoint requiring TLS. The application does not disable
TLS certificate verification. External Render Key Value connections require
external access to be enabled and IP-allowlisted; prefer the internal
connection instead.

Choose the `noeviction` memory policy so Redis reports write failures instead
of evicting live rate-limit counters. The API fails closed with a generic 503
when Redis operations fail. Rate-limit counters have expirations and are not
business records, but a Key Value restart without persistence resets active
windows. If that reset is unacceptable, choose a persistence mode supported by
the selected plan and account for its recovery and restart behavior.

Render Key Value documents:

- [Connection URLs, authentication, and TLS](https://render.com/docs/key-value)
- [Private networking and same-region services](https://render.com/docs/private-network)
- [Memory policies and persistence](https://render.com/docs/key-value#configure-your-key-value-instance)

## Resend sender and contact setup

In Resend, create or select the API key that the backend will use and verify
the sender domain before setting `EMAIL_PROVIDER=resend`. For a sender such as
`no-reply@example.com`, the `example.com` domain must have the DNS records
shown by Resend's domain setup page; the exact records depend on that
provider account and cannot be inferred here. `EMAIL_FROM` must use the exact
verified sender or a display-name form accepted by the backend, for example
`FITZONE <no-reply@example.com>`.

Set `CONTACT_RECIPIENT_EMAIL` to the server-side mailbox or team mailbox that
should receive public contact submissions. This value is not derived from
browser input and is not a Vite `VITE_*` variable. `EMAIL_REPLY_TO` is optional;
the contact endpoint sets it to the submitter's validated email address so the
receiving team can reply directly. If `EMAIL_PROVIDER=resend`, both the
sender and contact recipient must be configured or Render startup validation
rejects the configuration.

Use Resend test mode or a non-production mailbox first. Verify sender domain
DNS, API-key permissions, receiving inbox access, timeout behavior, and
provider rejection handling in staging before production launch.

## Cookies, CSRF, and CORS

The browser contacts the Vercel origin for API calls, so browser-to-API
requests are same-origin even though Vercel proxies them to Render. Axios
continues to use `withCredentials: true`. Render's `CLIENT_URL` must be the
exact production Vercel origin only: scheme and host, without a path, trailing
slash, credentials, query, or fragment. Email links also use this canonical
origin.

Production access and CSRF cookies are `Secure`, `HttpOnly`, and
`SameSite=Strict`; the API does not set a `Domain` attribute. The browser
therefore stores the host-only cookie for the Vercel hostname that it contacted.
The Vercel-to-Render proxy must preserve the upstream `Set-Cookie` response
headers; verify this in Preview before enabling production login.

The frontend obtains a CSRF token from `/api/v1/auth/csrf-token`; the token is
returned in the JSON body while its cookie remains `HttpOnly`. Mutating
authenticated requests send the same token in `X-CSRF-Token`. A same-origin
proxy preserves this cookie/header flow without weakening cookie flags.

Render permits the exact `CLIENT_URL` plus any exact origins in the optional
`CLIENT_ALLOWED_ORIGINS` comma-separated list. Leave this list empty if only
production should access the API. If Preview is needed, add only a stable,
exact HTTPS Vercel preview origin or use an isolated staging Render service.
Never allow `*.vercel.app`, `*`, or arbitrary origins. The old direct
Vercel-to-Render browser architecture would have been cross-site for the
default `vercel.app` and `onrender.com` domains and incompatible with
`SameSite=Strict`; the proxy is why the defaults now work.

## Proxy and client-IP verification

Production defaults to one trusted hop; do not copy the old two-hop
EC2/Nginx configuration. With Vercel's external rewrite in front of Render,
the complete forwarded-header chain is provider-dependent. Keep
`TRUST_PROXY_HOPS=1` until staging verifies the actual chain; never increase it
based only on the number of named providers. Express must not trust an
arbitrary leftmost client-supplied `X-Forwarded-For` entry.

Vercel documents that external rewrites forward visitor-identification headers
such as `X-Forwarded-For`, `X-Real-IP`, and `X-Forwarded-Host`. Render then
adds its own service ingress. The final header overwrite/append behavior and
resulting `req.ip` are **not verified for this deployment**. Before production,
test the exact chain in staging using spoofed forwarded prefixes from multiple
clients, and confirm the resulting rate-limit keys do not use attacker-chosen
values. Do not expose a diagnostic endpoint or log raw forwarded headers. If
the exact chain cannot be proven safe, treat IP limits as a coarse secondary
control and do not increase proxy trust.

References:

- [Render Web Services: TLS termination and port binding](https://render.com/docs/web-services)
- [Express: running behind proxies](https://expressjs.com/en/guide/behind-proxies.html)

## Notification setup

Notifications require no new provider or environment variable. They are stored
in MongoDB and are scoped by the authenticated member or owner and, where
applicable, by owned gym. Payment, invoice, attendance, and registration
events use unique source keys so retries and duplicate webhooks do not create
duplicate records.

The notification indexes are created from the Mongoose models and should be
included in normal application startup. No Redis or external queue is
required. Notification creation is deliberately post-commit and
failure-tolerant: an unavailable notification write is logged as a generic
operational failure and does not roll back a completed payment or membership.
Notification writes remain retryable/deduplicated through their source keys,
but no background retry worker is configured; a database outage that lasts
through the post-commit attempt may require a verification/webhook retry or
manual reconciliation. This is a limitation, not silent success.

Member APIs:

- `GET /api/v1/member/notifications?page=1&limit=20`
- `PATCH /api/v1/member/notifications/:notificationId/read`
- `PATCH /api/v1/member/notifications/read-all`

Owner APIs:

- `GET /api/v1/dashboard/notifications?page=1&limit=20`
- `PATCH /api/v1/dashboard/notifications/:notificationId/read`
- `PATCH /api/v1/dashboard/notifications/read-all`

All reads use the session identity and all mutations require CSRF. Owner
records are limited to notifications for the owner or gyms the owner currently
owns.

## Abandoned media cleanup

Automatic cleanup is an operational, script-only process. It is not exposed
through an application or public API route. Run it from the Render Web Service
shell or, preferably, from a separate Render Cron Job using the same repository,
root directory `server`, build command `npm ci`, and command:

```text
npm run cleanup:media
```

For a one-time check, use `npm run cleanup:media -- --dry-run`. The dry-run
reports eligible, referenced, failed, and skipped assets without changing
MongoDB or calling Cloudinary. Add `--batch 50` and `--age-ms 2592000000` only
when an explicit temporary override is required. The default age is 30 days
and the default batch is 50 assets.

Render environment variables:

| Variable | Required | Purpose |
| --- | --- | --- |
| `MEDIA_CLEANUP_MIN_AGE_MS` | Optional | Minimum Cloudinary asset age in milliseconds; default `2592000000` (30 days), minimum `3600000` |
| `MEDIA_CLEANUP_BATCH_LIMIT` | Optional | Maximum assets examined per run; default `50`, maximum `500` |

The cleanup job uses the existing Cloudinary credentials and MongoDB URI:
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and
`MONGODB_URI`. Cloudinary credentials remain server-only secrets.

Before enabling a schedule:

1. Deploy and verify uploads and assignments.
2. Run the dry-run during a low-risk maintenance window and review its counts.
3. Confirm no referenced asset is reported eligible.
4. Run a small live batch with `npm run cleanup:media -- --batch 10`.
5. Verify old registry records become `deleted` and Cloudinary delivery no
   longer expects them.
6. Then enable a weekly Render Cron Job, beginning with one small batch.

Candidates must be older than the configured threshold, have zero pending
assignment writes, and be active or in an expired deletion lease. Candidate
reference checks include users, trainers, gyms, CMS draft/published content,
gym logos and covers. Any still-referenced record is retained. Deletion claims
lease the registry row for one minute, so concurrent cleanup workers cannot
double-delete or assign a deleting asset.

If Cloudinary deletion fails or the registry update fails, the asset remains
in a retryable `deleting` state with an expired/short lease. Re-run the same
job after confirming Cloudinary credentials and connectivity. Reconciliation
calls Cloudinary only after the registry claim and reference re-check succeed.
Deleted registry tombstones are retained and excluded from future candidate
queries.

Do not remove the cron job or use a shorter-than-24-hour threshold until the
operator has verified reference coverage and backup recovery procedures.

## Media storage

New uploads use an authenticated, CSRF-protected API endpoint. The server
accepts JPEG, PNG, and WebP files up to 5 MiB, validates and decodes the image,
resizes it to fit within 2,000 pixels, re-encodes it as WebP, and stores it in
Cloudinary. Cloudinary `secure_url` and `public_id` are kept in the backend
media registry; existing profile, gym, trainer, and CMS image fields remain
plain URL strings, so their API response contracts are unchanged. Existing
HTTPS URLs remain accepted by the API contract. Browser rendering is still
restricted by the Vercel CSP to same-origin, Googleusercontent, and
Cloudinary; other external hosts require a reviewed exact CSP entry.

Set `MEDIA_STORAGE=cloudinary` and the three Cloudinary variables on the
Render API service only. Never set them as Vercel variables or `VITE_*`
values. Local Node development defaults to `MEDIA_STORAGE=local`; new local
images are written under `server/uploads`, and the Vite dev server proxies
legacy `/uploads/...` requests to the API. Compose keeps its shared uploads
volume and Nginx static route for legacy/self-hosted files, while new Compose
uploads use Cloudinary.

Existing `/uploads/...` values are not rewritten or deleted automatically.
The Vercel `/uploads/:path*` rewrite proxies those paths to Render, preserving
compatibility only while the matching file is present there. Render Web
Services have ephemeral local storage, so before moving any remaining legacy
paths to Render:

1. Inventory all `/uploads/...` values in profile, gym, trainer, and CMS image
   fields, including both CMS draft and published content.
2. Back up the database and legacy uploads volume. Match each URL to its file
   and confirm the image before migration; do not fetch arbitrary URLs from the
   database on the server.
3. Upload each confirmed file through the authenticated FITZONE image upload
   flow, then replace the exact old URL using the existing owner/member
   settings or CMS flow. Publish CMS sections only when intended.
4. Verify public pages and member/owner profiles on the Vercel domain. Keep the
   legacy volume backup until all references are migrated and rollback is no
   longer needed.

Replacing or clearing an image only removes a registered stored image when no
User, Trainer, Gym, CMS draft, or CMS published field still references its URL.
Direct deletion similarly returns a conflict while the image remains in use.

## Known feature completion boundaries

The existing public membership, member/owner management, trainer, attendance,
CMS publication, payment verification, and media API flows are implemented in
the repository and covered by local unit/contract tests. Those tests do not
verify live Atlas, Redis, Resend, Razorpay, Cloudinary, or Vercel behavior.

The following are not complete end-to-end features and must not be presented
as working until implemented and tested:

- The public contact inquiry form validates fields locally but does not submit
  or deliver a message. The UI explicitly warns that nothing is sent.
- Payment verification and webhook reconciliation issue one invoice
  transactionally with membership activation. Members and gym owners can view
  invoices within their authorization scope and use the print view to save a
  PDF. Server-generated PDFs are not implemented. Invoice numbering is unique
  but random/non-sequential, and tax/discount calculation is not configured;
  owners must confirm jurisdictional invoice requirements, legal billing
  details, and tax treatment with an accountant before live billing.
- Member notifications can be listed, but the reviewed application has no
  operational notification producer or mark-as-read endpoint.
- An uploaded media asset can remain registered if a user abandons a form
  before saving it. The API prevents deletion while referenced, but no
  automatic abandoned-upload sweeper exists; monitor and clean up only through
  the authorized media lifecycle after verifying references.

## Ordered deployment guide

`/api/v1/health/ready` returns 200 only when MongoDB and the rate-limit store
are ready, and returns a generic 503 otherwise. Configure it as Render's HTTP
health-check path; failed readiness prevents a new instance from receiving
traffic and can cause unhealthy instances to be restarted. Do not use the
liveness endpoint `/api/v1/health` as the deployment readiness check.

1. **MongoDB Atlas:** create a database and least-privilege application user.
   Confirm backups and a tested restore path. Use the Atlas-generated SRV URI
   for a replica set because payment activation uses transactions. Defer
   network access rules until the Render service exists; do not use a broad
   `0.0.0.0/0` rule as a shortcut.
2. **Payment indexes:** before enabling payments, back up the database, check
   for duplicate/conflicting records, then run `npm run ensure:payment-indexes`
   from `server` against the intended database with an authorized operator.
   The command verifies transaction topology and provisions unique checkout,
   webhook, and invoice indexes. Do not run it against production until
   backups, duplicate review, permissions, and a maintenance window are
   confirmed. It is not run automatically by startup.
3. **Render Key Value:** create it in the same region as the Web Service,
   enable Internal Authentication, and configure `noeviction`. Set
   credential-free `REDIS_URL`, `REDIS_USERNAME`, and `REDIS_PASSWORD`
   separately on the Web Service. Persistence affects active rate-limit
   windows; it is not application data.
4. **Render Web Service:** create a Node Web Service with root `server`, build
   `npm ci`, start `npm start`, Node 24, and health check
   `/api/v1/health/ready`. Let Render supply `PORT`, then verify the current
   outbound IP options for your Render plan and allow the necessary egress
   range(s) in Atlas. If the plan cannot support the required allowlisting,
   select an appropriate network option before proceeding; do not open Atlas
   to `0.0.0.0/0`.
5. **Obtain the real Render URL:** copy the service hostname shown in Render.
6. **Create the Vercel project:** set root `client`, Vite preset, install
    `npm ci`, build `npm run build`, and output `dist`. Record its exact
    production `*.vercel.app` origin for Render's `CLIENT_URL`. Do not enable
    production traffic before the proxy destination is replaced.
7. In [client/vercel.json](../client/vercel.json), replace
   `your-render-service.onrender.com` in each of the three proxy destinations
   with that hostname. Keep `https://`, the `/api/v1` and `/uploads` paths,
   and do not add a trailing slash. This is the required placeholder
   replacement; no service URL is prefilled or guessed here.
8. **Configure Render variables:** set `NODE_ENV=production`,
   `CLIENT_URL` to the exact Vercel production origin, `MONGODB_URI`, strong
   JWT settings, `RATE_LIMIT_STORE=redis`, Redis credentials, and
   Cloudinary settings. Add exact Preview origins only if intentionally
   supported.
9. **Vercel variables:** set `VITE_API_BASE_URL=/api/v1` for Production and
   Preview. This is a public path, not a secret. The Render URL belongs only
   in `vercel.json`, never in a `VITE_*` setting.
10. **Deploy and verify:** deploy the Render service and Vercel frontend, then
    verify `/api/v1/health` through the Vercel origin. Confirm readiness in
    Render and that nested SPA routes refresh correctly.
11. **Preview verification:** use a stable Preview origin and an isolated
   staging database/service when possible. Add only its exact origin to
   `CLIENT_ALLOWED_ORIGINS`. Verify API response caching is disabled and
   direct SPA route refresh works.
12. **Authentication verification:** in a browser, check registration, email
    verification, login, logout, CSRF token acquisition and a protected
    mutation. Confirm the access and CSRF `Set-Cookie` flags are
    `Secure; HttpOnly; SameSite=Strict`, cookies belong to the Vercel host,
    and no cookie/header disappears across the rewrite.
13. **Cloudinary:** create/configure the account and set its server-side
    cloud name, API key, and API secret in Render. Test upload, replacement,
    deletion, and public delivery in staging. Back up and manually migrate any
    legacy `/uploads` references; see [Media storage](#media-storage).
14. **Resend:** verify the sender domain and its DNS records, then set the
    Resend key and sender on Render. Add `CONTACT_RECIPIENT_EMAIL` for the
    verified mailbox or team address that receives public contact forms.
    Verify the receiving address as required by the mailbox provider and test
    verification, password-reset, and contact messages using non-production
    accounts. The browser never supplies or changes the recipient.
15. **Razorpay test mode:** set the test key pair and webhook secret on Render,
    configure the webhook URL as
    `https://<render-service>.onrender.com/api/v1/webhooks/razorpay`, and test
    signature validation, duplicate delivery, reconciliation, and membership
    activation.
16. **Production gate:** do not enable live payments until Atlas backups,
    index provisioning, Redis failure behavior, client-IP forwarding, cookie
    and CSRF behavior, email, Cloudinary, webhook delivery, recovery, and
    rollback have passed staging checks.

Vercel and Render support rollback to earlier successful deployments. A code
rollback does not restore MongoDB data, rotate changed secrets back, or
automatically undo external provider configuration. Use backward-compatible
database changes, maintain tested Atlas backups/restore procedures, and track
the active Vercel deployment, Render deploy, environment changes, and webhook
configuration together. Render's rollback behavior and deploy health checks
are documented at [Rollbacks](https://render.com/docs/rollbacks) and
[Health Checks](https://render.com/docs/health-checks).

## Self-hosted Docker configuration

The repository's `compose.yaml`, backend/frontend Dockerfiles, and
`client/nginx/` configuration are retained for local development or an
independently operated self-hosted deployment. Vercel and Render do not consume
these files when deployed as the native static site and Node Web Service
described above. Their separate instructions remain in
[DEPLOYMENT.md](../DEPLOYMENT.md).
