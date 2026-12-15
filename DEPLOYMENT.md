# FITZONE deployment

The current production target is a Vercel-hosted Vite frontend and a Render
Node.js web service, backed by MongoDB Atlas and authenticated Render Key Value
or another compatible managed Redis service. Follow
[docs/VERCEL_RENDER_DEPLOYMENT.md](./docs/VERCEL_RENDER_DEPLOYMENT.md) for that
deployment. The Docker Compose, Dockerfile, and Nginx instructions below remain
available for local development or a separately managed self-hosted
deployment; they are not the current production architecture.

## Architecture

- `frontend` builds the Vite application and serves it with Nginx.
- Nginx serves SPA routes, proxies `/api/` unchanged to `api:5000`, and serves
  public files from the shared uploads volume.
- `api` runs the Express application as the non-root `node` user. It has no
  published host port and uses a read-only root filesystem. New production
  image uploads go to Cloudinary; the shared uploads volume is retained only
  to serve legacy `/uploads/...` files during migration.
- `frontend` runs Nginx as an unprivileged user on container port `8080`, with
  a read-only root filesystem, dropped Linux capabilities, and writable
  runtime-only tmpfs mounts.
- Nginx and the API share the private `app-internal` network. The API also
  joins an egress-only bridge network for MongoDB Atlas and external providers;
  it is not published to the host.
- MongoDB is intentionally not part of Compose. Production data remains in an
  externally managed MongoDB Atlas replica set or sharded cluster.

## Required deployment settings

Set these in a deployment secret manager or a protected env file outside the
repository:

- `CLIENT_URL`: the exact public HTTPS origin, with no trailing path.
- `MONGODB_URI`: the production Atlas URI.
- `JWT_ACCESS_SECRET`: a strong random secret meeting backend validation.

Optional application settings include `EMAIL_PROVIDER`, `RESEND_API_KEY`,
`EMAIL_FROM`, optional `EMAIL_REPLY_TO`, the `RAZORPAY_*` variables,
`JWT_ACCESS_EXPIRES_IN`, `COOKIE_NAME`, `CSRF_COOKIE_NAME`, `JWT_ISSUER`, and
`JWT_AUDIENCE`. Verify the sender domain in Resend before enabling delivery.
Configure Razorpay credentials as a complete key pair. Keep all provider
credentials, MongoDB credentials, and JWT secrets on the API side.
Production also requires `MEDIA_STORAGE=cloudinary`,
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET`. Set the Cloudinary values only in the backend's
deployment secret manager. Local Node development defaults to local image
storage and does not require Cloudinary credentials.
`VITE_API_BASE_URL` is public build-time configuration; this image uses only
the relative `/api/v1` path. Never place secrets in `VITE_*` variables or build
arguments.

Resend and Razorpay remain disabled unless their server-side variables are
configured. Resend requires a sender domain verified with Resend. Razorpay
webhooks must target
`https://<public-host>/api/v1/webhooks/razorpay`.

## MongoDB Atlas requirements

- Use Atlas with TLS and a replica-set or sharded topology. Payment finalization
  uses MongoDB transactions; standalone MongoDB is not supported for production
  payment activation.
- Restrict the Atlas database user to the required application database and
  operations. URL-encode special characters in URI credentials.
- Allowlist the deployment host's outbound IP in Atlas and confirm outbound
  connectivity from the API container.
- Back up production data and review duplicate-index preflight results before
  provisioning payment indexes. Follow [server/PAYMENTS.md](./server/PAYMENTS.md);
  after reviewing the target and credentials, run
  `docker compose --env-file C:\secure\fitzone-production.env run --rm api npm run ensure:payment-indexes`
  before enabling production checkout or webhooks. This command connects to
  the configured Atlas database.
- Do not add a MongoDB service with development credentials to this Compose
  stack.

## HTTPS and reverse proxy

The Compose stack publishes only Nginx on
`127.0.0.1:${FITZONE_HTTP_PORT:-8081}`. Place a host-level TLS reverse proxy in
front of it, configure the public certificate, and forward requests to that
loopback address. The TLS proxy must overwrite `X-Forwarded-Proto` and
`X-Forwarded-For` with the actual client scheme and IP, preserve the public
`Host`, and not trust client-supplied forwarding headers. Express trusts exactly
the two documented proxy hops (TLS proxy and Nginx) in production. Do not
expose the HTTP listener directly to the internet.

Verification and password-reset links carry one-time tokens in their query
strings. Nginx access logs omit query arguments; configure the external TLS
proxy and monitoring tools to omit or redact query strings and referrers too.

Production cookies are secure because the backend runs with
`NODE_ENV=production`; clients must use HTTPS for login and authenticated
sessions. Configure HSTS at the TLS-terminating edge. If the TLS proxy runs in
another container, attach it to a deliberately managed network or use a
reviewed host binding; do not make the API port public.

Nginx applies a restrictive Content Security Policy for local assets, Google
Fonts, and Razorpay subdomains. Validate the checkout flow against Razorpay's
test environment before launch when CSP changes or provider URLs change. Do not
weaken the policy broadly to resolve a browser violation.

