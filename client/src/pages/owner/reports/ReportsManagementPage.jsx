import { useEffect, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  LoaderCircle,
  RefreshCw,
  TrendingUp,
  UsersRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card } from '../../../components/ui'
import {
  getReportsErrorMessage,
  buildReportsParams,
} from '../../../services/reportsApiContract'
import { getReports } from '../../../services/reports.service'
import { ROUTES } from '../../../routes/routeConfig'
import './ReportsManagementPage.css'

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

const getUtcDate = (offset = 0) => {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

const createInitialRange = () => ({
  startDate: getUtcDate(-29),
  endDate: getUtcDate(),
})

const formatCount = (value) => new Intl.NumberFormat('en-IN').format(value)

const formatCurrency = (amount, currency) => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${currency} ${new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 2,
    }).format(amount)}`
  }
}

const formatDate = (value, options = {}) => new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: options.year === false ? undefined : 'numeric',
  timeZone: 'UTC',
}).format(new Date(`${value}T00:00:00.000Z`))

const getRangeDays = ({ startDate, endDate }) => (
  (Date.parse(`${endDate}T00:00:00.000Z`)
    - Date.parse(`${startDate}T00:00:00.000Z`))
  / DAY_IN_MILLISECONDS + 1
)

function ReportsLoading() {
  return (
    <div className="owner-reports-state" role="status" aria-live="polite">
      <LoaderCircle
        aria-hidden="true"
        className="owner-reports-spinner"
        size={24}
      />
      <span>Loading owner reports…</span>
    </div>
  )
}

function ReportsError({ error, onRetry }) {
  const message = getReportsErrorMessage(error)
  const authorizationError = error?.statusCode === 401
    || error?.statusCode === 403

  return (
    <div className="owner-reports-state owner-reports-state--error" role="alert">
      <AlertCircle aria-hidden="true" size={24} />
      <div>
        <strong>Reports could not be loaded</strong>
        <p>{message}</p>
        {error?.statusCode === 401 ? (
          <Link to={ROUTES.login}>Sign in again</Link>
        ) : null}
        {error?.statusCode === 403 ? (
          <Link to={ROUTES.accessDenied}>View access details</Link>
        ) : null}
      </div>
      {!authorizationError ? (
        <Button onClick={onRetry} size="sm" variant="secondary">
          <RefreshCw aria-hidden="true" size={15} />
          Retry
        </Button>
      ) : null}
    </div>
  )
}

function MetricCard({ icon: Icon, label, value, note, highlighted = false }) {
  return (
    <Card
      className={`owner-reports-metric${highlighted
        ? ' owner-reports-metric--highlight'
        : ''}`}
    >
      <span className="owner-reports-metric__icon">
        <Icon aria-hidden="true" size={19} />
      </span>
      <span className="owner-reports-metric__label">{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </Card>
  )
}

function ReportChart({ title, description, data, metric, color, formatValue }) {
  const values = data.map((item) => item[metric])
  const maximum = Math.max(...values, 1)
  const points = values.map((value, index) => {
    const x = values.length < 2
      ? 0
      : (index / (values.length - 1)) * 1000
    const y = 172 - (value / maximum) * 142
    return `${x},${y}`
  }).join(' ')
  const highest = Math.max(...values, 0)
  const firstDate = data[0]?.date
  const lastDate = data[data.length - 1]?.date

  return (
    <section className="owner-reports-chart" aria-label={title}>
      <header className="owner-reports-chart__header">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <strong>{formatValue(highest)}</strong>
      </header>
      <div className="owner-reports-chart__plot">
        <svg
          aria-label={`${title} daily trend`}
          className="owner-reports-chart__svg"
          preserveAspectRatio="none"
          role="img"
          viewBox="0 0 1000 190"
        >
          <line
            className="owner-reports-chart__gridline"
            x1="0"
            x2="1000"
            y1="30"
            y2="30"
          />
          <line
            className="owner-reports-chart__gridline"
            x1="0"
            x2="1000"
            y1="100"
            y2="100"
          />
          <line
            className="owner-reports-chart__axis"
            x1="0"
            x2="1000"
            y1="172"
            y2="172"
          />
          {values.length > 1 ? (
            <polyline
              className="owner-reports-chart__trend"
              points={points}
              style={{ '--chart-color': color }}
            />
          ) : null}
          {values.length === 1 ? (
            <circle
              className="owner-reports-chart__point"
              cx="500"
              cy={172 - (values[0] / maximum) * 142}
              r="6"
              style={{ '--chart-color': color }}
            />
          ) : null}
        </svg>
      </div>
      <div className="owner-reports-chart__dates">
        <span>{firstDate ? formatDate(firstDate) : '—'}</span>
        <span>{lastDate ? formatDate(lastDate) : '—'}</span>
      </div>
    </section>
  )
}

function RevenueTable({ currencies }) {
  return (
    <div className="owner-reports-table-scroll">
      <table className="owner-reports-table">
        <caption className="sr-only">
          Completed payment totals grouped by currency
        </caption>
        <thead>
          <tr>
            <th scope="col">Currency</th>
            <th scope="col">Completed payments</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {currencies.map((item) => (
            <tr key={item.currency}>
              <td>
                <span className="owner-reports-currency">
                  <span aria-hidden="true">{item.currency.slice(0, 1)}</span>
                  {item.currency}
                </span>
              </td>
              <td>{formatCount(item.paymentCount)}</td>
              <td className="owner-reports-table__amount">
                {formatCurrency(item.amount, item.currency)}
              </td>
            </tr>
          ))}
          {currencies.length === 0 ? (
            <tr>
              <td className="owner-reports-table__empty" colSpan="3">
                No completed payments in this date range.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  )
}

function ReportsManagementPage() {
  const [initialRange] = useState(createInitialRange)
  const [draftRange, setDraftRange] = useState(initialRange)
  const [appliedRange, setAppliedRange] = useState(initialRange)
  const [rangeError, setRangeError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [reportState, setReportState] = useState(null)
  const requestKey = JSON.stringify({ ...appliedRange, retryCount })
  const hasCurrentReport = reportState?.key === requestKey
  const isLoading = !hasCurrentReport || reportState.status === 'loading'
  const reportError = hasCurrentReport && reportState.status === 'error'
    ? reportState.error
    : null
  const report = hasCurrentReport && reportState.status === 'success'
    ? reportState.report
    : null

  useEffect(() => {
    const controller = new AbortController()
    const key = requestKey

    getReports(appliedRange, { signal: controller.signal })
      .then((result) => {
        setReportState({ key, status: 'success', report: result })
      })
      .catch((error) => {
        if (
          !controller.signal.aborted
          && error.name !== 'CanceledError'
          && error.name !== 'AbortError'
        ) {
          setReportState({ key, status: 'error', error })
        }
      })

    return () => controller.abort()
  }, [appliedRange, requestKey])

  const applyRange = (range) => {
    setDraftRange(range)
    setAppliedRange(range)
    setRangeError('')
  }

  const handlePreset = (days) => {
    const endDate = getUtcDate()
    const startDate = getUtcDate(-(days - 1))
    applyRange({ startDate, endDate })
  }

  const handleRangeSubmit = (event) => {
    event.preventDefault()

    try {
      const range = buildReportsParams(draftRange)
      setAppliedRange(range)
      setDraftRange(range)
      setRangeError('')
    } catch (error) {
      setRangeError(error.message)
    }
  }

  const handleDateChange = (field, value) => {
    setDraftRange((current) => ({ ...current, [field]: value }))
  }

  const hasActivity = Boolean(
    report
    && (
      report.revenue.paymentCount
      || report.memberships.activated
      || report.attendance.visits
    ),
  )

  return (
    <main className="owner-reports-page">
      <header className="owner-reports-page__header">
        <div className="owner-reports-page__heading">
          <span className="owner-reports-eyebrow">
            <BarChart3 aria-hidden="true" size={15} />
            BUSINESS INTELLIGENCE
          </span>
          <h1>Reports &amp; Analytics</h1>
          <p>
            Clear, owner-scoped trends for verified revenue, memberships and
            attendance.
          </p>
        </div>
        <div className="owner-reports-page__header-note">
          <CheckCircle2 aria-hidden="true" size={17} />
          Server-calculated reports
        </div>
      </header>

      <Card className="owner-reports-filters">
        <div className="owner-reports-filters__title">
          <CalendarDays aria-hidden="true" size={19} />
          <div>
            <h2>Report period</h2>
            <p>Dates are interpreted as inclusive UTC calendar days.</p>
          </div>
        </div>
        <div className="owner-reports-presets" aria-label="Date range presets">
          {[7, 30, 90].map((days) => {
            const selected = getRangeDays(draftRange) === days
            return (
              <Button
                aria-pressed={selected}
                className={selected ? 'owner-reports-preset--active' : ''}
                key={days}
                onClick={() => handlePreset(days)}
                size="sm"
                variant="secondary"
              >
                Last {days} days
              </Button>
            )
          })}
        </div>
        <form
          className="owner-reports-range-form"
          onSubmit={handleRangeSubmit}
        >
          <label>
            <span>Start date · UTC</span>
            <input
              max={draftRange.endDate || undefined}
              onChange={(event) => handleDateChange('startDate', event.target.value)}
              required
              type="date"
              value={draftRange.startDate}
            />
          </label>
          <span className="owner-reports-range-form__separator" aria-hidden="true">
            to
          </span>
          <label>
            <span>End date · UTC</span>
            <input
              min={draftRange.startDate || undefined}
              max={getUtcDate()}
              onChange={(event) => handleDateChange('endDate', event.target.value)}
              required
              type="date"
              value={draftRange.endDate}
            />
          </label>
          <Button disabled={isLoading} type="submit">
            {isLoading ? (
              <LoaderCircle
                aria-hidden="true"
                className="owner-reports-spinner"
                size={16}
              />
            ) : null}
            Apply range
          </Button>
          {rangeError ? (
            <p className="owner-reports-range-form__error" role="alert">
              {rangeError}
            </p>
          ) : null}
        </form>
      </Card>

      <div className="owner-reports-period" aria-live="polite">
        <span>
          Showing {formatDate(appliedRange.startDate)} —{' '}
          {formatDate(appliedRange.endDate)}
        </span>
        <span>{getRangeDays(appliedRange)} UTC days</span>
      </div>

      {isLoading ? <ReportsLoading /> : null}
      {reportError ? (
        <ReportsError
          error={reportError}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : null}

      {report ? (
        <>
          {!hasActivity ? (
            <div className="owner-reports-empty" role="status">
              <TrendingUp aria-hidden="true" size={20} />
              No transactions or activity were recorded in this period.
            </div>
          ) : null}

          <section aria-label="Membership summary" className="owner-reports-metrics">
            <MetricCard
              highlighted
              icon={Coins}
              label="Completed payments"
              note="Verified and completed only"
              value={formatCount(report.revenue.paymentCount)}
            />
            <MetricCard
              icon={UsersRound}
              label="Memberships activated"
              note="During selected period"
              value={formatCount(report.memberships.activated)}
            />
            <MetricCard
              icon={CheckCircle2}
              label="Currently active"
              note="Across your gyms, as of now"
              value={formatCount(report.memberships.currentActive)}
            />
            <MetricCard
              icon={UsersRound}
              label="Expired memberships"
              note="Across your gyms, as of now"
              value={formatCount(report.memberships.expired)}
            />
          </section>

          <Card className="owner-reports-section">
            <header className="owner-reports-section__heading">
              <div>
                <span className="owner-reports-eyebrow">
                  <Coins aria-hidden="true" size={14} />
                  VERIFIED PAYMENTS
                </span>
                <h2>Revenue overview</h2>
                <p>
                  Completed payments grouped by currency. Different currencies
                  are never combined.
                </p>
              </div>
            </header>
            <RevenueTable currencies={report.revenue.currencies} />
            {report.revenue.currencies.length > 0 ? (
              <div className="owner-reports-charts">
                {report.revenue.currencies.map((currency) => (
                  <ReportChart
                    color="var(--color-primary)"
                    data={currency.daily}
                    description={`Daily completed amount · ${currency.currency}`}
                    formatValue={(value) => formatCurrency(
                      value,
                      currency.currency,
                    )}
                    key={currency.currency}
                    metric="amount"
                    title={`${currency.currency} revenue trend`}
                  />
                ))}
              </div>
            ) : null}
            <p className="owner-reports-footnote">
              Revenue is based on completed payments and their
              {' '}<code>updatedAt</code> UTC date. Refunds are not deducted
              because the current payment records do not include a refund
              ledger.
            </p>
          </Card>

          <section className="owner-reports-grid">
            <Card className="owner-reports-section">
              <header className="owner-reports-section__heading">
                <div>
                  <span className="owner-reports-eyebrow">
                    <UsersRound aria-hidden="true" size={14} />
                    MEMBERSHIPS
                  </span>
                  <h2>Membership growth</h2>
                  <p>
                    Activations are dated by membership record update time
                    (UTC).
                  </p>
                </div>
              </header>
              <ReportChart
                color="var(--color-primary)"
                data={report.memberships.daily}
                description="Newly activated memberships per day"
                formatValue={formatCount}
                metric="activated"
                title="Daily activations"
              />
            </Card>

            <Card className="owner-reports-section">
              <header className="owner-reports-section__heading">
                <div>
                  <span className="owner-reports-eyebrow">
                    <ClipboardCheck aria-hidden="true" size={14} />
                    ATTENDANCE
                  </span>
                  <h2>Attendance trends</h2>
                  <p>Owner-scoped check-ins by UTC calendar day.</p>
                </div>
              </header>
              <div className="owner-reports-attendance-totals">
                <div>
                  <span>Total visits</span>
                  <strong>{formatCount(report.attendance.visits)}</strong>
                </div>
                <div>
                  <span>Checked out</span>
                  <strong>{formatCount(report.attendance.checkedOut)}</strong>
                </div>
              </div>
              <ReportChart
                color="var(--color-primary)"
                data={report.attendance.daily}
                description="Attendance records per day"
                formatValue={formatCount}
                metric="visits"
                title="Daily visits"
              />
            </Card>
          </section>

          <p className="owner-reports-data-note">
            <AlertCircle aria-hidden="true" size={16} />
            Revenue and activation trends use their record update timestamps;
            membership status totals reflect current server state. All report
            dates use UTC.
          </p>
        </>
      ) : null}
    </main>
  )
}

export default ReportsManagementPage
