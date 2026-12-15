# Payment deployment

## Server-only configuration

Configure these variables in the backend deployment environment, never in the
frontend build:

- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`: set both for checkout and
  provider-side payment lookup, or leave both empty to disable checkout.
- `RAZORPAY_WEBHOOK_SECRET`: the separate secret configured for the Razorpay
  webhook endpoint. Leave it empty only when webhook processing is disabled.

The backend validates the key ID format and rejects a partial key pair. Secrets
are not included in API responses or application logs. `.env.example` contains
empty Razorpay values; do not copy live credentials into source control.

## Webhook configuration

Configure the Razorpay webhook URL as
`https://<render-service>.onrender.com/api/v1/webhooks/razorpay` and subscribe to
`payment.captured` and `payment.failed`. The endpoint verifies the signature
against the unmodified request body, then checks payment details with Razorpay.
`order.paid` is recorded as ignored because this checkout flow requires a
payment ID to reconcile an order.

The webhook is server-to-server and may call Render directly; browser API
requests use the Vercel same-origin proxy. Replace `<render-service>` with the
exact hostname assigned by Render.

Run `npm run ensure:payment-indexes` from `server/` before deploying or enabling
webhooks. It verifies a replica-set or sharded MongoDB topology, checks for
duplicate data, and provisions the unique checkout and webhook indexes. The
script fails without deleting duplicate records; resolve reported conflicts
before retrying. Do not start the production deployment with this step skipped.

Payment finalization requires MongoDB transactions. Use a replica set or
sharded cluster; a standalone MongoDB instance cannot safely activate a
membership. The service fails closed when transactions are unavailable.

## State and retry behavior

- `pending -> completed` occurs only after Razorpay reports a captured payment;
  payment and membership updates commit in one transaction.
- A `payment.failed` event is saved as a failed payment attempt while the order
  remains pending, so a later successful attempt can complete it.
- If Razorpay order creation definitively fails before an order is saved, that
  Payment record becomes terminal `failed`; a retry creates a new Payment
  record for the existing pending membership.
- `completed` is terminal. A failed or duplicate webhook cannot downgrade it.
- Unknown payment orders and transient database/provider failures are not
  marked processed; Razorpay receives a retryable error.
