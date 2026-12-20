# FITZONE environment variables

Use [the ordered deployment guide](VERCEL_RENDER_DEPLOYMENT.md) to obtain the values. Local templates are [server/.env.example](../server/.env.example) and [client/.env.example](../client/.env.example). Configure private values through the provider dashboards. Never commit local environment files or include credentials in tickets, browser builds, logs or command arguments.

## Render Web Service template

This targets the production runtime with **Razorpay Test Mode**. Replace all angle-bracket fields before saving. Paste assignments in **Environment**, omitting comments. Use raw values without shell quotes. A placeholder is never a credential. Leave both payment keys and the webhook secret unset together until index provisioning if checkout must stay disabled during setup. Add them together for staging checkout. Use `EMAIL_PROVIDER=none` with all mail fields omitted only when accepting disabled delivery.

```dotenv
NODE_ENV=production
# PORT supplied by Render
CLIENT_URL=https://<project>.vercel.app
# CLIENT_ALLOWED_ORIGINS optional, omit unless used
MONGODB_URI=mongodb+srv://<user>:<encoded-password>@<cluster-host>/<database>?retryWrites=true&w=majority
JWT_ACCESS_SECRET=<independent-random-secret>
JWT_ACCESS_EXPIRES_IN=15m
JWT_ISSUER=fitzone-api
JWT_AUDIENCE=fitzone-web
COOKIE_NAME=fitzone_access_token
CSRF_COOKIE_NAME=fitzone_csrf_token
# TRUST_PROXY_HOPS omitted until both ingress paths are measured
RATE_LIMIT_STORE=redis
REDIS_URL=redis://<internal-host>:<port>/0
REDIS_USERNAME=<provided-acl-user>
REDIS_PASSWORD=<provided-password>
REDIS_CONNECT_TIMEOUT_MS=5000
LOGIN_RATE_LIMIT_MAX=5
LOGIN_RATE_LIMIT_WINDOW_MS=900000
REGISTRATION_RATE_LIMIT_MAX=5
REGISTRATION_RATE_LIMIT_WINDOW_MS=900000
PASSWORD_RESET_RATE_LIMIT_MAX=3
PASSWORD_RESET_RATE_LIMIT_WINDOW_MS=900000
CONTACT_RATE_LIMIT_MAX=5
CONTACT_RATE_LIMIT_WINDOW_MS=900000
ACCOUNT_LOCKOUT_THRESHOLD=10
ACCOUNT_LOCKOUT_DURATION_MS=900000
MEDIA_STORAGE=cloudinary
CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_API_SECRET=<api-secret>
MEDIA_CLEANUP_MIN_AGE_MS=2592000000
MEDIA_CLEANUP_BATCH_LIMIT=50
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_<sending-key>
EMAIL_FROM=<verified-sender-mailbox>
# EMAIL_REPLY_TO optional, omit unless used
CONTACT_RECIPIENT_EMAIL=<gym-inbox>
RAZORPAY_KEY_ID=rzp_test_<id>
RAZORPAY_KEY_SECRET=<test-key-secret>
RAZORPAY_WEBHOOK_SECRET=<test-signing-secret>
```

## Vercel template

Set this public variable in Project Settings → Environment Variables for the intended build environments. Redeploy after changing it. This is the only browser variable. Locally use the client template in the Vite project, or omit the variable for direct localhost development.

```dotenv
VITE_API_BASE_URL=/api/v1
```

| Name | Required | Development | Production | Visibility | Default | Source and use |
|---|---|---|---|---|---|---|
| `VITE_API_BASE_URL` | No | `/api/v1` through Vite or `http://localhost:5000/api/v1` | `/api/v1` | Public | Direct localhost in dev, `/api/v1` in production | Fixed FitZone API prefix for Axios and legacy media. External production API URLs are rejected. |

## Server reference

Every row below belongs in the backend environment only. For local development use private `server/.env` settings or process variables. For hosting use Render → Web Service → Environment. A separate Cron Job parses the same runtime configuration, including a valid `PORT` even though it does not listen. Use an environment group or equivalent private job settings and set `PORT=10000` on the job if it has no injected port. The one-time setup command reads **only the process variable** `MONGODB_URI` and prompts for account details.

“Public” describes sensitivity. It does not mean that a server setting belongs in the frontend. “Private” includes server identifiers and contact information. Treat every secret as a credential. A dash means no built-in value. Integer settings for limits and milliseconds are positive whole numbers.

