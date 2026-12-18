const INVOICE_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9-]{0,31}$/i
const PAYMENT_REFERENCE_PATTERN = /^pay_[A-Za-z0-9]{1,64}$/

const requireObject = (value, message) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

const requireText = (value, message) => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(message)
  }

  return value.trim()
}

const requireAmount = (value, message) => {
  if (
    typeof value !== 'number'
    || !Number.isFinite(value)
    || value < 0
  ) {
    throw new Error(message)
  }

  return value
}

const requireTimestamp = (value, message) => {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new Error(message)
  }

  return value
}

const mapAddress = (rawAddress, message) => {
  const address = requireObject(rawAddress, message)

  return {
    line1: requireText(address.line1, message),
    line2: address.line2 === null
      ? null
      : requireText(address.line2, message),
    city: requireText(address.city, message),
    state: requireText(address.state, message),
    postalCode: requireText(address.postalCode, message),
    country: requireText(address.country, message),
  }
}

export const INVOICE_API_PATH = '/invoices'

export const buildInvoiceApiPath = (invoiceNumber) => {
  if (
    typeof invoiceNumber !== 'string'
    || !INVOICE_NUMBER_PATTERN.test(invoiceNumber)
  ) {
    throw new Error('Choose a valid invoice number.')
  }

  return `${INVOICE_API_PATH}/${encodeURIComponent(invoiceNumber)}`
}

export const mapInvoiceResponse = (response) => {
  const envelope = requireObject(response, 'Invoice response was invalid.')

  if (envelope.success !== true) {
    throw new Error(envelope.message || 'Invoice could not be loaded.')
  }

  const data = requireObject(envelope.data, 'Invoice response was invalid.')
  const rawInvoice = requireObject(data.invoice, 'Invoice response was invalid.')
  const message = 'Invoice details are invalid.'

  if (
    !INVOICE_NUMBER_PATTERN.test(rawInvoice.invoiceNumber)
    || !PAYMENT_REFERENCE_PATTERN.test(rawInvoice.paymentReference)
    || rawInvoice.status !== 'paid'
    || typeof rawInvoice.currency !== 'string'
    || !/^[A-Z]{3}$/.test(rawInvoice.currency)
    || rawInvoice.billingSnapshot?.taxTreatment !== 'not_configured'
    || !Array.isArray(rawInvoice.lines)
    || rawInvoice.lines.length === 0
  ) {
    throw new Error(message)
  }

  const amount = requireAmount(rawInvoice.amount, message)
  const discount = requireAmount(rawInvoice.discount, message)
  const tax = requireAmount(rawInvoice.tax, message)
  const total = requireAmount(rawInvoice.total, message)

  if (Math.round((amount - discount + tax) * 100) / 100 !== total) {
    throw new Error(message)
  }

  const billedTo = requireObject(
    rawInvoice.billingSnapshot.billedTo,
    message,
  )
  const billedBy = requireObject(
    rawInvoice.billingSnapshot.billedBy,
    message,
  )
  const membership = requireObject(
    rawInvoice.billingSnapshot.membership,
    message,
  )

  return {
    invoiceNumber: rawInvoice.invoiceNumber,
    paymentReference: rawInvoice.paymentReference,
    status: 'paid',
    currency: rawInvoice.currency,
    amount,
    discount,
    tax,
    total,
    lines: rawInvoice.lines.map((rawLine) => {
      const line = requireObject(rawLine, message)
      const lineAmount = requireAmount(line.amount, message)
      const lineDiscount = requireAmount(line.discount, message)
      const lineTax = requireAmount(line.tax, message)
      const lineTotal = requireAmount(line.total, message)

      if (
        !Number.isSafeInteger(line.quantity)
        || line.quantity < 1
        || Math.round((lineAmount - lineDiscount + lineTax) * 100) / 100
          !== lineTotal
      ) {
        throw new Error(message)
      }

      return {
        description: requireText(line.description, message),
        quantity: line.quantity,
        amount: lineAmount,
        discount: lineDiscount,
        tax: lineTax,
        total: lineTotal,
      }
    }),
    billingSnapshot: {
      billedTo: {
        name: requireText(billedTo.name, message),
        email: requireText(billedTo.email, message),
        phone: billedTo.phone === null
          ? null
          : requireText(billedTo.phone, message),
      },
      billedBy: {
        gymName: requireText(billedBy.gymName, message),
        email: billedBy.email === null
          ? null
          : requireText(billedBy.email, message),
        phone: billedBy.phone === null
          ? null
          : requireText(billedBy.phone, message),
        address: mapAddress(billedBy.address, message),
      },
      membership: {
        planName: requireText(membership.planName, message),
        startDate: requireTimestamp(membership.startDate, message),
        endDate: requireTimestamp(membership.endDate, message),
      },
      taxTreatment: 'not_configured',
    },
    issuedAt: requireTimestamp(rawInvoice.issuedAt, message),
  }
}
