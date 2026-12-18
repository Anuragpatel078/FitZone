import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canRetryPaymentVerification,
  CHECKOUT_ORDER_API_PATH,
  CHECKOUT_PAYMENT_VERIFICATION_API_PATH,
  getCheckoutOrderErrorMessage,
  getPaymentVerificationErrorMessage,
  mapCheckoutOrderResponse,
  mapPaymentVerificationResponse,
  validatePaymentVerificationRequest,
  validateCheckoutOrderRequest,
} from './checkoutApiContract.js'
import { createCheckoutService } from './checkout.service.js'

const planId = '507f1f77bcf86cd799439011'
const response = {
  statusCode: 201,
  success: true,
  message: 'Checkout order created.',
  data: {
    order: {
      id: 'order_abc123',
      amount: 99900,
      currency: 'INR',
      keyId: 'rzp_test_public_key',
      owner: 'must-not-be-mapped',
    },
  },
}

test('checkout sends only the selected plan with CSRF and a fresh idempotency key', async () => {
  const requests = []
  let generatedKeys = 0
  const service = createCheckoutService({
    client: {
      post: async (...args) => {
        requests.push(args)
        return response
      },
    },
    csrfRequest: (makeRequest) => makeRequest('csrf-token'),
    idempotencyKeyFactory: () => {
      generatedKeys += 1
      return `checkout-attempt-${generatedKeys}`
    },
  })

  const firstAttempt = service.createOrderAttempt(planId)
  const result = await firstAttempt.submit()
  const secondAttempt = service.createOrderAttempt(planId)
  await secondAttempt.submit()

  assert.equal(CHECKOUT_ORDER_API_PATH, '/checkout/orders')
  assert.equal(generatedKeys, 2)
  assert.deepEqual(result, {
    order: {
      id: 'order_abc123',
      amount: 99900,
      currency: 'INR',
      keyId: 'rzp_test_public_key',
    },
  })
  assert.deepEqual(requests[0], [
    CHECKOUT_ORDER_API_PATH,
    { planId },
    {
      headers: {
        'X-CSRF-Token': 'csrf-token',
        'Idempotency-Key': 'checkout-attempt-1',
      },
    },
  ])
  assert.equal(
    requests[1][2].headers['Idempotency-Key'],
    'checkout-attempt-2',
  )
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('checkout request rejects invalid plan IDs and maps only a valid server order', () => {
  assert.deepEqual(
    validateCheckoutOrderRequest(planId, 'checkout-attempt-123456'),
    { planId },
  )
  assert.throws(
    () => validateCheckoutOrderRequest('invalid', 'checkout-attempt-123456'),
    /valid membership plan/,
  )
  assert.throws(
    () => validateCheckoutOrderRequest(planId, 'short'),
    /valid checkout attempt key/,
  )
  assert.throws(
    () => mapCheckoutOrderResponse({
      ...response,
      data: { order: { ...response.data.order, amount: 0 } },
    }),
    /Invalid checkout order response/,
  )
  assert.throws(
    () => mapCheckoutOrderResponse({
      ...response,
      data: { order: { ...response.data.order, currency: 'USD' } },
    }),
    /Invalid checkout order response/,
  )
})

test('checkout order creation failures are surfaced for the page to handle', async () => {
  const failure = Object.assign(
    new Error('order service unavailable'),
    { statusCode: 503 },
  )
  const service = createCheckoutService({
    client: {
      post: async () => {
        throw failure
      },
    },
    csrfRequest: (makeRequest) => makeRequest('csrf-token'),
    idempotencyKeyFactory: () => 'checkout-attempt-123456',
  })

  await assert.rejects(
    service.createOrderAttempt(planId).submit(),
    (error) => error === failure,
  )
})

test('repeated submission shares one in-flight request and retry keeps the same key', async () => {
  let requestCount = 0
  let resolveFirstRequest
  const idempotencyKeys = []
  const service = createCheckoutService({
    client: {
      post: (...args) => {
        requestCount += 1
        idempotencyKeys.push(args[2].headers['Idempotency-Key'])

        if (requestCount === 1) {
          return new Promise((resolve) => {
            resolveFirstRequest = resolve
          })
        }

        return Promise.resolve(response)
      },
    },
    csrfRequest: (makeRequest) => makeRequest('csrf-token'),
    idempotencyKeyFactory: () => 'checkout-attempt-123456',
  })
  const attempt = service.createOrderAttempt(planId)
  const firstSubmission = attempt.submit()
  const duplicateSubmission = attempt.submit()

  assert.equal(firstSubmission, duplicateSubmission)
  await Promise.resolve()
  assert.equal(requestCount, 1)

  resolveFirstRequest(response)
  await Promise.all([firstSubmission, duplicateSubmission])
  await attempt.submit()

  assert.equal(requestCount, 2)
  assert.deepEqual(idempotencyKeys, [
    'checkout-attempt-123456',
    'checkout-attempt-123456',
  ])
})

test('maps unavailable service, expired session, forbidden, conflict, and validation errors', () => {
  assert.match(
    getCheckoutOrderErrorMessage({ statusCode: 503 }),
    /temporarily unavailable/i,
  )
  assert.match(
    getCheckoutOrderErrorMessage({ statusCode: 401 }),
    /session has expired/i,
  )
  assert.match(
    getCheckoutOrderErrorMessage({ statusCode: 403 }),
    /member account/i,
  )
  assert.match(
    getCheckoutOrderErrorMessage({ statusCode: 409 }),
    /new order attempt/i,
  )
  assert.match(
    getCheckoutOrderErrorMessage({ statusCode: 400 }),
    /could not be validated/i,
  )
  assert.match(
    getCheckoutOrderErrorMessage({ statusCode: 422 }),
    /cannot currently be charged/i,
  )
  assert.match(
    getCheckoutOrderErrorMessage({}),
    /could not confirm whether the order was created/i,
  )
})

test('verification sends only Razorpay callback fields through CSRF and maps confirmed activation', async () => {
  const paymentDetails = {
    razorpay_order_id: 'order_abc123',
    razorpay_payment_id: 'pay_def456',
    razorpay_signature: 'a'.repeat(64),
    amount: 99900,
    status: 'captured',
  }
  const requests = []
  const service = createCheckoutService({
    client: {
      post: async (...args) => {
        requests.push(args)
        return {
          success: true,
          data: {
            membership: {
              id: '507f1f77bcf86cd799439011',
              status: 'active',
            },
            payment: { status: 'completed' },
            invoice: { invoiceNumber: 'FZ-2026-ABCDEF123456' },
            replayed: false,
            secret: 'must-not-be-mapped',
          },
        }
      },
    },
    csrfRequest: (makeRequest) => makeRequest('csrf-token'),
  })

  const result = await service.verifyPayment(paymentDetails)

  assert.equal(CHECKOUT_PAYMENT_VERIFICATION_API_PATH, '/checkout/verify')
  assert.deepEqual(requests[0], [
    CHECKOUT_PAYMENT_VERIFICATION_API_PATH,
    {
      razorpay_order_id: paymentDetails.razorpay_order_id,
      razorpay_payment_id: paymentDetails.razorpay_payment_id,
      razorpay_signature: paymentDetails.razorpay_signature,
    },
    { headers: { 'X-CSRF-Token': 'csrf-token' } },
  ])
  assert.deepEqual(result, {
    membership: {
      id: '507f1f77bcf86cd799439011',
      status: 'active',
    },
    payment: { status: 'completed' },
    invoice: { invoiceNumber: 'FZ-2026-ABCDEF123456' },
    replayed: false,
  })
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('verification rejects invalid callback data and unconfirmed server responses', async () => {
  assert.throws(
    () => validatePaymentVerificationRequest({
      razorpay_order_id: 'order_abc123',
      razorpay_payment_id: 'pay_def456',
      razorpay_signature: 'short',
    }),
    /Invalid Razorpay payment details/,
  )

  assert.throws(
    () => mapPaymentVerificationResponse({
      success: true,
      data: {
        membership: {
          id: '507f1f77bcf86cd799439011',
          status: 'pending',
        },
        payment: { status: 'pending' },
        replayed: false,
      },
    }),
    /Payment verification was not confirmed/,
  )

  const service = createCheckoutService({
    client: {
      post: async () => ({
        success: true,
        data: {
          membership: {
            id: '507f1f77bcf86cd799439011',
            status: 'active',
          },
          payment: { status: 'failed' },
          replayed: false,
        },
      }),
    },
    csrfRequest: (makeRequest) => makeRequest('csrf-token'),
  })

  await assert.rejects(
    service.verifyPayment({
      razorpay_order_id: 'order_abc123',
      razorpay_payment_id: 'pay_def456',
      razorpay_signature: 'a'.repeat(64),
    }),
    /Payment verification was not confirmed/,
  )
})

test('uncertain verification outcomes remain safely retryable, while invalid signatures do not', () => {
  assert.equal(canRetryPaymentVerification({}), true)
  assert.equal(canRetryPaymentVerification({ statusCode: 503 }), true)
  assert.equal(canRetryPaymentVerification({ statusCode: 409 }), true)
  assert.equal(canRetryPaymentVerification({ statusCode: 400 }), false)
  assert.match(
    getPaymentVerificationErrorMessage({ statusCode: 503 }),
    /status could not be confirmed/i,
  )
  assert.match(
    getPaymentVerificationErrorMessage({ statusCode: 400 }),
    /details were rejected/i,
  )
})
