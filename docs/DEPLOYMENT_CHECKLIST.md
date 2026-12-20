# FITZONE deployment checklist

Use the [installation guide](VERCEL_RENDER_DEPLOYMENT.md) with the [two environment templates](ENVIRONMENT_VARIABLES.md). The unchecked items require an operator or a hosted environment. The target is staging and Razorpay Test Mode. Never write secret values on this checklist.

## Prepared in code

- [x] Vite production API path, fixed Render destination pattern, API cache controls, restricted CSP, legacy media proxy and SPA fallback.
- [x] Render startup, readiness, graceful shutdown, validation, private first-install command, payment indexes and cleanup dry run.
- [x] Isolated Chrome flows, synthetic configuration tests, guarded MongoDB tests and replica-set transaction checks. These do not certify the deployed routing or third-party services.

## Operator and dashboard work in order

- [ ] **1. Repository** Review the revision, lockfiles, required new files and ignored secrets. Verify clean installs, tests, lint and build. Record a rollback revision.
- [ ] **2. Atlas** Create a transaction-capable staging cluster, named database and scoped database user. Save the private driver URI and verify backup options.
- [ ] **3. Network** Restrict database access. Arrange temporary administration access only as needed. Finish the service IP list at step 10.
- [ ] **4. Render Key Value** Create it in the API workspace and region. Enable internal authentication and choose noeviction.
- [ ] **5. Redis** Separate the endpoint with database path, ACL username and password. Verify the 32-character minimum and correct TLS scheme.
- [ ] **6. Cloudinary** Create separate staging storage, obtain server credentials and back up any old uploads. Complete the legacy migration before retiring old files.
- [ ] **7. Resend** Obtain a sending key, authorized sender and gym recipient. For the test domain restrict all recipients to the account mailbox.
- [ ] **8. Razorpay** Select Test Mode and store the test key pair and independent webhook signing secret privately.
- [ ] **9. Render Web Service** Select Node 24, root `server`, build `npm ci`, start `npm start`, readiness `/api/v1/health/ready` and the Key Value region. Leave the port injected.
- [ ] **10. Render host** Record the exact assigned hostname. Add all required service egress ranges to Atlas and verify access.
- [ ] **11. Vercel project** Reserve the stable `vercel.app` project origin before exposing the app. Keep preview traffic isolated.
- [ ] **12. Origin** Set Render `CLIENT_URL` to the exact HTTPS Vercel origin without a path. Keep optional origins empty or narrowly scoped.
- [ ] **13. Render configuration** Populate the server template, protect secrets and check production validation. Keep payments off until indexes are verified. Plan the proxy measurements.
- [ ] **14. Rewrites** Replace all three Render hosts in `client/vercel.json`, review the resulting diff and ensure the hosting revision includes it. Keep `/api/v1`, `/api/v1/:path*` and `/uploads/:path*` before the fallback.
- [ ] **15. Vercel build** Select Vite, root `client`, Node 24.x, install `npm ci`, build `npm run build` and output `dist`. Set `VITE_API_BASE_URL=/api/v1` as the only client variable.
- [ ] **16. Deploy staging** Deploy Render first. Check liveness and readiness. Deploy Vercel and confirm readiness JSON through the proxy. Check the domain matches the API configuration.
- [ ] **17. First installation** Use a private interactive terminal, preview `npm run setup:initial`, confirm the database, then run `npm run setup:initial -- --apply` once. Verify sole owner, gym, billing details, owner login, published plan and CMS content.
- [ ] **18. Indexes** Back up, pause payment writes, run `npm run ensure:payment-indexes` and inspect all eight unique indexes. Resolve conflicts before enabling test credentials and restarting.
- [ ] **19. Webhook** Set `https://<actual-render-host>/api/v1/webhooks/razorpay` in Razorpay Test Mode, with the same secret as Render. Enable `payment.captured` and `payment.failed`. Confirm signed delivery and replay.
- [ ] **20. Verify** Complete all hosted checks below and record sanitized evidence against the release.
- [ ] **21. Recovery** Rehearse paired rollback, database restore to a separate target, media recovery and capture reconciliation. Confirm operators and decision owners.

## Step 20 hosted acceptance checks

