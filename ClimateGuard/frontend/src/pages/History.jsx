import { BarChart3, CalendarDays, TrendingDown } from 'lucide-react'

const history = [28, 36, 42, 31, 55, 47, 32, 39, 44, 35, 29, 41]

function History() {
	return <div className="data-page"><div className="page-heading"><div><span className="dashboard-eyebrow">PAST DATA</span><h1>Historical conditions</h1><p>Sample risk history for twelve days.</p></div><span className="date-filter"><CalendarDays size={15} /> Last 12 days</span></div><section className="dashboard-card chart-card history-page-chart"><div className="card-header"><div><span className="card-label">RISK HISTORY</span><h2>Daily risk score</h2></div><div className="history-page-trend"><TrendingDown size={15} /> 8% lower</div></div><div className="history-large-chart">{history.map((value, index) => <div className="history-large-column" key={`${value}-${index}`}><span>{value}</span><div style={{ height: `${value * 1.35}%` }} /><small>{index + 1} Aug</small></div>)}</div></section><section className="data-grid three-columns"><div className="dashboard-card history-stat"><BarChart3 size={20} /><strong>39 / 100</strong><span>Average risk</span></div><div className="dashboard-card history-stat"><strong>55 / 100</strong><span>Highest recorded risk</span></div><div className="dashboard-card history-stat"><strong>28 / 100</strong><span>Lowest recorded risk</span></div></section></div>
}

export default History
