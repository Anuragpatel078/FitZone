# FITZONE Vercel and Render deployment

This is the production deployment path for the Vite frontend and Express API.
No deployment is performed by these instructions. Replace the example domains
with the project's chosen custom domains before configuring provider
dashboards.

## Architecture and domains

- Vercel hosts the static React/Vite frontend.
- Render runs the Node.js Express API as a Web Service.
- MongoDB Atlas stores application data.
- Render Key Value (Valkey/Redis-compatible) or a compatible managed Redis
  service stores distributed rate-limit counters.
- Razorpay handles payments. Cloudinary stores new public image uploads; see
  [Media storage](#media-storage).

Use sibling HTTPS custom domains under the same registrable domain, for
example `app.example.com` on Vercel and `api.example.com` on Render. This keeps
the frontend and API cross-origin but same-site, which is required by the
current `SameSite=Strict` session cookies.

Add the frontend domain in Vercel Project Settings > Domains and follow the
DNS records shown there. Add the API domain in the Render Web Service's
Settings > Custom Domains and follow Render's DNS instructions. Render
automatically provisions and renews TLS certificates for verified custom
domains. Choose one canonical frontend origin and redirect any aliases to it.

Provider documentation:

- [Vercel Vite framework](https://vercel.com/docs/frameworks/frontend/vite)
- [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build)
- [Vercel custom domains](https://vercel.com/docs/domains/working-with-domains)
- [Render Web Services](https://render.com/docs/web-services)
- [Render custom domains](https://render.com/docs/custom-domains)

## Vercel frontend

Create a Vercel project from this repository and set its **Root Directory** to
`client`. Use the Vite framework preset, install command `npm ci`, build command
`npm run build`, and output directory `dist`. The project-level
[client/vercel.json](../client/vercel.json) provides React Router SPA fallback
rewrites and carries forward the security headers previously configured only
in Nginx.

Set this public, build-time variable in Vercel:

- `VITE_API_BASE_URL`: `https://api.example.com/api/v1`

Set the value separately for Production and Preview. Use a staging API and
staging data for Preview deployments; do not point preview frontend builds at
production by default. `VITE_*` values are shipped to browsers and must never
contain secrets. Vercel rebuilds the frontend when build-time environment
variables change.

## Render API service

Create a Render **Web Service** from the repository using the Node runtime.
Set its **Root Directory** to `server`, **Build Command** to `npm ci`, and
**Start Command** to `npm start`. Set the service's `NODE_VERSION` to a
supported Node 24 release to match the repository Docker image. Set the HTTP
health-check path to `/api/v1/health/ready`.

Render's web-service load balancer terminates inbound TLS and forwards requests
to the service over HTTP. The application uses Render's injected `PORT` and
binds on `0.0.0.0`; do not set a fixed public port in the dashboard.

Configure these variables on the Render API service. Use Render's Environment
page or an environment group; never commit actual values:

| Variable | Requirement |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Provided by Render; do not replace with a fixed value |
| `CLIENT_URL` | Exact canonical frontend origin, e.g. `https://app.example.com`, with no trailing slash or path |
| `MONGODB_URI` | MongoDB Atlas connection URI |
| `JWT_ACCESS_SECRET` | Random secret of at least 32 characters meeting backend validation |
| `JWT_ACCESS_EXPIRES_IN` | For example `15m` |
| `COOKIE_NAME` | Required cookie name, e.g. `fitzone_access_token` |
| `CSRF_COOKIE_NAME` | Optional; defaults to `fitzone_csrf_token` |
| `JWT_ISSUER` | Non-empty issuer identifier |
| `JWT_AUDIENCE` | Non-empty audience identifier |
| `RATE_LIMIT_STORE` | `redis` |
| `TRUST_PROXY_HOPS` | Optional; defaults to `1` for the Render edge proxy |
| `NODE_VERSION` | Render runtime setting; use a supported Node 24 release |
| `REDIS_URL` | Credential-free `redis://` or `rediss://` URL |
| `REDIS_USERNAME` | Optional ACL username; for authenticated Render Key Value internal connections use `default` |
| `REDIS_PASSWORD` | Required in production, at least 32 characters, supplied separately from the URL |
| `REDIS_CONNECT_TIMEOUT_MS` | Optional; defaults to `5000` |
| `MEDIA_STORAGE` | `cloudinary` in production |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name; server-side only |
| `CLOUDINARY_API_KEY` | Cloudinary API key; server-side only |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret; server-side only |

The backend validates the configured port, so allow Render to provide its
`PORT` value at runtime. The other rate-limit tuning variables are optional:
`LOGIN_RATE_LIMIT_MAX`, `LOGIN_RATE_LIMIT_WINDOW_MS`,
`REGISTRATION_RATE_LIMIT_MAX`, `REGISTRATION_RATE_LIMIT_WINDOW_MS`,
`PASSWORD_RESET_RATE_LIMIT_MAX`, `PASSWORD_RESET_RATE_LIMIT_WINDOW_MS`,
`ACCOUNT_LOCKOUT_THRESHOLD`, and `ACCOUNT_LOCKOUT_DURATION_MS`.

Payment and email configuration is optional until those features are enabled:

- Razorpay: `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` as a pair, plus
  `RAZORPAY_WEBHOOK_SECRET` for webhook verification. Configure the Razorpay
  webhook URL as `https://api.example.com/api/v1/webhooks/razorpay`.
- Resend: set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and `EMAIL_FROM`;
  `EMAIL_REPLY_TO` is optional. Verify the sender domain with Resend.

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

## Cookies, CSRF, and CORS

The API permits only the exact `CLIENT_URL` value and sends credentialed CORS
responses. The frontend Axios client uses `withCredentials: true`. `CLIENT_URL`
must be the canonical origin only: scheme, host, and optional non-default port,
without a path, trailing slash, credentials, query, or fragment.

Production access and CSRF cookies are `Secure`, `HttpOnly`, and
`SameSite=Strict`; the API does not set a cross-subdomain `Domain` attribute.
The frontend obtains a CSRF token from the API and sends it in
`X-CSRF-Token` for authenticated state-changing requests. Keep the frontend and
API on HTTPS sibling subdomains (same registrable domain). Vercel's default
`*.vercel.app` and Render's `*.onrender.com` domains are cross-site; the
current strict cookies will not work reliably between them. Do not loosen
SameSite as a deployment workaround. Use custom domains or a separately
reviewed cookie/CSRF design.

The production CORS setting accepts one frontend origin. Use a separate
staging API/environment for preview origins rather than adding a broad
wildcard.

## Proxy and client-IP verification

The production application now defaults to one trusted proxy hop, not the
former two-hop EC2/TLS-proxy-plus-Nginx chain. `TRUST_PROXY_HOPS` accepts only
`1` or `2`; leave it at `1` on Render. The retained self-hosted Compose setup
explicitly uses `2`. Express's numeric trust setting selects the nearest
forwarded address rather than blindly trusting the leftmost
`X-Forwarded-For` value supplied by a caller.

Render's public Web Services documentation confirms load-balancer TLS
termination and request forwarding, but does not specify whether the edge
overwrites or appends to caller-supplied `X-Forwarded-For`. Therefore the
exact client-IP behavior is **not verified for this deployment**. Before
production use, stage the service and test requests with a spoofed
`X-Forwarded-For` prefix from at least two real client IPs. Confirm that
`req.ip` and rate-limit buckets use the real source IP added by Render, not
the caller's prefix. If Render does not guarantee that behavior, do not rely on
proxy-derived IP rate limits until the trust boundary is resolved with Render
support or a platform-supported trusted-proxy mechanism. Do not expose a
diagnostic endpoint or log raw forwarded headers to perform this check.

References:

- [Render Web Services: TLS termination and port binding](https://render.com/docs/web-services)
- [Express: running behind proxies](https://expressjs.com/en/guide/behind-proxies.html)

## Media storage

New uploads use an authenticated, CSRF-protected API endpoint. The server
accepts JPEG, PNG, and WebP files up to 5 MiB, validates and decodes the image,
resizes it to fit within 2,000 pixels, re-encodes it as WebP, and stores it in
Cloudinary. Cloudinary `secure_url` and `public_id` are kept in the backend
media registry; existing profile, gym, trainer, and CMS image fields remain
plain URL strings, so their API response contracts are unchanged. Existing
HTTPS URLs remain accepted.

Set `MEDIA_STORAGE=cloudinary` and the three Cloudinary variables on the
Render API service only. Never set them as Vercel variables or `VITE_*`
values. Local Node development defaults to `MEDIA_STORAGE=local`; new local
images are written under `server/uploads`, and the Vite dev server proxies
legacy `/uploads/...` requests to the API. Compose keeps its shared uploads
volume and Nginx static route for legacy/self-hosted files, while new Compose
uploads use Cloudinary.

Existing `/uploads/...` values are not rewritten or deleted automatically.
The client resolves those paths against the API host when the frontend and API
are cross-origin, preserving them when the old files are still available.
Render Web Services have ephemeral local storage, so before moving any
remaining legacy paths to Render:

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

## Health checks, rollout, and rollback

`/api/v1/health/ready` returns 200 only when MongoDB and the rate-limit store
are ready, and returns a generic 503 otherwise. Configure it as Render's HTTP
health-check path; failed readiness prevents a new instance from receiving
traffic and can cause unhealthy instances to be restarted. Do not use the
liveness endpoint `/api/v1/health` as the deployment readiness check.

Before rollout:

1. Validate build and unit tests locally.
2. Set production variables in the provider dashboards without printing their
   values.
3. Verify Atlas network access, user scope, backups, and the API's Render
   outbound IP requirements.
4. Deploy a staging environment and verify health, CORS preflight, login,
   cookie delivery, CSRF-protected mutations, Redis rate-limit behavior,
   Razorpay test-mode callbacks, and Cloudinary only after its integration
   exists.
5. Promote the Vercel production build and Render API only after those checks.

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
