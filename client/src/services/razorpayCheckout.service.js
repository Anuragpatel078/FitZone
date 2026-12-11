const RAZORPAY_CHECKOUT_SDK_URL =
  'https://checkout.razorpay.com/v1/checkout.js'
const RAZORPAY_CHECKOUT_SCRIPT_ID = 'fitzone-razorpay-checkout-sdk'
const SDK_LOAD_TIMEOUT_MS = 15_000
const publicKeyIdPattern = /^rzp_(?:test|live)_[A-Za-z0-9_-]{1,128}$/

export const createRazorpaySdkLoader = ({
  documentObject = globalThis.document,
  windowObject = globalThis,
  timeoutMs = SDK_LOAD_TIMEOUT_MS,
} = {}) => {
  let loadPromise = null

  return () => {
    if (typeof windowObject.Razorpay === 'function') {
      return Promise.resolve(windowObject.Razorpay)
    }

    if (loadPromise) {
      return loadPromise
    }

    if (!documentObject?.head || typeof documentObject.createElement !== 'function') {
      return Promise.reject(
        new Error('Razorpay Checkout is unavailable in this browser.'),
      )
    }

    let script =
      documentObject.getElementById?.(RAZORPAY_CHECKOUT_SCRIPT_ID)
      ?? documentObject.querySelector?.(
        `script[src="${RAZORPAY_CHECKOUT_SDK_URL}"]`,
      )
    const managedScript = !script

    if (managedScript) {
      script = documentObject.createElement('script')
      script.id = RAZORPAY_CHECKOUT_SCRIPT_ID
      script.src = RAZORPAY_CHECKOUT_SDK_URL
      script.async = true
      script.dataset.fitzoneManaged = 'true'
    }

    loadPromise = new Promise((resolve, reject) => {
      let timeoutId
      let settled = false

      const cleanup = () => {
        clearTimeout(timeoutId)
        script.removeEventListener('load', onLoad)
        script.removeEventListener('error', onError)
      }

      const finish = (error) => {
        if (settled) {
          return
        }

        settled = true
        cleanup()

        if (error) {
          reject(error)
          return
        }

        script.dataset.fitzoneLoaded = 'true'
        resolve(windowObject.Razorpay)
      }

      const onLoad = () => {
        if (typeof windowObject.Razorpay !== 'function') {
          finish(
            new Error('Razorpay Checkout did not initialize correctly.'),
          )
          return
        }

        finish()
      }
      const onError = () =>
        finish(new Error('Razorpay Checkout could not be loaded.'))

      script.addEventListener('load', onLoad, { once: true })
      script.addEventListener('error', onError, { once: true })
      timeoutId = setTimeout(
        () => finish(new Error('Razorpay Checkout loading timed out.')),
        timeoutMs,
      )

      if (managedScript) {
        documentObject.head.appendChild(script)
      }
    }).catch((error) => {
      loadPromise = null

      if (
        script.dataset?.fitzoneManaged === 'true'
        && script.parentNode
      ) {
        script.parentNode.removeChild(script)
      }

      throw error
    })

    return loadPromise
  }
}

const defaultSdkLoader = createRazorpaySdkLoader()

export const loadRazorpayCheckout = () => defaultSdkLoader()

export const createRazorpayCheckoutOptions = ({
  order,
  keyId,
  user,
  planName,
  onSuccess,
  onDismiss,
}) => {
  if (
    !order
    || typeof order.id !== 'string'
    || !/^order_[A-Za-z0-9]{1,64}$/.test(order.id)
    || !Number.isSafeInteger(order.amount)
    || order.amount <= 0
    || order.currency !== 'INR'
    || typeof keyId !== 'string'
    || !publicKeyIdPattern.test(keyId)
    || typeof onSuccess !== 'function'
    || typeof onDismiss !== 'function'
  ) {
    throw new Error('A valid server checkout order is required.')
  }

  const prefill = {}

  if (typeof user?.name === 'string' && user.name.trim()) {
    prefill.name = user.name.trim()
  }

  if (typeof user?.email === 'string' && user.email.trim()) {
    prefill.email = user.email.trim()
  }

  if (typeof user?.phone === 'string' && user.phone.trim()) {
    prefill.contact = user.phone.trim()
  }

  return {
    key: keyId,
    amount: order.amount,
    currency: order.currency,
    name: 'FITZONE',
    description: `${planName || 'Membership'} membership`,
    order_id: order.id,
    prefill,
    handler: onSuccess,
    modal: { ondismiss: onDismiss },
    theme: { color: '#C8F31D' },
  }
}

export const launchRazorpayCheckout = ({
  Razorpay = globalThis.Razorpay,
  onFailure,
  ...optionsInput
}) => {
  if (typeof Razorpay !== 'function') {
    throw new Error('Razorpay Checkout is unavailable in this browser.')
  }

  const options = createRazorpayCheckoutOptions(optionsInput)
  const checkout = new Razorpay(options)

  if (typeof checkout.on !== 'function' || typeof checkout.open !== 'function') {
    throw new Error('Razorpay Checkout could not be initialized.')
  }

  if (typeof onFailure === 'function') {
    checkout.on('payment.failed', onFailure)
  }

  checkout.open()
  return checkout
}
