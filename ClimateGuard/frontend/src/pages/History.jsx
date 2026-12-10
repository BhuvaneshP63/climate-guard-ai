import {useLanguage} from "../services/language";
import {useState} from "react";
import {useLocationContext} from "../context/LocationContext";
import {clearHistory, historyEnabled, routeHistory, setHistoryEnabled} from "../services/routeHistory";

export default function History() {
  const {t}=useLanguage();
  const {location, updateLocation} = useLocationContext();
  const [items,setItems] = useState(routeHistory);
  const [enabled,setEnabled] = useState(historyEnabled);
  const [status,setStatus] = useState("");
  function change(action, message) {
    try { action(); setStatus(message); } catch { setStatus("Browser storage is unavailable."); }
  }
  return <section className="dashboard-card"><h1>{t("Location and journey history")}</h1>
    <p>Keep up to 30 recent journeys on this device.</p>
    <label><input type="checkbox" checked={enabled} onChange={e => change(() => {
      setHistoryEnabled(e.target.checked); setEnabled(e.target.checked);
    }, "Preference saved.")}/> Remember journeys</label>
    {items.length ? <ol>{items.map(item => <li key={JSON.stringify([item.start,item.destination,item.mode])}>
      {item.start} → {item.destination} · {item.mode} · {new Date(item.time).toLocaleDateString()}</li>)}</ol> : <p>No recorded journeys.</p>}
    <button type="button" disabled={!items.length} onClick={() => change(() => {clearHistory(); setItems([]);}, "Journey history cleared.")}>Clear journey history</button>
    <h2>Selected location</h2><p>{location?.name || "No location selected."}</p>
    <button type="button" disabled={!location} onClick={() => updateLocation(null)}>{t("Clear location")}</button>
    <h2>{t("Saved journeys")}</h2><a href="/route">View or remove individual saved journeys</a>
    <p role="status">{status}</p></section>;
}
