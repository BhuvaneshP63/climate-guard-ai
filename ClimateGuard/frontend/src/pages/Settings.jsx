import ProviderStatus from "../components/ProviderStatus";
import LocationMap from '../components/LocationMap'
import { Bell, Check, MapPin, Moon, Save, Settings as SettingsIcon, ThermometerSun } from 'lucide-react'
import { useState } from 'react'

import { readPreferences, savePreferences } from "../services/preferences"

function Settings() {
  const [saved, setSaved] = useState(false)
  const [preferences, setPreferences] = useState(readPreferences)
  const [error, setError] = useState('')

  function toggle(key) {
    setPreferences((current) => ({ ...current, [key]: !current[key] }))
    setSaved(false)
  }

  return (
    <div className="data-page">
      <div className="page-heading"><div><span className="dashboard-eyebrow">PREFERENCES</span><h1>Settings</h1><p>Make ClimateGuard fit the way you plan and travel.</p></div><SettingsIcon size={24} className="chart-accent" /></div>
      <div className="settings-grid">
        <section className="dashboard-card settings-card"><div className="card-header"><div><span className="card-label">TRAVEL PROFILE</span><h2>Default journey</h2></div><MapPin size={20} className="chart-accent" /></div><LocationMap /><label className="settings-field">Temperature unit<select value={preferences.unit} onChange={e => { setPreferences({ ...preferences, unit: e.target.value }); setSaved(false) }}><option>Celsius</option><option>Fahrenheit</option></select></label></section>
  <section className="dashboard-card settings-card"><div className="card-header"><div><span className="card-label">APP BEHAVIOUR</span><h2>Notifications and display</h2></div><Bell size={20} className="chart-accent" /></div><SettingToggle icon={<Bell size={16} />} label="Risk notifications" description="Show forecast alerts on the dashboard." enabled={preferences.alerts} onToggle={() => toggle('alerts')} /><SettingToggle icon={<MapPin size={16} />} label="Use current location" description="Start route planning near your detected location." enabled={preferences.location} onToggle={() => toggle('location')} /><SettingToggle icon={<Moon size={16} />} label="Compact dashboard" description="Use a denser layout for smaller screens." enabled={preferences.compact} onToggle={() => toggle('compact')} /></section>
      </div>
      <ProviderStatus/>
      <section className="dashboard-card settings-note"><ThermometerSun size={18} /><div><strong>Browser preferences</strong><p>Preferences are saved in this browser.</p></div><button className="route-submit" type="button" onClick={() => { try { savePreferences(preferences); setSaved(true); setError("") } catch { setError("Browser storage is unavailable. Enable it to save preferences.") } }}>{saved ? <><Check size={15} /> Saved</> : <><Save size={15} /> Save settings</>}</button>{error && <p role="alert">{error}</p>}</section>
    </div>
  )
}

function SettingToggle({ icon, label, description, enabled, onToggle }) {
  return <div className="setting-toggle"><div className="setting-icon">{icon}</div><div><strong>{label}</strong><span>{description}</span></div><button type="button" className={`toggle ${enabled ? 'on' : ''}`} aria-pressed={enabled} aria-label={`Toggle ${label}`} onClick={onToggle}><span /></button></div>
}

export default Settings
