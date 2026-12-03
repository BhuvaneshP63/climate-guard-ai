import {
  ShieldCheck,
  TrendingUp,
  Droplets,
  ThermometerSun,
} from 'lucide-react'

function RiskStatus() {
  return (
    <div className="dashboard-card risk-status-card">
      <div className="card-header">
        <div>
          <span className="card-label">CURRENT RISK</span>
          <h3>Overall Risk Status</h3>
        </div>

        <div className="card-icon risk-icon">
          <ShieldCheck size={20} />
        </div>
      </div>

      <div className="risk-main">
        <div className="risk-score">
          <strong>32</strong>
          <span>/ 100</span>
        </div>

        <div className="risk-level">
          <span className="risk-indicator"></span>

          <div>
            <strong>Low Risk</strong>
            <span>Conditions are currently stable</span>
          </div>
        </div>
      </div>

      <div className="risk-progress">
        <div className="risk-progress-bar">
          <div className="risk-progress-fill"></div>
        </div>

        <div className="risk-progress-labels">
          <span>Low</span>
          <span>Moderate</span>
          <span>High</span>
          <span>Critical</span>
        </div>
      </div>

      <div className="risk-factors">
        <div className="risk-factor">
          <div className="factor-icon rainfall-icon">
            <Droplets size={16} />
          </div>

          <div>
            <span>Flood Risk</span>
            <strong>Low</strong>
          </div>
        </div>

        <div className="risk-factor">
          <div className="factor-icon heat-icon">
            <ThermometerSun size={16} />
          </div>

          <div>
            <span>Heat Risk</span>
            <strong>Low</strong>
          </div>
        </div>

        <div className="risk-factor">
          <div className="factor-icon trend-icon">
            <TrendingUp size={16} />
          </div>

          <div>
            <span>Trend</span>
            <strong>Stable</strong>
          </div>
        </div>
      </div>

      <div className="risk-footer">
        <span>AI confidence</span>
        <strong>94%</strong>
        <span>Updated 5 min ago</span>
      </div>
    </div>
  )
}

export default RiskStatus