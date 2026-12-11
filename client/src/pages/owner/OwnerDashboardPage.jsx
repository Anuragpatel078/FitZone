import {
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Dumbbell,
  Globe,
  UserPlus,
} from 'lucide-react'
import {
  ActivityList,
  SectionHeader,
  StatisticCard,
  StatusIndicator,
} from '../../components/ownerDashboard/OwnerDashboardComponents'
import { Button, Card } from '../../components/ui'
import { ownerDashboardDemoData as demo } from '../../data/ownerDashboardDemoData'

const revenuePoints = demo.monthlyRevenue.map((month, index) => ({
  ...month,
  x: 70 + index * 95,
  y: 170 - ((month.amountLakhs - 8) / 12) * 140,
}))

const linePoints = revenuePoints
  .map(({ x, y }) => `${x},${y.toFixed(1)}`)
  .join(' ')

const areaPoints = [
  `${revenuePoints[0].x},170`,
  ...revenuePoints.map(({ x, y }) => `${x},${y.toFixed(1)}`),
  `${revenuePoints.at(-1).x},170`,
].join(' ')

function RevenueChart() {
  return (
    <div className="owner-revenue-chart">
      <svg
        aria-label="Demo monthly revenue trend from July to December"
        className="owner-revenue-chart__svg"
        role="img"
        viewBox="0 0 600 205"
      >
        {[30, 80, 130].map((y) => (
          <line
            key={y}
            stroke="#2E312E"
            strokeDasharray="4 4"
            x1="40"
            x2="580"
            y1={y}
            y2={y}
          />
        ))}
        <line stroke="#454844" x1="40" x2="580" y1="170" y2="170" />
        <text className="owner-revenue-chart__axis-label" x="0" y="34">₹20L</text>
        <text className="owner-revenue-chart__axis-label" x="0" y="84">₹16L</text>
        <text className="owner-revenue-chart__axis-label" x="0" y="134">₹12L</text>
        <polygon
          fill="#C8F31D"
          fillOpacity="0.1"
          points={areaPoints}
        />
        <polyline
          fill="none"
          points={linePoints}
          stroke="#C8F31D"
          strokeWidth="3"
        />
        {revenuePoints.map((point, index) => (
          <circle
            cx={point.x}
            cy={point.y}
            fill={index === revenuePoints.length - 1 ? '#C8F31D' : '#0B0D0B'}
            key={point.month}
            r={index === revenuePoints.length - 1 ? 5.5 : 4.5}
            stroke="#C8F31D"
            strokeWidth="2.5"
          />
        ))}
        {revenuePoints.map((point, index) => (
          <text
            className={index === revenuePoints.length - 1
              ? 'owner-revenue-chart__month owner-revenue-chart__month--current'
              : 'owner-revenue-chart__month'}
            key={`label-${point.month}`}
            x={point.x - 12}
            y="194"
          >
            {point.month}
          </text>
        ))}
      </svg>
    </div>
  )
}

function QuickActions() {
  return (
    <section
      aria-label="Quick actions"
      className="owner-quick-actions"
      id="quick-actions"
    >
      <span className="owner-quick-actions__label">Quick Actions</span>
      <div className="owner-quick-actions__buttons">
        <Button
          className="owner-quick-action"
          disabled
          size="sm"
          title="Member management is not part of this dashboard foundation."
        >
          <UserPlus size={16} aria-hidden="true" />
          Add New Member
        </Button>
        <Button
          className="owner-quick-action"
          disabled
          size="sm"
          variant="secondary"
          title="Membership management is not part of this dashboard foundation."
        >
          <CreditCard size={16} aria-hidden="true" />
          Add Membership Plan
        </Button>
        <Button
          className="owner-quick-action"
          disabled
          size="sm"
          variant="secondary"
          title="Trainer management is not part of this dashboard foundation."
        >
          <Dumbbell size={16} aria-hidden="true" />
          Add Trainer
        </Button>
        <a
          className="button button--secondary button--sm owner-quick-action"
          href="#recent-attendance"
        >
          <CalendarDays size={16} aria-hidden="true" />
          View Attendance
        </a>
        <Button
          className="owner-quick-action"
          disabled
          size="sm"
          variant="secondary"
          title="Website CMS is not part of this dashboard foundation."
        >
          <Globe size={16} aria-hidden="true" />
          Manage Website
        </Button>
      </div>
    </section>
  )
}

