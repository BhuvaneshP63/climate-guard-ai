import {Translated} from "../services/language";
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
  return <section className="dashboard-card cg-history"><header className="page-heading"><h1>{t("Location and journey history")}</h1>
      <button type="button" onClick={()=>{setItems(routeHistory());setEnabled(historyEnabled());setStatus("");}}>{t("Refresh")}</button>
    </header>
    <p><Translated>Keep up to 30 recent journeys on this device.</Translated></p>
    <label><input type="checkbox" checked={enabled} onChange={e => change(() => {
      setHistoryEnabled(e.target.checked); setEnabled(e.target.checked);
    }, "Preference saved.")}/> <Translated>Remember journeys</Translated></label>
    {items.length ? <ol>{items.map(item => <li key={JSON.stringify([item.start,item.destination,item.mode])}>
      {item.start} → {item.destination} · {t(({car:"Car",motorcycle:"Bike",pedestrian:"Walk",bicycle:"Cycle"})[item.mode]||item.mode)} · {new Date(item.time).toLocaleDateString()}</li>)}</ol> : <p><Translated>No recorded journeys.</Translated></p>}
    <button type="button" disabled={!items.length} onClick={() => change(() => {clearHistory(); setItems([]);}, "Journey history cleared.")}><Translated>Clear journey history</Translated></button>
    <h2><Translated>Selected location</Translated></h2><p>{location?.name || t("No location selected.")}</p>
    <button type="button" disabled={!location} onClick={() => updateLocation(null)}>{t("Clear location")}</button>
    <h2>{t("Saved journeys")}</h2><a href="/route"><Translated>View or remove individual saved journeys</Translated></a>
    <p role="status">{t(status)}</p></section>;
}
