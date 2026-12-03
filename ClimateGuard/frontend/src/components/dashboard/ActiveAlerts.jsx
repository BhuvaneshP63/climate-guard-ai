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
      .catch(async error => {
        if (controller.signal.aborted) throw error
        const [latitude, longitude] = point.split(',')
        const query = new URLSearchParams({latitude, longitude, forecast_days:3, timezone:"auto",
          daily:"apparent_temperature_max,precipitation_sum"})
        const forecast = await fetchJson("https://api.open-meteo.com/v1/forecast?" + query, {signal:controller.signal})
        const alerts = []
        for (const [field,hazard,thresholds] of [["apparent_temperature_max","Heat",[30,35,40]],["precipitation_sum","Heavy rainfall",[10,25,50]]]) {
          const values = forecast?.daily?.[field]
          if (values?.length !== 3 || !values.every(Number.isFinite)) throw error
          const index = thresholds.filter(t => Math.max(...values) >= t).length
          if (index) alerts.push({hazard,level:["LOW","MODERATE","HIGH","CRITICAL"][index]})
        }
        return {alerts, weatherOnly:true}
      })
      .then(data => {
        if (!Array.isArray(data?.alerts)) throw new Error('Invalid forecast')
        if (!controller.signal.aborted) setResult({ point, alerts: data.alerts, weatherOnly:data.weatherOnly })
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ point, failed: true }) })
    return () => controller.abort()
  }, [point])
  const current = result?.point === point ? result : null
  return <section className="dashboard-card alerts-card" aria-live="polite">
    <h3>Three-day forecast alerts</h3><p>{location.name}</p>
    {!current ? <p>Checking the forecast…</p> : current.failed ? <p>Alerts unavailable</p> :
      <>{current.weatherOnly && <p>Heat and rainfall from <a href="https://open-meteo.com/">Open-Meteo</a>. River conditions unavailable.</p>}<p>{current.alerts.length} active forecast alerts</p>
        {current.alerts.map(alert => <p key={alert.hazard}>{alert.hazard} risk · {alert.level}</p>)}</>}
  </section>
}
