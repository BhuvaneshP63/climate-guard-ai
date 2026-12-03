import { ArrowRight, BookOpen, CheckCircle2, Map, Search, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

const steps = [
  ['1', 'Choose your journey', 'Open Safe Route and select your starting point and destination.'],
  ['2', 'Read the normal route', 'The map shows the route line, endpoints, distance, estimated time, and current risk.'],
  ['3', 'Check route weather', 'Open Weather to compare rainfall, humidity, wind, and visibility across segments.'],
  ['4', 'Review the forecast', 'Open Risk Prediction for the next six hours and History for past risk scores.'],
]

function Help() {
  return <div className="data-page"><div className="page-heading"><div><span className="dashboard-eyebrow">GET STARTED</span><h1>How to use ClimateGuard</h1><p>A short guide to planning a journey with climate context.</p></div><BookOpen size={24} className="chart-accent" /></div><section className="help-hero dashboard-card"><div className="help-hero-icon"><ShieldCheck size={25} /></div><div><h2>Plan first. Travel informed.</h2><p>ClimateGuard is designed to help you understand a route before you leave. It combines the normal map route with sample weather, risk prediction, and past data for the Coimbatore area.</p></div></section><section className="help-steps">{steps.map(([number, title, description]) => <article className="dashboard-card help-step" key={number}><div className="step-number">{number}</div><div><h2>{title}</h2><p>{description}</p></div></article>)}</section><section className="dashboard-card help-links"><span className="card-label">QUICK LINKS</span><h2>Go directly to a tool</h2><div><Link to="/route"><Map size={16} /> Plan a route <ArrowRight size={14} /></Link><Link to="/weather"><Search size={16} /> Check weather <ArrowRight size={14} /></Link><Link to="/risk"><CheckCircle2 size={16} /> Read risk forecast <ArrowRight size={14} /></Link></div></section></div>
}

export default Help