- [ ] Inspect logs for runtime versions, graceful restart, readiness during failures, Atlas TLS and transaction capability. Exercise Redis authentication, shared counts and recovery after a controlled staging outage.
- [ ] Measure both request paths from two networks. Verify Express identifies the client and rejects spoofed forwarding information. Set the measured hop count only when safe on both paths. Stop if neither supported value works.
- [ ] Check cookies on the Vercel host, secure flags, CSRF success and rejection, logout clearing, trusted CORS and blocked unrelated origins. Verify API method, query, body, status, response headers and no shared caching on success and errors.
- [ ] Refresh public, owner, member, checkout and invoice URLs directly. Inspect redirects, console, failed requests, CSP reports, loading, error and empty states at desktop, 390 px and 360 px. Check dialog focus, Tab, Shift+Tab and Escape.
- [ ] Register, resend, verify, recover password and test real inbox links and one-time tokens. Check invalid login, lockout, expired session, login return path, logout retry and persisted logout.
- [ ] Compare two members and the owner. Verify role denials, private notification counts and mutations, member management, profile edits, gym settings, attendance, trainer visibility, analytics and reports.
- [ ] Publish and retract CMS content. Upload, replace, clear and verify retained shared images and legacy paths. Dry-run cleanup. Submit a multiline contact message, retry a failure and verify only one delivery.
- [ ] Use real Razorpay Test Mode checkout on the Vercel site. Verify paise, SDK, modal dismissal, retry, provider verification, signed callbacks, failure, replay, transaction rollback, conflicting capture hold and correct activation duration.
- [ ] Confirm member and authorized owner see the same single invoice and can print it. Check expiry, overlap denial and post-expiry fresh checkout.
- [ ] Record unresolved tax, receipt, privacy, sender, retention and payment decisions separately. Obtain explicit authorization before any future live-payment change.

## Step 12.74 local results

The release candidate ran in isolated Chrome 159 on Windows against a production Vite build and a local same-origin proxy. Each fixture used one gym on a temporary MongoDB 7 replica set with local Redis. All external provider traffic was mocked. No provider account or hosted application was contacted. These are local results. Keep the hosted checklist above open.

| Browser scenario | Observed result |
|---|---|
| Registration and verification | Created a member through the form, blocked unverified checkout, followed the mocked email link and confirmed the verified database flag. |
| Resend | Requested a new link and received a distinct message in the mock mailbox. |
| Forgot and reset | Used a mock reset link, changed the password and logged in with the new password. |
| Session expiry | A six-second JWT expired before a profile write. The API returned 401 without saving. Login returned to the profile. A separate missing-session checkout returned to the selected plan after login. |
| Logout failure | A simulated server-side token-version write failure produced 500 and a visible error. Refresh retained the session. Retry succeeded and a protected refresh returned to login. |
| Mock checkout | The browser passed the server order for ₹125.50 as 12,550 paise. Verified capture produced one active membership and one invoice. |
| Cancel and retry | Dismissed the modal and reopened the same order. No second order request or payment record appeared. |
| Print | Refreshed the invoice route, invoked the print button with a test observer, verified print CSS hid the control and retained the total. Chrome generated a one-page A4 PDF. No printer was used. |
| Attendance | Completed manual check-in, confirmation and check-out. Also created a trainer. |
| CMS and plans | A saved About draft survived reload and stayed private. Publishing exposed it and unpublishing removed it. A zero price failed, then a valid plan was created and published. |
| Media | Uploaded and rendered two profile images in sequence. Clearing the URL persisted after refresh. Replacement and removal each triggered one mock storage deletion. |
| Contact | Forced a 503, retried a multiline message and confirmed one idempotency key, one sent record and one mock delivery. |
| Membership validity | A second active identical purchase returned 409. After moving fixture dates into the past, the dashboard displayed expiry and checkout allowed a new pending order. |
| Permissions | Both roles were denied the other role's routes and API. Private notifications stayed isolated when the owner marked all read. |

**Additional browser checks** included a delayed dashboard 503 with successful retry, independent facilities and account saves, and keyboard focus, Tab, Shift+Tab and Escape on the attendance, trainer and plan dialogs. The ten public/authentication pages and nine owner pages were checked for horizontal document overflow at 1366, 390 and 360 px. Checkout, invoice and member profile were checked at both mobile widths. External Google fonts and images were deliberately blocked. Recheck layout with live assets on staging.

**HTTPS simulation** used the production server configuration with a local TLS proxy, synthetic credentials and authenticated local Redis. Both cookies were host-only, Secure, HttpOnly, SameSite Strict and root path. The direct API denied an unrelated origin. The proxy preserved query parameters, CSRF-protected profile edits, multipart image upload, deletion and logout clearing. A missing CSRF header was rejected. All 261 recorded upstream API responses across six final runs contained the no-store directive. No uncaught browser errors or unexpected local network failures were observed. Intentional authorization failures, overlap denial, injected failures and blocked third-party resources are accounted for separately.

**Regression** ran on Node 26.8.1 with 290 backend passes including all three guarded MongoDB suites, 126 frontend passes and 7 separate replica-set passes. No tests failed or were skipped. The replica run covered transaction rollback, simultaneous verification and webhook, replay, dated activation and review holds. ESLint, the production build, 179 server JavaScript syntax checks and Git whitespace checks passed. Recheck the deployment on the selected Node 24 patch.

**Operations** verified a read-only setup preview, concurrent setup protection, masked entry using a simulated terminal, password hash verification, owner linkage, rerun refusal, non-interactive refusal, repeated index provisioning, cleanup dry run and shared Redis counts. The existing standalone database retained identical fingerprints for all 44 original documents.
