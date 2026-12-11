import {
  Activity,
  CreditCard,
  UserPlus,
} from 'lucide-react'
import Card from '../ui/Card'

const activityIcons = {
  attendance: Activity,
  member: UserPlus,
  payment: CreditCard,
}

const statusTones = {
  active: 'positive',
  checked: 'positive',
  expiring: 'warning',
  new: 'primary',
  paid: 'positive',
  pending: 'neutral',
  urgent: 'warning',
  upcoming: 'neutral',
}

function StatisticCard({ statistic }) {
  const toneClass = statistic.tone
    ? ` owner-statistic--${statistic.tone}`
    : ''

  return (
    <Card
      as="article"
      className={`owner-dashboard-panel owner-statistic${toneClass}${statistic.highlight ? ' owner-statistic--highlight' : ''}`}
    >
      <span className="owner-statistic__label">{statistic.label}</span>
      <span className="owner-statistic__value">{statistic.value}</span>
      <span
        className={`owner-statistic__detail${statistic.detailTone ? ` owner-statistic__detail--${statistic.detailTone}` : ''}`}
      >
        {statistic.detail}
      </span>
    </Card>
  )
}

function SectionHeader({
  eyebrow,
  title,
  trailing,
  className = '',
}) {
  return (
    <header className={`owner-section-header ${className}`.trim()}>
      <div className="owner-section-header__copy">
        {eyebrow ? (
          <span className="owner-section-header__eyebrow">{eyebrow}</span>
        ) : null}
        <h2>{title}</h2>
      </div>
      {trailing ? (
        <div className="owner-section-header__trailing">{trailing}</div>
      ) : null}
    </header>
  )
}

function StatusIndicator({ status }) {
  const toneKey = status.toLowerCase().split(' ')[0]
  const tone = statusTones[toneKey] || 'neutral'

  return (
    <span className={`owner-status owner-status--${tone}`}>
      {status}
    </span>
  )
}

function ActivityList({ items }) {
  return (
    <ul className="owner-activity-list">
      {items.map((item) => {
        const Icon = activityIcons[item.type] || Activity

        return (
          <li className="owner-activity-list__item" key={`${item.type}-${item.title}`}>
            <span className="owner-activity-list__icon" aria-hidden="true">
              <Icon size={18} />
            </span>
            <div className="owner-activity-list__copy">
              <span className="owner-activity-list__title">{item.title}</span>
              <span className="owner-activity-list__detail">{item.detail}</span>
            </div>
            <div className="owner-activity-list__meta">
              <time>{item.time}</time>
              <StatusIndicator status={item.status} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export {
  ActivityList,
  SectionHeader,
  StatisticCard,
  StatusIndicator,
}
