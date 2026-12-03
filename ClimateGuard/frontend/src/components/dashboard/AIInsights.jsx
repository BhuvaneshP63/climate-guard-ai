import {
  Brain,
  Sparkles,
  Droplets,
  MapPinned,
  ArrowUpRight,
  Lightbulb,
} from 'lucide-react'

function AIInsights() {
  return (
    <div className="dashboard-card ai-insights-card">
      <div className="card-header">
        <div>
          <span className="card-label">AI ANALYSIS</span>
          <h3>AI Insights</h3>
        </div>

        <div className="card-icon ai-icon">
          <Brain size={20} />
        </div>
      </div>

      <div className="ai-badge">
        <Sparkles size={12} />
        <span>ClimateGuard Intelligence</span>
      </div>

      <div className="ai-insight-main">
        <div className="insight-title">
          <Lightbulb size={15} />
          <strong>Flood risk is increasing</strong>
        </div>

        <p>
          Our AI detected increasing rainfall intensity
          over the last 3 hours. Combined with local
          terrain and historical patterns, this may
          increase flood risk in low-lying areas.
        </p>
      </div>

      <div className="ai-factors">
        <div className="ai-factor">
          <div className="ai-factor-icon rainfall-factor">
            <Droplets size={14} />
          </div>

          <div>
            <span>Rainfall intensity</span>
            <strong>+18%</strong>
          </div>
        </div>

        <div className="ai-factor">
          <div className="ai-factor-icon terrain-factor">
            <MapPinned size={14} />
          </div>

          <div>
            <span>Terrain sensitivity</span>
            <strong>Moderate</strong>
          </div>
        </div>
      </div>

      <div className="ai-recommendation">
        <div>
          <span>RECOMMENDATION</span>
          <strong>Consider avoiding low-lying roads.</strong>
        </div>

        <ArrowUpRight size={15} />
      </div>

      <div className="ai-footer">
        <span>Analysis generated 5 min ago</span>

        <div className="ai-confidence">
          <Sparkles size={10} />
          94% confidence
        </div>
      </div>
    </div>
  )
}

export default AIInsights