function RevenueOverview() {
  return (
    <div className="owner-dashboard-grid owner-dashboard-grid--revenue">
      <Card
        as="section"
        className="owner-dashboard-panel owner-panel owner-revenue-panel"
        id="revenue-analytics"
      >
        <SectionHeader
          eyebrow="Revenue Analytics"
          title="Monthly Revenue Trend (Jul – Dec)"
          trailing={
            <span className="owner-revenue-panel__trend">
              {demo.revenueTrend}
            </span>
          }
        />
        <RevenueChart />
        <div className="owner-payment-summary">
          {demo.paymentSummary.map((item) => (
            <div
              className="owner-payment-summary__item"
              key={item.label}
            >
              <span className={item.tone === 'primary' ? 'owner-text-primary' : ''}>
                {item.label}
              </span>
              <strong className={item.tone === 'primary' ? 'owner-text-primary' : ''}>
                {item.amount}
              </strong>
            </div>
          ))}
        </div>
      </Card>

      <Card
        as="section"
        className="owner-dashboard-panel owner-panel owner-weekly-panel"
      >
        <SectionHeader
          eyebrow="Weekly & Plan Split"
          title="Weekly Revenue Overview"
          trailing={<strong className="owner-weekly-panel__total">{demo.weeklyRevenue.total}</strong>}
        />
        <div
          aria-label="Demo revenue by weekday"
          className="owner-weekly-bars"
          role="img"
        >
          {demo.weeklyRevenue.days.map((day, index) => (
            <div className="owner-weekly-bars__day" key={`${day.label}-${index}`}>
              <div className="owner-weekly-bars__track">
                <span
                  className={day.highlight ? 'owner-weekly-bars__bar owner-weekly-bars__bar--active' : 'owner-weekly-bars__bar'}
                  style={{ height: `${day.height}%` }}
                />
              </div>
              <span>{day.label}</span>
            </div>
          ))}
        </div>
        <div className="owner-plan-revenue">
          <span className="owner-plan-revenue__title">Plan Revenue Breakdown</span>
          {demo.planRevenue.map((plan) => (
            <div className="owner-plan-revenue__item" key={plan.name}>
              <div className="owner-plan-revenue__labels">
                <span>{plan.name}</span>
                <strong>{plan.amount} ({plan.share}%)</strong>
              </div>
              <div
                aria-label={`${plan.share}% of revenue`}
                className="owner-plan-revenue__track"
                role="img"
              >
                <span
                  className={`owner-plan-revenue__bar${plan.tone ? ` owner-plan-revenue__bar--${plan.tone}` : ''}`}
                  style={{ width: `${plan.share}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

function MembershipOverview() {
  return (
    <div className="owner-dashboard-grid owner-dashboard-grid--membership">
      <Card
        as="section"
        className="owner-dashboard-panel owner-panel owner-membership-panel"
        id="membership-analytics"
      >
        <SectionHeader
          eyebrow="Subscription Metrics"
          title="Membership Analytics"
        />
        <div className="owner-membership-plans">
          {demo.membershipPlans.map((plan) => (
            <article
              className={`owner-membership-plan${plan.highlight ? ' owner-membership-plan--highlight' : ''}`}
              key={plan.name}
            >
              <span>{plan.name}</span>
              <strong>{plan.sales}</strong>
              <span>{plan.price}</span>
            </article>
          ))}
        </div>
        <div className="owner-membership-summary">
          {demo.membershipOverview.map((item) => (
            <div className="owner-membership-summary__item" key={item.label}>
              <div>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
              <span className={item.tone === 'primary' ? 'owner-text-primary' : ''}>
                {item.detail}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card
        as="section"
        className="owner-dashboard-panel owner-panel owner-expiry-panel"
        id="expiry-alerts"
      >
        <SectionHeader
          eyebrow="Action Required"
          title="Expiry Alerts"
          trailing={
            <span className="owner-expiry-panel__urgent">
              {demo.urgentExpiryCount} Urgent
            </span>
          }
        />
        <ul className="owner-expiry-list">
          {demo.expiringMembers.map((member) => (
            <li className="owner-expiry-list__item" key={member.name}>
              <div>
                <strong>{member.name}</strong>
                <span className={member.urgent ? 'owner-expiry-list__detail--urgent' : ''}>
                  {member.detail}
                </span>
              </div>
              <button
                className="owner-expiry-list__remind"
                disabled
                title="Renewal reminders are not connected in this dashboard foundation."
                type="button"
              >
                Remind
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function RecentMembers() {
  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-table-panel"
      id="recent-members"
    >
      <SectionHeader
        eyebrow="Member Directory"
        title="Recent Members"
        trailing={<span>Showing latest {demo.recentMembers.length} enrollments</span>}
      />
      <div className="owner-table-scroll">
        <table className="owner-data-table owner-data-table--members">
          <caption className="sr-only">Recent demo member enrollments</caption>
          <thead>
            <tr>
              <th scope="col">Member Name</th>
              <th scope="col">Email</th>
              <th scope="col">Membership Plan</th>
              <th scope="col">Joining Date</th>
              <th scope="col">Expiry Date</th>
              <th scope="col">Status</th>
              <th className="owner-data-table__actions-heading" scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {demo.recentMembers.map((member) => (
              <tr key={member.email}>
                <td>{member.name}</td>
                <td>{member.email}</td>
                <td>{member.plan}</td>
                <td>{member.joined}</td>
                <td>{member.expires}</td>
                <td><StatusIndicator status={member.status} /></td>
                <td className="owner-data-table__actions">
                  <button
                    className="owner-table-action"
                    disabled
                    title="Member profiles are not part of this dashboard foundation."
                    type="button"
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function RecentAttendance() {
  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-table-panel"
      id="recent-attendance"
    >
      <SectionHeader
        eyebrow="Gate Logs"
        title="Recent Attendance"
      />
      <div className="owner-table-scroll">
        <table className="owner-data-table">
          <caption className="sr-only">Recent demo attendance records</caption>
          <thead>
            <tr>
              <th scope="col">Member Name</th>
              <th scope="col">Check-in</th>
              <th scope="col">Check-out</th>
              <th scope="col">Date</th>
            </tr>
          </thead>
          <tbody>
            {demo.attendance.map((entry) => (
              <tr key={`${entry.member}-${entry.checkIn}`}>
                <td>{entry.member}</td>
                <td className="owner-text-primary">{entry.checkIn}</td>
                <td>{entry.checkOut}</td>
                <td>{entry.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function RecentTransactions() {
  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-table-panel"
      id="recent-transactions"
    >
      <SectionHeader
        eyebrow="Ledger"
        title="Recent Transactions"
      />
      <div className="owner-table-scroll">
        <table className="owner-data-table owner-data-table--transactions">
          <caption className="sr-only">Recent demo membership transactions</caption>
          <thead>
            <tr>
              <th scope="col">Transaction ID</th>
              <th scope="col">Member</th>
              <th scope="col">Amount</th>
              <th scope="col">Plan</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {demo.transactions.map((transaction) => (
              <tr key={transaction.id}>
                <td>{transaction.id}</td>
                <td>{transaction.member}</td>
                <td className="owner-transaction-amount">{transaction.amount}</td>
                <td>{transaction.plan}</td>
                <td><StatusIndicator status={transaction.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function OwnerDashboardPage() {
  return (
    <div className="owner-dashboard-content">
      <QuickActions />

      <section
        aria-label="Gym overview statistics"
        className="owner-statistics-grid"
        id="overview-stats"
      >
        {demo.statistics.map((statistic) => (
          <StatisticCard key={statistic.label} statistic={statistic} />
        ))}
      </section>

      <RevenueOverview />
      <MembershipOverview />
      <RecentMembers />

      <div className="owner-dashboard-grid owner-dashboard-grid--activity">
        <RecentAttendance />
        <Card
          as="section"
          className="owner-dashboard-panel owner-panel owner-activity-panel"
          id="recent-activity"
        >
          <SectionHeader
            eyebrow="Latest Updates"
            title="Recent Activity"
            trailing={
              <a
                className="owner-section-link"
                href="#recent-transactions"
              >
                View transactions <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            }
          />
          <ActivityList items={demo.recentActivities} />
        </Card>
      </div>

      <RecentTransactions />

      <p className="owner-dashboard-footnote">
        Dashboard preview · Owner-only foundation · Demo figures only
      </p>
    </div>
  )
}

export default OwnerDashboardPage
