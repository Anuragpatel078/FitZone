import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import useAuth from '../../context/useAuth'
import { getInvoice } from '../../services/invoice.service'
import { ROUTES } from '../../routes/routeConfig'
import './InvoicePage.css'

const formatCurrency = (amount, currency) => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toFixed(2)}`
  }
}

const formatDate = (value) => new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'UTC',
}).format(new Date(value))

function InvoicePage() {
  const { invoiceNumber } = useParams()
  const { user } = useAuth()
  const [request, setRequest] = useState({
    invoiceNumber: null,
    status: 'loading',
    invoice: null,
    error: null,
  })

  useEffect(() => {
    const controller = new AbortController()

    getInvoice(invoiceNumber, { signal: controller.signal })
      .then((invoice) => {
        setRequest({
          invoiceNumber,
          status: 'success',
          invoice,
          error: null,
        })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setRequest({
            invoiceNumber,
            status: 'error',
            invoice: null,
            error,
          })
        }
      })

    return () => controller.abort()
  }, [invoiceNumber])

  const currentRequest = request.invoiceNumber === invoiceNumber
    ? request
    : { status: 'loading', invoice: null, error: null }
  const dashboardPath = user?.role === 'owner'
    ? ROUTES.ownerMemberships
    : ROUTES.memberDashboard

  return (
    <main className="invoice-page">
      <header className="invoice-page__toolbar">
        <Link to={dashboardPath} className="invoice-page__back">
          Back to FITZONE
        </Link>
        {currentRequest.status === 'success' ? (
          <button
            type="button"
            className="invoice-page__print"
            onClick={() => window.print()}
          >
            Print / save as PDF
          </button>
        ) : null}
      </header>

      {currentRequest.status === 'loading' ? (
        <p className="invoice-page__state" role="status">Loading invoice...</p>
      ) : null}

      {currentRequest.status === 'error' ? (
        <section className="invoice-page__state" role="alert">
          <h1>Invoice unavailable</h1>
          <p>
            {currentRequest.error?.statusCode === 404
              ? 'This invoice is not available to this account.'
              : currentRequest.error?.statusCode === 409
                ? 'This older invoice does not have a printable billing snapshot. Contact the gym for a copy.'
                : 'We could not load this invoice. Try again later.'}
          </p>
        </section>
      ) : null}

      {currentRequest.status === 'success' ? (
        <article className="invoice-document">
          <header className="invoice-document__header">
            <div>
              <span className="invoice-document__eyebrow">FITZONE · PAYMENT RECEIPT</span>
              <h1>Invoice</h1>
            </div>
            <dl className="invoice-document__metadata">
              <div>
                <dt>Invoice number</dt>
                <dd>{currentRequest.invoice.invoiceNumber}</dd>
              </div>
              <div>
                <dt>Issued</dt>
                <dd>{formatDate(currentRequest.invoice.issuedAt)}</dd>
              </div>
              <div>
                <dt>Payment reference</dt>
                <dd>{currentRequest.invoice.paymentReference}</dd>
              </div>
            </dl>
          </header>

          <div className="invoice-document__parties">
            <section>
              <h2>Billed to</h2>
              <strong>{currentRequest.invoice.billingSnapshot.billedTo.name}</strong>
              <span>{currentRequest.invoice.billingSnapshot.billedTo.email}</span>
              {currentRequest.invoice.billingSnapshot.billedTo.phone ? (
                <span>{currentRequest.invoice.billingSnapshot.billedTo.phone}</span>
              ) : null}
            </section>
            <section>
              <h2>Gym</h2>
              <strong>{currentRequest.invoice.billingSnapshot.billedBy.gymName}</strong>
              {currentRequest.invoice.billingSnapshot.billedBy.email ? (
                <span>{currentRequest.invoice.billingSnapshot.billedBy.email}</span>
              ) : null}
              {currentRequest.invoice.billingSnapshot.billedBy.phone ? (
                <span>{currentRequest.invoice.billingSnapshot.billedBy.phone}</span>
              ) : null}
              <span>{currentRequest.invoice.billingSnapshot.billedBy.address.line1}</span>
              {currentRequest.invoice.billingSnapshot.billedBy.address.line2 ? (
                <span>{currentRequest.invoice.billingSnapshot.billedBy.address.line2}</span>
              ) : null}
              <span>
                {currentRequest.invoice.billingSnapshot.billedBy.address.city},{' '}
                {currentRequest.invoice.billingSnapshot.billedBy.address.state}{' '}
                {currentRequest.invoice.billingSnapshot.billedBy.address.postalCode}
              </span>
              <span>{currentRequest.invoice.billingSnapshot.billedBy.address.country}</span>
            </section>
          </div>

          <section className="invoice-document__membership">
            <h2>Membership</h2>
            <p>{currentRequest.invoice.billingSnapshot.membership.planName}</p>
            <span>
              {formatDate(currentRequest.invoice.billingSnapshot.membership.startDate)}
              {' — '}
              {formatDate(currentRequest.invoice.billingSnapshot.membership.endDate)}
            </span>
          </section>

          <table className="invoice-document__lines">
            <thead>
              <tr>
                <th scope="col">Description</th>
                <th scope="col">Qty</th>
                <th scope="col">Amount</th>
                <th scope="col">Discount</th>
                <th scope="col">Tax</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {currentRequest.invoice.lines.map((line, index) => (
                <tr key={`${line.description}-${index}`}>
                  <td>{line.description}</td>
                  <td>{line.quantity}</td>
                  <td>{formatCurrency(line.amount, currentRequest.invoice.currency)}</td>
                  <td>{formatCurrency(line.discount, currentRequest.invoice.currency)}</td>
                  <td>{formatCurrency(line.tax, currentRequest.invoice.currency)}</td>
                  <td>{formatCurrency(line.total, currentRequest.invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="invoice-document__totals">
            <div>
              <dt>Amount</dt>
              <dd>{formatCurrency(currentRequest.invoice.amount, currentRequest.invoice.currency)}</dd>
            </div>
            <div>
              <dt>Discount</dt>
              <dd>{formatCurrency(currentRequest.invoice.discount, currentRequest.invoice.currency)}</dd>
            </div>
            <div>
              <dt>Tax</dt>
              <dd>{formatCurrency(currentRequest.invoice.tax, currentRequest.invoice.currency)}</dd>
            </div>
            <div className="invoice-document__grand-total">
              <dt>Total paid</dt>
              <dd>{formatCurrency(currentRequest.invoice.total, currentRequest.invoice.currency)}</dd>
            </div>
          </dl>

          {currentRequest.invoice.billingSnapshot.taxTreatment === 'not_configured' ? (
            <p className="invoice-document__tax-note">
              Tax treatment is not configured in FITZONE. This document does
              not calculate or represent GST or other statutory taxes.
            </p>
          ) : null}
        </article>
      ) : null}
    </main>
  )
}

export default InvoicePage
