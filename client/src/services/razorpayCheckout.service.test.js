import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createRazorpayCheckoutOptions,
  createRazorpaySdkLoader,
  launchRazorpayCheckout,
} from './razorpayCheckout.service.js'

const createFakeDocument = () => {
  const scripts = []
  const head = {
    appendChild(script) {
      script.parentNode = head
      scripts.push(script)
    },
    removeChild(script) {
      const index = scripts.indexOf(script)

      if (index >= 0) {
        scripts.splice(index, 1)
      }

      script.parentNode = null
    },
  }
  const documentObject = {
    head,
    scripts,
    createElement() {
      const listeners = new Map()

      return {
        dataset: {},
        listeners,
        addEventListener(name, callback) {
          listeners.set(name, callback)
        },
        removeEventListener(name) {
          listeners.delete(name)
        },
        dispatch(name) {
          listeners.get(name)?.()
        },
      }
    },
    getElementById(id) {
      return scripts.find((script) => script.id === id) ?? null
    },
    querySelector(selector) {
      return selector.includes('checkout.razorpay.com')
        ? scripts.find((script) =>
          script.src === 'https://checkout.razorpay.com/v1/checkout.js'
        ) ?? null
        : null
    },
  }

  return documentObject
}

test('SDK loader reuses one official script request and resolves the SDK once loaded', async () => {
  const windowObject = {}
  const documentObject = createFakeDocument()
  const loadSdk = createRazorpaySdkLoader({
    documentObject,
    windowObject,
  })

  const firstLoad = loadSdk()
  const duplicateLoad = loadSdk()

  assert.equal(firstLoad, duplicateLoad)
  assert.equal(documentObject.scripts.length, 1)
  assert.equal(
    documentObject.scripts[0].src,
    'https://checkout.razorpay.com/v1/checkout.js',
  )
  assert.equal(documentObject.scripts[0].async, true)

  const Razorpay = function Razorpay() {}
  windowObject.Razorpay = Razorpay
  documentObject.scripts[0].dispatch('load')

  assert.equal(await firstLoad, Razorpay)
  assert.equal(await loadSdk(), Razorpay)
  assert.equal(documentObject.scripts.length, 1)
})

test('SDK loader rejects blocked scripts, cleans up and allows an explicit retry', async () => {
  const windowObject = {}
  const documentObject = createFakeDocument()
  const loadSdk = createRazorpaySdkLoader({
    documentObject,
    windowObject,
    timeoutMs: 100,
  })

  const blockedLoad = loadSdk()
  documentObject.scripts[0].dispatch('error')

  await assert.rejects(blockedLoad, /could not be loaded/)
  assert.equal(documentObject.scripts.length, 0)

  const retryLoad = loadSdk()
  assert.equal(documentObject.scripts.length, 1)
  documentObject.scripts[0].dispatch('error')
  await assert.rejects(retryLoad, /could not be loaded/)
})

test('SDK loader fails safely when browser script APIs are unavailable', async () => {
  const loadSdk = createRazorpaySdkLoader({
    documentObject: null,
    windowObject: {},
  })

  await assert.rejects(loadSdk(), /unavailable in this browser/)
})

test('checkout options use only the server order and prefill available account details', () => {
  const callbackData = {
    razorpay_order_id: 'order_server123',
    razorpay_payment_id: 'pay_callback456',
    razorpay_signature: 'a'.repeat(64),
  }
  let receivedCallback
  const onSuccess = (data) => {
    receivedCallback = data
  }
  const options = createRazorpayCheckoutOptions({
    order: {
      id: 'order_server123',
      amount: 12550,
      currency: 'INR',
    },
    keyId: 'rzp_test_public_key',
    user: {
      name: 'Member Name',
      email: 'member@example.test',
      phone: '+911234567890',
    },
    planName: 'Strength Plan',
    onSuccess,
    onDismiss() {},
  })

  assert.equal(options.key, 'rzp_test_public_key')
  assert.equal(options.order_id, 'order_server123')
  assert.equal(options.amount, 12550)
  assert.equal(options.currency, 'INR')
  assert.deepEqual(options.prefill, {
    name: 'Member Name',
    email: 'member@example.test',
    contact: '+911234567890',
  })
  assert.equal('price' in options, false)
  assert.equal('key_secret' in options, false)

  options.handler(callbackData)
  assert.equal(receivedCallback, callbackData)
})

test('launcher wires success, failure and dismiss callbacks without fabricating a payment result', () => {
  const events = []
  let receivedOptions
  class FakeRazorpay {
    constructor(options) {
      receivedOptions = options
    }

    on(name, callback) {
      events.push({ name, callback })
    }

    open() {
      events.push({ name: 'open' })
    }
  }

  const onSuccess = () => {}
  const onFailure = () => {}
  const onDismiss = () => {}
  const checkout = launchRazorpayCheckout({
    Razorpay: FakeRazorpay,
    order: {
      id: 'order_server123',
      amount: 12550,
      currency: 'INR',
    },
    keyId: 'rzp_test_public_key',
    user: {},
    planName: 'Strength Plan',
    onSuccess,
    onFailure,
    onDismiss,
  })

  assert.ok(checkout instanceof FakeRazorpay)
  assert.equal(receivedOptions.handler, onSuccess)
  assert.equal(receivedOptions.modal.ondismiss, onDismiss)
  assert.deepEqual(events.map((event) => event.name), [
    'payment.failed',
    'open',
  ])
  assert.throws(
    () => launchRazorpayCheckout({
      Razorpay: null,
      order: {},
      keyId: '',
      user: {},
      onSuccess,
      onDismiss,
    }),
    /unavailable in this browser/,
  )
})
