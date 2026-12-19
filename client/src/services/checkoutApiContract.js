export const CHECKOUT_ORDER_API_PATH = '/checkout/orders'
export const CHECKOUT_PAYMENT_VERIFICATION_API_PATH = '/checkout/verify'

const planIdPattern = /^[a-f\d]{24}$/i
const idempotencyKeyPattern = /^[A-Za-z0-9_-]{16,128}$/
const orderIdPattern = /^order_[A-Za-z0-9]{1,64}$/
const paymentIdPattern = /^pay_[A-Za-z0-9]{1,64}$/
const signaturePattern = /^[a-f\d]{64}$/i
const publicKeyIdPattern = /^rzp_(?:test|live)_[A-Za-z0-9_-]{1,128}$/

const requireObject = (value, message) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

export const validateCheckoutOrderRequest = (planId, idempotencyKey) => {
  if (typeof planId !== 'string' || !planIdPattern.test(planId)) {
    throw new Error('A valid membership plan is required.')
  }

  if (
    typeof idempotencyKey !== 'string'
    || !idempotencyKeyPattern.test(idempotencyKey)
  ) {
    throw new Error('A valid checkout attempt key is required.')
  }

  return { planId }
}

export const mapCheckoutOrderResponse = (response) => {
  const envelope = requireObject(
    response,
    'Invalid checkout order response.',
  )

  if (envelope.success !== true) {
    throw new Error(envelope.message || 'Invalid checkout order response.')
  }

  const data = requireObject(
    envelope.data,
    'Invalid checkout order response.',
  )
  const order = requireObject(
    data.order,
    'Invalid checkout order response.',
  )

  if (
    typeof order.id !== 'string'
    || !orderIdPattern.test(order.id)
    || !Number.isSafeInteger(order.amount)
    || order.amount <= 0
    || order.currency !== 'INR'
    || typeof order.keyId !== 'string'
    || !publicKeyIdPattern.test(order.keyId)
  ) {
    throw new Error('Invalid checkout order response.')
  }

  return {
    order: {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: order.keyId,
    },
  }
}

export const validatePaymentVerificationRequest = (paymentDetails) => {
  const details = requireObject(
    paymentDetails,
    'Invalid Razorpay payment details.',
  )

  if (
    typeof details.razorpay_order_id !== 'string'
    || !orderIdPattern.test(details.razorpay_order_id)
    || typeof details.razorpay_payment_id !== 'string'
    || !paymentIdPattern.test(details.razorpay_payment_id)
    || typeof details.razorpay_signature !== 'string'
    || !signaturePattern.test(details.razorpay_signature)
  ) {
    throw new Error('Invalid Razorpay payment details.')
  }

  return {
    razorpay_order_id: details.razorpay_order_id,
    razorpay_payment_id: details.razorpay_payment_id,
    razorpay_signature: details.razorpay_signature,
  }
}

export const mapPaymentVerificationResponse = (response) => {
  const envelope = requireObject(
    response,
    'Payment verification response was invalid.',
  )

  if (envelope.success !== true) {
    throw new Error('Payment verification was not confirmed.')
  }

  const data = requireObject(
    envelope.data,
    'Payment verification response was invalid.',
  )
  const membership = requireObject(
    data.membership,
    'Payment verification response was invalid.',
  )
  const payment = requireObject(
    data.payment,
    'Payment verification response was invalid.',
  )
  if (
    typeof membership.id !== 'string'
    || !/^[a-f\d]{24}$/i.test(membership.id)
    || membership.status !== 'active'
    || payment.status !== 'completed'
    || typeof data.replayed !== 'boolean'
  ) {
    throw new Error('Payment verification was not confirmed.')
  }

  const invoice = requireObject(
    data.invoice,
    'Payment verification response was invalid.',
  )
  if (
    typeof invoice.invoiceNumber !== 'string'
    || !/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(invoice.invoiceNumber)
  ) {
    throw new Error('Payment verification response was invalid.')
  }

  return {
    membership: {
      id: membership.id,
      status: 'active',
    },
    payment: {
      status: 'completed',
    },
    invoice: {
      invoiceNumber: invoice.invoiceNumber,
    },
    replayed: data.replayed,
  }
}

export const isBlockedCheckout = (error) =>
  error?.statusCode === 409 && (
    error.message === 'You already have this membership for the selected period.'
    || error.message === 'Payment captured. Contact the gym for reconciliation. Do not pay again.'
  )

export const getCheckoutOrderErrorMessage = (error) => {
  if (isBlockedCheckout(error)) return error.message
  switch (error?.statusCode) {
    case 400:
      return 'The checkout request could not be validated. Reload the selected plan and try again.'
    case 401:
      return 'Your session has expired. Sign in again before creating an order.'
    case 403:
      return 'This account cannot create membership orders. Sign in with a member account and try again.'
    case 409:
      return 'This checkout attempt could not be reused. Start a new order attempt to continue.'
    case 422:
      return 'The selected plan cannot currently be charged. Contact the gym before proceeding.'
    case 503:
      return 'Order creation is temporarily unavailable. You can retry this same attempt safely.'
    default:
      if (!error?.statusCode || error.statusCode >= 500) {
        return 'We could not confirm whether the order was created. Retry this same attempt to safely retrieve it.'
      }

      return 'The checkout order could not be created. Please try again later.'
  }
}

export const getPaymentVerificationErrorMessage = (error) => {
  if (isBlockedCheckout(error)) return error.message
  switch (error?.statusCode) {
    case 400:
      return 'Payment details were rejected. Your membership has not been activated. Contact support if you believe you were charged.'
    case 401:
      return 'Your session expired before verification completed. The payment status is not confirmed.'
    case 403:
      return 'Payment verification was not authorized. The payment status is not confirmed.'
    case 404:
      return 'The server could not find this checkout order. Contact support if you believe you were charged.'
    case 409:
      return 'The payment is not confirmed yet. Retry verification later; do not start another payment.'
    default:
      return 'The payment status could not be confirmed. Retry verification safely; do not start another payment.'
  }
}

export const canRetryPaymentVerification = (error) =>
  !error?.statusCode
  || error.statusCode === 401
  || error.statusCode === 403
  || (error.statusCode === 409 && !isBlockedCheckout(error))
  || error.statusCode >= 500
