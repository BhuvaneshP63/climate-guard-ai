import {
  BarChart3,
  CalendarDays,
  TrendingDown,
} from 'lucide-react'

function HistoricalOverview() {
  const days = [
    { day: 'Mon', risk: 28, height: '28%' },
    { day: 'Tue', risk: 36, height: '36%' },
    { day: 'Wed', risk: 42, height: '42%' },
    { day: 'Thu', risk: 31, height: '31%' },
    { day: 'Fri', risk: 55, height: '55%' },
    { day: 'Sat', risk: 47, height: '47%' },
    { day: 'Sun', risk: 32, height: '32%' },
  ]

  return (
    <div className="dashboard-card historical-card">
      <div className="card-header">
        <div>
          <span className="card-label">PAST 7 DAYS</span>
          <h3>Historical Risk Overview</h3>
        </div>

        <div className="card-icon history-icon">
          <BarChart3 size={20} />
        </div>
      </div>

      <div className="history-summary">
        <div>
          <span>Average risk</span>
          <strong>39 / 100</strong>
        </div>

        <div className="history-trend">
          <TrendingDown size={13} />
          <span>8% lower</span>
        </div>

        <button className="history-calendar">
          <CalendarDays size={14} />
        </button>
      </div>

      <div className="history-chart">
        {days.map((item) => (
          <div className="history-column" key={item.day}>
            <div className="history-bar-wrapper">
              <div
                className="history-bar"
                style={{ height: item.height }}
              >
                <span>{item.risk}</span>
              </div>
            </div>

            <span className="history-day">{item.day}</span>
          </div>
        ))}
      </div>

      <div className="history-footer">
        <div>
          <span className="history-dot current"></span>
          Current risk
        </div>

        <div>
          <span className="history-dot average"></span>
          Weekly average
        </div>
      </div>
    </div>
  )
}

export default HistoricalOverview