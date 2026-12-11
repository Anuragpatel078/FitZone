import {
  Card,
  PageHeader,
  StatusBadge,
} from '../components/ui'

function FoundationPreview() {
  return (
    <main className="foundation-preview">
      <div className="fitzone-container">
        <PageHeader
          eyebrow="FITZONE Design System"
          title="Build your strongest self."
          description="Reusable foundational components using the FITZONE athletic performance system."
        />
        <div className="foundation-grid">
          <Card interactive>
            <div className="foundation-card-copy">
              <StatusBadge tone="primary">Active</StatusBadge>
              <h2>Core card</h2>
              <p>
                Crisp 1px borders, tonal surfaces and compact architectural
                radii.
              </p>
            </div>
          </Card>
          <Card>
            <div className="foundation-card-copy">
              <StatusBadge tone="success">Verified</StatusBadge>
              <h2>Design foundation</h2>
              <p>Shared tokens and reusable components are ready.</p>
            </div>
          </Card>
        </div>
      </div>
    </main>
  )
}

function MemberDashboardPlaceholder() {
  return (
    <RoutePlaceholder
      eyebrow="Member route"
      title="Member dashboard"
      description="Member dashboard implementation is pending."
    />
  )
}

function RoutePlaceholder({
  eyebrow,
  title,
  description,
  action,
}) {
  return (
    <main className="foundation-preview">
      <div className="fitzone-container route-fallback">
        <PageHeader
          eyebrow={eyebrow}
          title={title}
          description={description}
          actions={action}
        />
        <Card>
          <p>Temporary route placeholder for frontend integration.</p>
        </Card>
      </div>
    </main>
  )
}

export {
  FoundationPreview,
  MemberDashboardPlaceholder,
}
