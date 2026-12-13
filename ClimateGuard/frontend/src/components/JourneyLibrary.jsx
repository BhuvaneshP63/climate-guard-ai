import {valid} from "../services/sharedJourney";
import {syncSubscriptions} from "../services/backgroundAlerts";
import {Translated} from "../services/language";
import SavedAlerts from "./SavedAlerts";
import {useState} from "react";

const storageKey = "climateguard.savedJourneys";
export default function JourneyLibrary({journey,route}) {
  const [saved,setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "[]").filter(valid); } catch { return []; }
  });
  const [message,setMessage] = useState("");
  const url = value => {
    const link = new URL("/route", location.origin);
    const {mode,start,destination,stops}=value;
    link.hash = new URLSearchParams({journey: JSON.stringify({mode,start,destination,stops})}).toString();
    return link.href;
  };
  function persist(rows) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(rows));
      setSaved(rows);
      if(saved.some(j=>j.background) || rows.some(j=>j.background)){
        syncSubscriptions(rows).then(state=>setMessage({
          periodic:"Browser schedules background checks. Delivery times vary.",
          open:"This browser checks only while ClimateGuard is open.",
          off:"Device notifications turned off."
        }[state])).catch(()=>setMessage("Could not update notifications. Check browser permissions."));
      }
      return true;
    }
    catch { setMessage("This browser could not save your changes."); return false; }
  }
  return <section aria-label="Saved journeys">
    <div className="journey-actions">
    <button type="button" disabled={!valid(journey)} onClick={() => {
      if (persist([{...journey,line:route?.geometry?.coordinates},...saved.filter(item => url(item) !== url(journey))])) setMessage("Journey saved on this device.");
    }}><Translated>Save journey</Translated></button>
    <button type="button" disabled={!valid(journey)} onClick={async () => {
      try { await navigator.clipboard.writeText(url(journey)); setMessage("Journey link copied, including your stops."); }
      catch { setMessage(url(journey)); }
    }}><Translated>Copy journey link</Translated></button>
    </div>
    <p role="status" style={{overflowWrap:"anywhere"}}><Translated>{message}</Translated></p>
    {saved.map((item,index) => <div key={index}><a href={url(item)} onClick={event => {
      event.preventDefault(); location.assign(url(item)); location.reload();
    }}>{item.start.name} → {item.destination.name} ({item.mode})</a>{" "}
      <button type="button" onClick={() => persist(saved.filter((_,i) => i !== index))}><Translated>Remove</Translated></button>
      {item.line && <label><input type="checkbox" checked={!!item.watch} onChange={e=>persist(saved.map((v,i)=>i===index?{...v,watch:e.target.checked}:v))}/> <Translated>Check official alerts while planner is open</Translated></label>}
      {item.line && <label><input type="checkbox" checked={!!item.background} onChange={async e=>{
        const enable=e.target.checked;
        if(enable && (!navigator.serviceWorker || !window.Notification ||
          await Notification.requestPermission()!=="granted")){
          setMessage("Notifications unavailable. Check site permissions.");return;
        }
        persist(saved.map((v,i)=>i===index?{...v,background:enable}:v));
      }}/> <Translated>Notify me about official notices for this route</Translated></label>}
      {item.line && <small><Translated>Shares this saved route with ClimateGuard for checks. Alerts may appear on your lock screen. Background delivery depends on browser support.</Translated></small>}
      {item.watch && item.line && <SavedAlerts journey={item}/>}</div>)}
  </section>;
}
