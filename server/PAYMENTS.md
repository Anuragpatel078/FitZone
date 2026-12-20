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
duplicate data, and provisions the unique checkout, webhook, and invoice
indexes (one invoice per payment and unique invoice numbers). The script fails
without deleting duplicate records; resolve reported conflicts before retrying.
Do not run it against production without the documented backup, duplicate
review, permissions, and maintenance-window checks.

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

## Invoice issuance and recovery

The server issues exactly one invoice in the same MongoDB transaction that
marks a verified Razorpay payment completed and activates its membership.
Client callback fields never supply the billed amount, member, gym, plan,
discount, or tax. The invoice uses the persisted payment amount, currency, and
provider payment reference. A unique index on `Invoice.payment`, together with
the unique invoice-number index, prevents duplicate invoices under concurrent
verification and webhook delivery.

Repeated verification retrieves the existing invoice. If an already-completed
payment is missing an invoice (for example, from a historical partial state),
verification retry and a repeated successfully processed payment webhook run
an idempotent transactional recovery. If invoice creation fails in the initial
transaction, payment completion and membership activation roll back too; a
safe client verification retry or Razorpay webhook retry can try again.
Failed, cancelled, signature-invalid, uncaptured, and otherwise unverified
payments do not receive invoices.

`GET /api/v1/invoices/:invoiceNumber` requires an authenticated, verified
member or owner session. Members are scoped to their own user ID; owners are
scoped to gyms they currently own. The response omits internal MongoDB IDs.
Members can open invoice numbers from payment history or the successful
checkout screen; owners can open them from membership details. The print view
supports browser **Print / save as PDF**. There is no server-generated PDF.

Invoices store an immutable member/gym/membership billing snapshot, including
gym postal address, invoice issue date, amount, discount, tax, total, currency,
and payment reference. Current checkout has no tax or discount configuration:
the invoice records a zero discount and zero tax and explicitly marks tax
treatment `not_configured`. It does not calculate GST or claim statutory tax
compliance. The `FZ-<UTC year>-<random 96-bit uppercase hex>` number is unique
but not sequential. The gym owner must confirm invoice-number rules, seller
legal name/address, tax registration and tax treatment, any buyer billing
address requirements, and discounts with an accountant for the applicable
jurisdiction before treating these receipts as statutory tax invoices. Do not
enable live billing until required business configuration is implemented.

## Overlap and captured conflicts

Checkout rejects a second overlapping term for the same user, gym and plan.
Activation uses the purchased duration starting when verified, independent of
pending order age. The transaction checks overlap again. An overlapping
capture retains its provider payment ID on the pending Payment with
`reconciliationRequired=true`. It grants no new membership and creates no
invoice. A retry returns a conflict even after the other term expires.

Tell the member to avoid another payment. Match the provider capture to the
order, event IDs, local payment, membership and any existing invoice. Escalate
for an authorized, recorded decision. Never clear the hold, alter dates or
refund automatically. The [deployment guide](../docs/VERCEL_RENDER_DEPLOYMENT.md#19-configure-payment-webhooks-and-reconciliation)
describes the full procedure and the separate invoice rollback retry path.