| Name | Required | Development | Hosted format | Visibility | Default | Where it comes from and what it controls |
|---|---|---|---|---|---|---|
| `NODE_ENV` | Yes | `development` | `production` | Public | — | Operator selects runtime. Enables secure cookies, Redis and Cloudinary requirements. |
| `PORT` | Yes | `5000` | `Injected by Render` | Public | — | TCP listener on all interfaces, 1–65535. Leave dashboard field unset. |
| `CLIENT_URL` | Yes | `http://localhost:5173` | `https://<project>.vercel.app` | Public | — | Vercel production origin used by CORS and email links. No path or trailing slash. |
| `CLIENT_ALLOWED_ORIGINS` | No | Empty | Empty | Public | Empty | Operator may supply up to ten comma-separated exact origins from Vercel. HTTPS in production. Never use wildcards. |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/fitzone` | `mongodb+srv://<user>:<encoded-password>@<cluster-host>/<database>?retryWrites=true&w=majority` | Secret | — | Atlas Connect → Drivers. Use the actual database path and percent-encode credentials. All storage and transactions. |
| `JWT_ACCESS_SECRET` | Yes | `<local-random-secret>` | `<independent-random-secret>` | Secret | — | Generate privately in a password manager from 32 or more random bytes. Minimum 32 characters. Signs and verifies sessions. |
| `JWT_ACCESS_EXPIRES_IN` | Yes | `15m` | `15m` | Public | — | Operator selects positive integer plus s, m, h or d. Controls token lifetime. |
| `JWT_ISSUER` | Yes | `fitzone-api` | `fitzone-api` | Public | — | Choose stable nonempty issuer. JWT validation. |
| `JWT_AUDIENCE` | Yes | `fitzone-web` | `fitzone-web` | Public | — | Choose stable nonempty audience. JWT validation. |
| `COOKIE_NAME` | Yes | `fitzone_access_token` | `fitzone_access_token` | Public | — | Operator-defined session cookie. Letters, numbers, underscore or hyphen. |
| `CSRF_COOKIE_NAME` | No | `fitzone_csrf_token` | `fitzone_csrf_token` | Public | fitzone_csrf_token | Operator-defined CSRF cookie. Same character rules. Must differ from the session name. |
| `TRUST_PROXY_HOPS` | Measure | `Ignored` | `1 or 2 after measurement` | Public | 1 in production, off otherwise | Operator verifies both ingress paths. Controls Express client IP and limiter keys. Omit while measuring. |
| `RATE_LIMIT_STORE` | No | `memory` | `redis` | Public | memory locally, redis in production | Operator selects storage. Production requires Redis. |
| `REDIS_URL` | With Redis | `redis://127.0.0.1:6379/0` | `redis://<internal-host>:<port>/0` | Private | — | Render Key Value → Connect. Remove credentials and append /0 if absent. Use rediss:// for TLS. Rate limiting and readiness. |
| `REDIS_USERNAME` | If supplied | `Optional ACL name` | `<provided-acl-user>` | Private | Unset | Render authenticated connection details. No spaces. Omit for password-only Redis. |
| `REDIS_PASSWORD` | Production or ACL | `Optional local password` | `<provided-password>` | Secret | — | Render Key Value Internal Authentication. Use decoded value, 32–1024 characters in production, no controls. Shared counters. |
| `REDIS_CONNECT_TIMEOUT_MS` | No | `5000` | `5000` | Public | 5000 | Operator selects 500–30000 ms for Redis connection. |
| `LOGIN_RATE_LIMIT_MAX` | No | `5` | `5` | Public | 5 | Operator sets the attempt limit. Sign-in. |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | No | `900000` | `900000` | Public | 900000 | Operator sets the counting window. Sign-in. |
| `REGISTRATION_RATE_LIMIT_MAX` | No | `5` | `5` | Public | 5 | Operator sets the attempt limit. New accounts. |
| `REGISTRATION_RATE_LIMIT_WINDOW_MS` | No | `900000` | `900000` | Public | 900000 | Operator sets the counting window. New accounts. |
| `PASSWORD_RESET_RATE_LIMIT_MAX` | No | `3` | `3` | Public | 3 | Operator sets the attempt limit. Forgot and reset, separate counters. |
| `PASSWORD_RESET_RATE_LIMIT_WINDOW_MS` | No | `900000` | `900000` | Public | 900000 | Operator sets the counting window. Forgot and reset, separate counters. |
| `CONTACT_RATE_LIMIT_MAX` | No | `5` | `5` | Public | 5 | Operator sets the attempt limit. Contact submissions. |
| `CONTACT_RATE_LIMIT_WINDOW_MS` | No | `900000` | `900000` | Public | 900000 | Operator sets the counting window. Contact submissions. |
| `ACCOUNT_LOCKOUT_THRESHOLD` | No | `10` | `10` | Public | 10 | Operator sets failed login count for account lock. |
| `ACCOUNT_LOCKOUT_DURATION_MS` | No | `900000` | `900000` | Public | 900000 | Operator sets account lock duration in ms. |
| `MEDIA_STORAGE` | No | `local` | `cloudinary` | Public | local in development, cloudinary in production | Operator chooses storage. Production requires Cloudinary. |
| `CLOUDINARY_CLOUD_NAME` | With Cloudinary | `<dev-cloud>` | `<cloud-name>` | Public | — | Cloudinary product environment. Used for image storage and URLs. |
| `CLOUDINARY_API_KEY` | With Cloudinary | `<dev-key>` | `<api-key>` | Private | — | Cloudinary API Keys. Server uploads and deletions. |
| `CLOUDINARY_API_SECRET` | With Cloudinary | `<dev-secret>` | `<api-secret>` | Secret | — | Matching Cloudinary secret. 16–512 characters, no whitespace. Server upload and deletion authorization. |
| `MEDIA_CLEANUP_MIN_AGE_MS` | No | `2592000000` | `2592000000` | Public | 2592000000 | Operator sets minimum orphan age. Minimum 3600000 ms. |
| `MEDIA_CLEANUP_BATCH_LIMIT` | No | `50` | `50` | Public | 50 | Operator sets 1–500 eligible assets per cleanup run. Referenced rows can increase the scanned count. |
| `EMAIL_PROVIDER` | No | `none` | `resend` | Public | none | Operator selects email transport. none disables all delivery. |
| `RESEND_API_KEY` | With Resend | `re_<dev-key>` | `re_<sending-key>` | Secret | — | Resend API Keys for the selected environment. Verification, recovery and contact mail. |
| `EMAIL_FROM` | With Resend | `<sender-mailbox>` | `<verified-sender-mailbox>` | Public | — | Resend sender on a verified domain. Use an address or display name plus address in angle brackets. |
| `EMAIL_REPLY_TO` | No | `Optional email` | `<reply-mailbox>` | Public | Unset | Monitored reply address chosen by the gym. Contact uses the visitor as reply address. |
| `CONTACT_RECIPIENT_EMAIL` | With Resend | `<allowed-test-recipient>` | `<gym-inbox>` | Private | — | Gym-controlled mailbox receiving the public form. Keep server-side. |
| `RAZORPAY_KEY_ID` | For checkout | `rzp_test_<id>` | `rzp_test_<id>` | Public | — | Razorpay Test Mode API keys. Returned in the authenticated order response. Set on server only. |
| `RAZORPAY_KEY_SECRET` | With key ID | `<test-key-secret>` | `<test-key-secret>` | Secret | — | Matching Razorpay Test Mode secret, maximum 512 characters. Order API and callback verification. |
| `RAZORPAY_WEBHOOK_SECRET` | For webhooks | `<test-signing-secret>` | `<test-signing-secret>` | Secret | — | Generate separately, 16–512 characters. Same value in Render and Test Mode webhook. Requires the key pair. |

