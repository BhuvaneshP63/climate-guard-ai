import {
  Brain,
  TrendingUp,
  Droplets,
  ThermometerSun,
  Clock,
  Sparkles,
} from 'lucide-react'

function RiskPrediction() {
  return (
    <div className="dashboard-card risk-prediction-card">
      <div className="card-header">
        <div>
          <span className="card-label">AI FORECAST</span>
          <h3>Risk Prediction</h3>
        </div>

        <div className="card-icon prediction-icon">
          <Brain size={20} />
        </div>
      </div>

      <div className="prediction-summary">
        <div className="prediction-time">
          <Clock size={14} />
          <span>Next 6 hours</span>
        </div>

        <div className="prediction-confidence">
          <Sparkles size={12} />
          <span>91% confidence</span>
        </div>
      </div>

      <div className="prediction-item">
        <div className="prediction-info">
          <div className="prediction-title">
            <div className="prediction-type flood">
              <Droplets size={14} />
            </div>

            <div>
              <strong>Flood Risk</strong>
              <span>Predicted rainfall impact</span>
            </div>
          </div>

          <strong className="prediction-value flood-text">
            68%
          </strong>
        </div>

        <div className="prediction-bar">
          <div
            className="prediction-fill flood-fill"
          ></div>
        </div>
      </div>

      <div className="prediction-item">
        <div className="prediction-info">
          <div className="prediction-title">
            <div className="prediction-type heat">
              <ThermometerSun size={14} />
            </div>

            <div>
              <strong>Heat Risk</strong>
              <span>Temperature stress</span>
            </div>
          </div>

          <strong className="prediction-value heat-text">
            24%
          </strong>
        </div>

        <div className="prediction-bar">
          <div
            className="prediction-fill heat-fill"
          ></div>
        </div>
      </div>

      <div className="prediction-trend">
        <div className="trend-icon-box">
          <TrendingUp size={15} />
        </div>

        <div>
          <span>Expected peak risk</span>
          <strong>4:00 PM — Moderate</strong>
        </div>
      </div>

      <div className="prediction-footer">
        <span>Powered by ClimateGuard AI</span>
        <Brain size={12} />
      </div>
    </div>
  )
}

export default RiskPrediction