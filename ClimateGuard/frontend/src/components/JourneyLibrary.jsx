import {Translated} from "../services/language";
import SavedAlerts from "./SavedAlerts";
import {useState} from "react";

const storageKey = "climateguard.savedJourneys";
const modes = ["car", "motorcycle", "bicycle", "pedestrian"];
const validEnd = end => end && typeof end.name === "string" && end.name.trim().length > 0 &&
  end.name.length <= 200 && (end.place == null || (Number.isFinite(end.place.latitude) &&
  Math.abs(end.place.latitude) <= 90 && Number.isFinite(end.place.longitude) && Math.abs(end.place.longitude) <= 180));
function valid(journey) {
  return journey && modes.includes(journey.mode) && validEnd(journey.start) && validEnd(journey.destination) &&
    Array.isArray(journey.stops) && journey.stops.length <= 8 && journey.stops.every(stop => validEnd(stop) && stop.place);
}
export function sharedJourney() {
  try {
    const value = JSON.parse(new URLSearchParams(location.hash.slice(1)).get("journey"));
    return valid(value) ? value : null;
  } catch { return null; }
}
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
    try { localStorage.setItem(storageKey, JSON.stringify(rows)); setSaved(rows); return true; }
    catch { setMessage("This browser could not save your changes."); return false; }
  }
  return <section aria-label="Saved journeys">
    <button type="button" disabled={!valid(journey)} onClick={() => {
      if (persist([{...journey,line:route?.geometry?.coordinates},...saved.filter(item => url(item) !== url(journey))])) setMessage("Journey saved on this device.");
    }}><Translated>Save journey</Translated></button>
    <button type="button" disabled={!valid(journey)} onClick={async () => {
      try { await navigator.clipboard.writeText(url(journey)); setMessage("Journey link copied, including your stops."); }
      catch { setMessage(url(journey)); }
    }}><Translated>Copy journey link</Translated></button>
    <p role="status" style={{overflowWrap:"anywhere"}}><Translated>{message}</Translated></p>
    {saved.map((item,index) => <div key={index}><a href={url(item)} onClick={event => {
      event.preventDefault(); location.assign(url(item)); location.reload();
    }}>{item.start.name} → {item.destination.name} ({item.mode})</a>{" "}
      <button type="button" onClick={() => persist(saved.filter((_,i) => i !== index))}><Translated>Remove</Translated></button>
      {item.line && <label><input type="checkbox" checked={!!item.watch} onChange={e=>persist(saved.map((v,i)=>i===index?{...v,watch:e.target.checked}:v))}/> <Translated>Check official alerts while planner is open</Translated></label>}
      {item.watch && item.line && <SavedAlerts journey={item}/>}</div>)}
  </section>;
}
