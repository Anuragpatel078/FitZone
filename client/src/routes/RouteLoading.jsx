import { Card, StatusBadge } from '../components/ui'

function RouteLoading() {
  return (
    <main className="foundation-preview">
      <div className="fitzone-container route-fallback">
        <Card>
          <div className="route-fallback__copy">
            <StatusBadge tone="primary">Loading</StatusBadge>
            <h1>Loading FITZONE</h1>
            <p>Preparing your page.</p>
          </div>
        </Card>
      </div>
    </main>
  )
}

export default RouteLoading