The Redis database path can be `/` or a nonnegative database number such as `/0`. The parser rejects a bare host without a path, inline credentials, fragments and queries. The full connection string in the provider dashboard is confidential. For a username and password, split at the URL components and percent-decode the credentials exactly once. Preserve the supplied protocol. Production email settings require safe mailbox headers. Do not add line breaks to any header.

The global production API limiter is fixed at 100 requests per 15 minutes per client IP, with liveness and readiness exempt. Verification resend has a separate limit of three per 15 minutes. The account lock is separate from IP limits. These constants have no extra environment settings.

## Host tools and optional self-hosting

Render's `NODE_VERSION` is a public hosting control. Select a supported exact Node 24 patch from [Render's Node settings](https://render.com/docs/node-version), for example `24.24.0`, or the matching supported default. Check build logs. It is separate from the application parser. Vercel uses its Node version selector. Vite injects `DEV` and `PROD` based on the build mode. Neither belongs in an application template.

The existing Docker Compose path is independent. The following optional public overrides are read by Compose locally or on a self-hosted server only. Supply them in the Compose shell when needed. No Vercel or Render field is required.

| Variable | Default and format | Purpose |
|---|---|---|
| `API_MEMORY_LIMIT` | `1g` | API memory |
| `API_CPUS` | `1.0` | API CPU allocation |
| `REDIS_MEMORY_LIMIT` | `256m` | Redis memory |
| `REDIS_CPUS` | `0.50` | Redis CPU allocation |
| `FRONTEND_MEMORY_LIMIT` | `256m` | Frontend memory |
| `FRONTEND_CPUS` | `0.50` | Frontend CPU allocation |
| `FITZONE_HTTP_PORT` | `8081` | Local HTTP mapping |
| `REDISCLI_AUTH` | Derived automatically from `REDIS_PASSWORD` | Secret for the Compose Redis CLI health check. Never set in Vercel. |

Test harness controls, operating-system paths and development-tool internals are deliberately excluded from the hosting templates.

## Local test controls

These settings have no hosted value. Never add them to the deployment templates. The guarded test runner supplies its own synthetic runtime configuration.

| Name | Local source and format | Default and purpose |
|---|---|---|
| `FITZONE_PAYMENT_REPLICA_TEST` | Optional nonsecret test process flag, `1` | Unset selects the standalone fixture. The alternate run requires the hard-coded loopback replica fixture. |
| `FITZONE_BROWSER_QA_DONE_FILE` | Optional private temporary path from the member QA harness | Unset. Enables member browser coordination. |
| `FITZONE_OWNER_BROWSER_QA_DONE_FILE` | Optional private temporary path from the owner QA harness | Unset. Enables owner browser coordination. |
| `NODE_TEST_CONTEXT` | Node test runner internal marker | Automatically prevents dotenv loading in test workers. |
| `DOTENV_CONFIG_PATH` | Synthetic nonexistent path supplied by the test bootstrap | Keeps test processes away from application environment files. |