Nginx keeps the full `/api/...` path when proxying, does not intercept API
errors into the SPA, passes cookies and forwarding headers, and uses bounded
timeouts. It does not rewrite request bodies, preserving the raw Razorpay
webhook payload required by signature validation. Its access log records the
path without query arguments or referrers so verification/reset tokens are not
written there. The application also redacts token query parameters in API
request logs.

The Nginx request limit is 12 MiB and the Express JSON limit is 10 MiB.
New uploaded images are decoded, normalized to WebP, and stored in
Cloudinary. Public files already referenced by `/uploads/` continue to be
served read-only from the shared volume for self-hosted development and
migration; do not place private documents there. See the Cloudinary media
migration steps in [docs/VERCEL_RENDER_DEPLOYMENT.md](./docs/VERCEL_RENDER_DEPLOYMENT.md).
Back up this legacy volume until all references have been migrated.

Before launch, enable and verify MongoDB Atlas backups/PITR for the production
cluster. Perform a restore drill into an isolated staging cluster and validate
application data before relying on the backup. Back up the uploads volume
separately, use a consistent snapshot or pause writes during backup, and test
restoring it to a new volume. This Compose stack does not create, schedule, or
verify backups.

## Rate limits and capacity

The API and authentication rate limits use one authenticated Redis service.
Each limiter policy has its own stable key prefix, and atomic Redis scripts
share counters and expiry across API replicas. Compose does not publish Redis
ports; Redis is reachable only from the API over a private internal network.
Its data is persisted in the `redis-data` volume. Set `REDIS_PASSWORD` using
the deployment secret manager; production requires at least 32 characters.
Do not embed credentials in `REDIS_URL`; optional ACL credentials are supplied
separately through `REDIS_USERNAME` and `REDIS_PASSWORD` when using a managed
Redis service.

Production is fail-closed: the API requires Redis configuration and a successful
connection before it listens. A Redis failure during a request returns a
generic 503 instead of bypassing rate limiting, Redis reconnects
automatically, and readiness returns 503 while Redis is unavailable. Alert on
API readiness failures, Redis connection errors, Redis memory/eviction metrics,
and Redis volume capacity. Use a managed Redis-compatible service with TLS and
authentication when operating outside this single-host Compose configuration;
in that case configure an appropriate `rediss://` endpoint and preserve
network isolation. Do not rely on the Compose volume as a backup strategy.

Development and test default to the Express process-local memory store unless
`RATE_LIMIT_STORE=redis` is explicitly selected. Startup warns that memory
counters are not shared across processes and must not be used for production
or horizontal scaling. The Compose memory/CPU defaults are starting bounds,
not capacity guarantees; tune `API_MEMORY_LIMIT`, `API_CPUS`,
`FRONTEND_MEMORY_LIMIT`, `FRONTEND_CPUS`, `REDIS_MEMORY_LIMIT`, and
`REDIS_CPUS` after representative load testing and monitor container
throttling/OOM events.

## Build, validate, and run

Use an env file stored outside the repository, or inject values through the
deployment environment. Compose requires `CLIENT_URL`, `MONGODB_URI`,
`JWT_ACCESS_SECRET`, and `REDIS_PASSWORD`; it fails rather than substituting
unsafe production defaults.

```powershell
docker compose --env-file C:\secure\fitzone-production.env config --quiet
docker compose --env-file C:\secure\fitzone-production.env build
docker compose --env-file C:\secure\fitzone-production.env up -d
docker compose --env-file C:\secure\fitzone-production.env ps
```

The frontend is reachable locally at `http://127.0.0.1:8081` by default; change
`FITZONE_HTTP_PORT` to a free loopback port when required. For actual
production authentication, serve it through the HTTPS reverse proxy described
above. The API container health check uses `/api/v1/health/ready`, which
requires active MongoDB and Redis connections. Nginx uses `/healthz`; Compose
waits for Redis health before starting the API and for API readiness before
starting the frontend. The Redis service has no published host port.

Graceful API shutdown stops accepting requests, allows in-flight requests up
to 25 seconds to finish, then disconnects MongoDB and Redis. Compose allows 30
seconds before force-stopping the API container. During a Redis outage, rate
limited endpoints remain unavailable with 503 responses until the client
reconnects; the API does not fall back to per-process counters at runtime.

Compose reports unhealthy containers but does not restart a container solely
because its health check fails. Monitor API readiness and configure the
deployment platform to alert and replace unhealthy instances as appropriate.

Review container logs through the deployment platform without enabling debug
request logging or printing environment variables. Do not share unredacted
logs, Compose output containing resolved environment values, or production
URIs. Compose injects secrets into the API process environment; restrict Docker
daemon access and use the platform's native secret-file mechanism where
available.

## Local quality checks

From the repository root, with Docker available:

```powershell
Push-Location server
.\scripts\runBackendUnitTestsSafely.ps1
Pop-Location

Push-Location client
node --test
npm run lint
npm run build
Pop-Location

git diff --check
```
