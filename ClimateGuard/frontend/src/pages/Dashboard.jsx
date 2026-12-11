import {Translated} from "../services/language";
import { useLocationContext } from "../context/LocationContext"
import { readPreferences } from "../services/preferences"
import TerrainScene from '../components/TerrainScene'
import ActiveAlerts from '../components/dashboard/ActiveAlerts'
import LocationMap from '../components/LocationMap'
import { ArrowRight, CloudSun, Route, TriangleAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

function Dashboard() {
  const { compact, alerts } = readPreferences()
  const { location } = useLocationContext()
  const navigate = useNavigate()

  const tools = [
    { icon: CloudSun, title: 'Weather', text: 'Check temperature, rainfall, wind, humidity, and visibility before you travel.', path: '/weather', action: 'Check weather' },
    { icon: TriangleAlert, title: 'Risk Prediction', text: 'Review the next hours of climate risk and the factors behind the forecast.', path: '/risk', action: 'View prediction' },
    { icon: Route, title: 'Safe Route', text: 'Compare your journey options and choose a route with lower climate exposure.', path: '/route', action: 'Plan a route' },
  ]

  return (
    <div className="dashboard-page">
      <header className="portal-heading" style={compact ? {minHeight:0,padding:16} : undefined}>
        <div className="terrain-intro"><h1><Translated>Climate dashboard</Translated></h1><p><Translated>Explore local forecasts and compare routes across Tamil Nadu.</Translated></p>
        <button type="button" className="portal-route" onClick={() => navigate('/route')}><Route size={18}/> <Translated>Plan a route</Translated></button></div>
        {!compact && <TerrainScene />}
      </header>

      <LocationMap toolbar />
      {location && alerts && <ActiveAlerts />}

      <h2 className="portal-section-title"><Translated>Explore your area</Translated></h2>
      <section className="dashboard-tools-grid">
        {tools.map(({ icon: Icon, title, text, path, action }) => (
          <article className="dashboard-card guide-tool" key={title}>
            <div className="guide-tool-icon"><Icon size={21} /></div><h3><Translated>{title}</Translated></h3><p><Translated>{text}</Translated></p><button className="text-action" type="button" onClick={() => navigate(path)}><Translated>{action}</Translated><ArrowRight size={15} /></button>
          </article>
        ))}
      </section>


    </div>
  )
}

export default Dashboard
