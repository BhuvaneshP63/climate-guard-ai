import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Umbrella,
  Navigation,
  BellRing,
} from 'lucide-react'

function SafetyPanel() {
  const safetyTips = [
    {
      icon: Umbrella,
      text: 'Keep rain protection nearby',
    },
    {
      icon: Navigation,
      text: 'Prefer recommended safe routes',
    },
    {
      icon: BellRing,
      text: 'Keep climate alerts enabled',
    },
  ]

  return (
    <div className="dashboard-card safety-card">
      <div className="card-header">
        <div>
          <span className="card-label">PERSONAL SAFETY</span>
          <h3>Safety Panel</h3>
        </div>

        <div className="card-icon safety-icon">
          <ShieldCheck size={20} />
        </div>
      </div>

      <div className="safety-status">
        <div className="safety-status-icon">
          <CheckCircle2 size={20} />
        </div>

        <div>
          <span>Current safety level</span>
          <strong>Good</strong>
        </div>

        <div className="safety-score">
          82%
        </div>
      </div>

      <div className="safety-message">
        <AlertTriangle size={14} />

        <p>
          Conditions are currently manageable.
          Stay aware of changing rainfall and
          follow active alerts.
        </p>
      </div>

      <div className="safety-tips">
        <span className="safety-section-label">
          RECOMMENDED ACTIONS
        </span>

        {safetyTips.map((tip) => {
          const Icon = tip.icon

          return (
            <div className="safety-tip" key={tip.text}>
              <div className="tip-icon">
                <Icon size={13} />
              </div>

              <span>{tip.text}</span>

              <CheckCircle2
                size={13}
                className="tip-check"
              />
            </div>
          )
        })}
      </div>

      <button className="safety-button">
        <ShieldCheck size={14} />
        View Safety Guide
      </button>
    </div>
  )
}

export default SafetyPanel