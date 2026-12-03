import { useEffect, useState } from 'react'
import { useLocationContext } from '../../context/LocationContext'
import { buildApiUrl, fetchJson } from '../../services/api'

export default function ActiveAlerts() {
  const { location } = useLocationContext()
  const point = [location.latitude, location.longitude].join(',')
  const [result, setResult] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    fetchJson(buildApiUrl('/api/forecast-alerts?point=' + encodeURIComponent(point)), { signal: controller.signal })
      .then(data => {
        if (!Array.isArray(data?.alerts)) throw new Error('Invalid forecast')
        if (!controller.signal.aborted) setResult({ point, alerts: data.alerts })
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ point, failed: true }) })
    return () => controller.abort()
  }, [point])
  const current = result?.point === point ? result : null
  return <section className="dashboard-card alerts-card" aria-live="polite">
    <h3>Three-day forecast alerts</h3><p>{location.name}</p>
    {!current ? <p>Checking the forecast…</p> : current.failed ? <p>Alerts unavailable</p> :
      <><p>{current.alerts.length} active forecast alerts</p>
        {current.alerts.map(alert => <p key={alert.hazard}>{alert.hazard} risk · {alert.level}</p>)}</>}
  </section>
}
