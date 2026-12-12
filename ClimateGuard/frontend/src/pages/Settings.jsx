import {Translated} from "../services/language";
import ProviderStatus from "../components/ProviderStatus";
import LocationMap from '../components/LocationMap'
import { Bell, Check, MapPin, Moon, Save, Settings as SettingsIcon, ThermometerSun } from 'lucide-react'
import { useState } from 'react'

import { readPreferences, savePreferences } from "../services/preferences"

function Settings() {
  const [light,setLight]=useState(()=>document.documentElement.dataset.theme==="light")
  const [saved, setSaved] = useState(false)
  const [preferences, setPreferences] = useState(readPreferences)
  const [error, setError] = useState('')

  function toggle(key) {
    setPreferences((current) => ({ ...current, [key]: !current[key] }))
    setSaved(false)
  }

  return (
    <div className="data-page">
      <div className="page-heading"><div><span className="dashboard-eyebrow"><Translated>PREFERENCES</Translated></span><h1><Translated>Settings</Translated></h1><p><Translated>Make ClimateGuard fit the way you plan and travel.</Translated></p></div><SettingsIcon size={24} className="chart-accent" /></div>
      <div className="settings-grid">
        <section className="dashboard-card settings-card"><h2><Translated>Appearance</Translated></h2>
          <label><input type="checkbox" checked={light} onChange={e=>{
            const theme=e.target.checked?"light":"dark"
            document.documentElement.dataset.theme=theme
            setLight(e.target.checked)
            try{localStorage.setItem("climateguard.theme",theme)}catch{setError("Browser storage is unavailable. Enable it to save preferences.")}
          }}/><Translated>Light mode</Translated></label>
          <a href="/reports"><Translated>Community road reports</Translated></a>
        </section>
        <section className="dashboard-card settings-card"><div className="card-header"><div><span className="card-label"><Translated>TRAVEL PROFILE</Translated></span><h2><Translated>Default journey</Translated></h2></div><MapPin size={20} className="chart-accent" /></div><LocationMap /><label className="settings-field"><Translated>Temperature unit</Translated><select value={preferences.unit} onChange={e => { setPreferences({ ...preferences, unit: e.target.value }); setSaved(false) }}><option value="Celsius"><Translated>Celsius</Translated></option><option value="Fahrenheit"><Translated>Fahrenheit</Translated></option></select></label></section>
  <section className="dashboard-card settings-card"><div className="card-header"><div><span className="card-label"><Translated>APP BEHAVIOUR</Translated></span><h2><Translated>Notifications and display</Translated></h2></div><Bell size={20} className="chart-accent" /></div><SettingToggle icon={<Bell size={16} />} label="Risk notifications" description="Show forecast alerts on the dashboard." enabled={preferences.alerts} onToggle={() => toggle('alerts')} /><SettingToggle icon={<MapPin size={16} />} label="Use current location" description="Start route planning near your detected location." enabled={preferences.location} onToggle={() => toggle('location')} /><SettingToggle icon={<Moon size={16} />} label="Compact dashboard" description="Use a denser layout for smaller screens." enabled={preferences.compact} onToggle={() => toggle('compact')} /></section>
      </div>
      <ProviderStatus/>
      <section className="dashboard-card settings-note"><ThermometerSun size={18} /><div><strong><Translated>Browser preferences</Translated></strong><p><Translated>Preferences are saved in this browser.</Translated></p></div><button className="route-submit" type="button" onClick={() => { try { savePreferences(preferences); setSaved(true); setError("") } catch { setError("Browser storage is unavailable. Enable it to save preferences.") } }}>{saved ? <><Check size={15} /> <Translated>Saved</Translated></> : <><Save size={15} /> <Translated>Save settings</Translated></>}</button>{error && <p role="alert"><Translated>{error}</Translated></p>}</section>
    </div>
  )
}

function SettingToggle({ icon, label, description, enabled, onToggle }) {
  return <div className="setting-toggle"><div className="setting-icon">{icon}</div><div><strong><Translated>{label}</Translated></strong><span><Translated>{description}</Translated></span></div><button type="button" className={`toggle ${enabled ? 'on' : ''}`} aria-pressed={enabled} aria-label={`Toggle ${label}`} onClick={onToggle}><span /></button></div>
}

export default Settings
