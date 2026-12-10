# FITZONE Razorpay Integration

This document describes the backend contract for the Phase 7 Razorpay test-mode
integration. The React frontend is intentionally not integrated yet.

## Server configuration

Set these variables in `server/.env`:

```env
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
MEMBERSHIP_EXPIRY_CRON="0 * * * *"
```

`RAZORPAY_KEY_ID` is public and may be returned to the browser.
`RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` must remain server-only.
Payment endpoints return HTTP 503 when required Razorpay configuration is missing.

## Razorpay test-mode setup

1. Create a Razorpay test account and open the test-mode dashboard.
2. Copy the test Key ID and Key Secret into the server environment.
3. Create a webhook with URL:
   `https://<api-host>/api/v1/payments/webhook`
4. Subscribe to `payment.captured`, `payment.failed`, `order.paid`,
   `refund.created`, and `refund.processed`.
5. Copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.
6. Use Razorpay test cards or UPI details from the Razorpay dashboard.
7. Keep live keys disabled until test-mode verification is complete.

The server verifies webhook signatures against the exact raw request bytes before
JSON parsing. Do not add authentication or JSON parsing to this route.

## API endpoints

All payment endpoints use the `/api/v1` prefix.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/payments/create-order` | Authenticated | Create a Razorpay order |
| `POST` | `/payments/verify` | Authenticated | Verify a checkout result |
| `POST` | `/payments/webhook` | Razorpay signature | Process gateway events |
| `GET` | `/payments/my` | Authenticated | List the current user's payments |
| `GET` | `/payments/:id` | Owner or admin | Get one payment |
| `GET` | `/admin/payments` | Admin | List/filter all payments |

`POST /payments/create-order` accepts:

```json
{
  "planId": "<MongoDB Plan id>",
  "idempotencyKey": "<optional 4-128 character client key>"
}
```

The server obtains the plan price and currency from MongoDB. Frontend `amount`,
`currency`, and payment status fields are ignored.

The response contains:

```json
{
  "paymentId": "<MongoDB Payment id>",
  "razorpayOrderId": "<Razorpay order id>",
  "amount": 1499,
  "amountInSubunits": 149900,
  "currency": "INR",
  "keyId": "rzp_test_..."
}
```

`POST /payments/verify` accepts the three Razorpay checkout response fields:

```json
{
  "razorpay_order_id": "<Razorpay order id>",
  "razorpay_payment_id": "<Razorpay payment id>",
  "razorpay_signature": "<Razorpay signature>"
}
```

The server independently verifies the HMAC signature, ownership, order binding,
payment amount/currency, and gateway status before activating a membership.

## Frontend checkout contract

1. Load Checkout once:

   ```html
   <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
   ```

2. Call `POST /api/v1/payments/create-order` with credentials/cookies enabled.
   Use the returned `keyId`, `razorpayOrderId`, `amount`, and `currency`.

3. Open Checkout:

   ```js
   const options = {
     key: order.keyId,
     amount: order.amountInSubunits,
     currency: order.currency,
     name: 'FITZONE',
     description: 'Gym membership',
     order_id: order.razorpayOrderId,
     handler(response) {
       // POST response to /api/v1/payments/verify
     },
     modal: {
       ondismiss() {
         // Keep the pending payment visible as retryable; do not activate membership.
       },
     },
     theme: {
       color: '#D0F529',
     },
   };

   const checkout = new window.Razorpay(options);
   checkout.on('payment.failed', (response) => {
     // Display response.error.description. Do not activate membership.
   });
   checkout.open();
   ```

4. In `handler`, submit the exact callback fields to
   `POST /api/v1/payments/verify`:

   ```json
   {
     "razorpay_order_id": response.razorpay_order_id,
     "razorpay_payment_id": response.razorpay_payment_id,
     "razorpay_signature": response.razorpay_signature
   }
   ```

5. Only show a successful membership after the backend verification response.
   A frontend callback, checkout close, or client-side success flag is not
   sufficient to activate a membership.

6. On cancellation or `payment.failed`, show a retry/failure message and leave the
   membership pending. The server webhook may later update failed-payment state.

Never send `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, or any server-side
payment amount to the frontend.

## Payment lifecycle

1. The server validates the selected plan and reads its price from MongoDB.
2. A pending membership and payment are created, with optional idempotency.
3. A Razorpay order is created and stored on the payment.
4. Checkout completes and the frontend submits Razorpay callback fields.
5. The server verifies the signature and gateway payment details.
6. The membership activates only after trusted verification.
7. A signed webhook provides an independent activation/failure/refund source.
8. Duplicate verification and webhook events are safely ignored.
9. Processed refunds retain payment and membership history; the membership is
   cancelled without deleting records.

## Expiry scheduler

The server starts one hourly scheduler by default. Override it with
`MEMBERSHIP_EXPIRY_CRON` using a valid cron expression. The scheduler is disabled
in test mode and is guarded against duplicate starts. It updates only active,
overdue memberships; pending memberships are never expired.
