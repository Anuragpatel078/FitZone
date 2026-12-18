import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildInvoiceApiPath,
  mapInvoiceResponse,
} from './invoiceApiContract.js'
import { createInvoiceService } from './invoice.service.js'

const invoice = {
  invoiceNumber: 'FZ-2026-AAAAAAAAAAA1',
  paymentReference: 'pay_verified123',
  status: 'paid',
  currency: 'INR',
  amount: 1250,
  discount: 0,
  tax: 0,
  total: 1250,
  lines: [{
    description: 'Monthly membership',
    quantity: 1,
    amount: 1250,
    discount: 0,
    tax: 0,
    total: 1250,
  }],
  billingSnapshot: {
    billedTo: {
      name: 'Jordan Member',
      email: 'jordan@example.test',
      phone: null,
    },
    billedBy: {
      gymName: 'FITZONE Central',
      email: 'billing@gym.example.test',
      phone: null,
      address: {
        line1: '12 Fitness Road',
        line2: null,
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
        country: 'India',
      },
    },
    membership: {
      planName: 'Monthly',
      startDate: '2026-12-18T09:00:00.000Z',
      endDate: '2027-01-17T09:00:00.000Z',
    },
    taxTreatment: 'not_configured',
  },
  issuedAt: '2026-12-18T10:00:00.000Z',
  internalId: 'must-not-be-mapped',
}

test('invoice endpoint encodes only valid invoice numbers', () => {
  assert.equal(
    buildInvoiceApiPath(invoice.invoiceNumber),
    `/invoices/${invoice.invoiceNumber}`,
  )
  assert.throws(() => buildInvoiceApiPath('../admin'), /valid invoice number/)
})

test('invoice mapper returns the immutable printable data without internal IDs', () => {
  const mapped = mapInvoiceResponse({
    success: true,
    data: { invoice },
  })

  assert.equal(mapped.invoiceNumber, invoice.invoiceNumber)
  assert.equal(mapped.paymentReference, invoice.paymentReference)
  assert.equal(mapped.billingSnapshot.billedBy.address.city, 'Pune')
  assert.equal(mapped.billingSnapshot.taxTreatment, 'not_configured')
  assert.equal(Object.hasOwn(mapped, 'internalId'), false)
  assert.equal(Object.hasOwn(mapped, 'payment'), false)
})

test('invoice mapper rejects unpaid status and inconsistent totals', () => {
  assert.throws(
    () => mapInvoiceResponse({
      success: true,
      data: { invoice: { ...invoice, status: 'pending' } },
    }),
    /Invoice details are invalid/,
  )
  assert.throws(
    () => mapInvoiceResponse({
      success: true,
      data: { invoice: { ...invoice, total: 100 } },
    }),
    /Invoice details are invalid/,
  )
})

test('invoice service requests the authenticated detail endpoint and maps it', async () => {
  const requests = []
  const service = createInvoiceService({
    client: {
      get: async (...args) => {
        requests.push(args)
        return { success: true, data: { invoice } }
      },
    },
  })
  const result = await service.getInvoice(invoice.invoiceNumber, {
    signal: 'abort-signal',
  })

  assert.equal(result.invoiceNumber, invoice.invoiceNumber)
  assert.deepEqual(requests, [[
    `/invoices/${invoice.invoiceNumber}`,
    { signal: 'abort-signal' },
  ]])
})
