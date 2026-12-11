import apiClient from './apiClient.js'
import { withCsrf } from './csrf.service.js'
import {
  CHECKOUT_ORDER_API_PATH,
  CHECKOUT_PAYMENT_VERIFICATION_API_PATH,
  mapCheckoutOrderResponse,
  mapPaymentVerificationResponse,
  validatePaymentVerificationRequest,
  validateCheckoutOrderRequest,
} from './checkoutApiContract.js'

export const generateCheckoutIdempotencyKey = () => {
  const randomUUID = globalThis.crypto?.randomUUID

  if (typeof randomUUID !== 'function') {
    throw new Error('Secure checkout attempts are not supported in this browser.')
  }

  return randomUUID.call(globalThis.crypto)
}

export const createCheckoutService = ({
  client = apiClient,
  csrfRequest = withCsrf,
  idempotencyKeyFactory = generateCheckoutIdempotencyKey,
} = {}) => ({
  createOrderAttempt(planId) {
    const idempotencyKey = idempotencyKeyFactory()
    const requestBody = validateCheckoutOrderRequest(
      planId,
      idempotencyKey,
    )
    let inFlightRequest = null

    return {
      submit() {
        if (inFlightRequest) {
          return inFlightRequest
        }

        inFlightRequest = Promise.resolve()
          .then(() =>
            csrfRequest((csrfToken) =>
              client.post(
                CHECKOUT_ORDER_API_PATH,
                requestBody,
                {
                  headers: {
                    'X-CSRF-Token': csrfToken,
                    'Idempotency-Key': idempotencyKey,
                  },
                },
              ),
            ),
          )
          .then(mapCheckoutOrderResponse)
          .finally(() => {
            inFlightRequest = null
          })

        return inFlightRequest
      },
    }
  },
  verifyPayment(paymentDetails) {
    const requestBody = validatePaymentVerificationRequest(paymentDetails)

    return csrfRequest((csrfToken) =>
      client.post(
        CHECKOUT_PAYMENT_VERIFICATION_API_PATH,
        requestBody,
        {
          headers: { 'X-CSRF-Token': csrfToken },
        },
      ),
    ).then(mapPaymentVerificationResponse)
  },
})

const checkoutService = createCheckoutService()

export const createCheckoutOrderAttempt = (planId) =>
  checkoutService.createOrderAttempt(planId)

export const verifyCheckoutPayment = (paymentDetails) =>
  checkoutService.verifyPayment(paymentDetails)
