import {
  Route,
  Navigation,
  ShieldCheck,
  Clock,
  ArrowRight,
} from 'lucide-react'

function SafeRoute() {
  return (
    <div className="dashboard-card safe-route-card">
      <div className="card-header">
        <div>
          <span className="card-label">SMART NAVIGATION</span>
          <h3>Safe Route</h3>
        </div>

        <div className="card-icon route-icon">
          <Route size={20} />
        </div>
      </div>

      <div className="route-locations">
        <div className="route-point">
          <div className="route-dot start"></div>

          <div>
            <span>From</span>
            <strong>Coimbatore</strong>
          </div>
        </div>

        <div className="route-line"></div>

        <div className="route-point">
          <div className="route-dot destination"></div>

          <div>
            <span>To</span>
            <strong>Gandhipuram</strong>
          </div>
        </div>
      </div>

      <div className="recommended-route">
        <div className="recommended-header">
          <div>
            <span>RECOMMENDED ROUTE</span>
            <strong>Safer Route via Avinashi Road</strong>
          </div>

          <div className="safe-badge">
            <ShieldCheck size={13} />
            LOW RISK
          </div>
        </div>

        <div className="route-details">
          <div>
            <Navigation size={13} />
            <span>6.8 km</span>
          </div>

          <div>
            <Clock size={13} />
            <span>18 min</span>
          </div>

          <div>
            <ShieldCheck size={13} />
            <span>92% safer</span>
          </div>
        </div>
      </div>

      <div className="route-warning">
        <div className="warning-icon">
          !
        </div>

        <p>
          Your usual route has a
          <strong> moderate flood risk</strong>
          due to predicted rainfall.
        </p>
      </div>

      <button className="route-button">
        <span>View Safe Route</span>
        <ArrowRight size={15} />
      </button>
    </div>
  )
}

export default SafeRoute