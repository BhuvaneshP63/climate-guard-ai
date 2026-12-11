import {Translated} from "../services/language";
import { ArrowRight, BookOpen, CheckCircle2, Map, Search, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

const steps = [
  ['1', 'Choose your journey', 'Open Safe Route and select your starting point and destination.'],
  ['2', 'Read the normal route', 'The map shows the route line, endpoints, distance, estimated time, and current risk.'],
  ['3', 'Check route weather', 'Open Weather to compare rainfall, humidity, wind, and visibility across segments.'],
  ['4', 'Review the forecast', 'Open Risk Prediction for the selected location.'],
]

function Help() {
  return <div className="data-page"><div className="page-heading"><div><span className="dashboard-eyebrow"><Translated>GET STARTED</Translated></span><h1><Translated>How to use ClimateGuard</Translated></h1><p><Translated>A short guide to planning a journey with climate context.</Translated></p></div><BookOpen size={24} className="chart-accent" /></div><section className="help-hero dashboard-card"><div className="help-hero-icon"><ShieldCheck size={25} /></div><div><h2><Translated>Plan first. Travel informed.</Translated></h2><p><Translated>ClimateGuard is designed to help you understand a route before you leave. It combines the normal map route with weather and risk forecasts for your selected location.</Translated></p></div></section><section className="help-steps">{steps.map(([number, title, description]) => <article className="dashboard-card help-step" key={number}><div className="step-number">{number}</div><div><h2><Translated>{title}</Translated></h2><p><Translated>{description}</Translated></p></div></article>)}</section><section className="dashboard-card help-links"><span className="card-label"><Translated>QUICK LINKS</Translated></span><h2><Translated>Go directly to a tool</Translated></h2><div><Link to="/route"><Map size={16} /> <Translated>Plan a route</Translated> <ArrowRight size={14} /></Link><Link to="/weather"><Search size={16} /> <Translated>Check weather</Translated> <ArrowRight size={14} /></Link><Link to="/risk"><CheckCircle2 size={16} /> <Translated>Read risk forecast</Translated> <ArrowRight size={14} /></Link></div></section></div>
}

export default Help
