import {useLanguage} from "../services/language";
import {useState} from "react";

const translation = {
  "Choose a future departure time.": "எதிர்கால நேரத்தைத் தேர்வு செய்யவும்.",
  "Departure time and checkpoint outlook": "புறப்படும் நேரமும் வழியிலுள்ள வானிலையும்",
  "Departure (local time, optional)": "புறப்படும் நேரம் (உள்ளூர் நேரம், விருப்பத்தேர்வு)",
  "Check journey": "பயணத்தைச் சரிபார்",
  "Checking…": "சரிபார்க்கப்படுகிறது…",
  "Google driving estimate with traffic": "போக்குவரத்தைக் கணக்கில் கொண்ட Google பயண நேரம்",
  "Google may select a different road route.": "Google வேறு வழியைத் தேர்வு செய்யலாம்.",
  "Google denied Routes API access for this website. Traffic time is unavailable.": "இந்தத் தளத்திற்கு Google Routes API அனுமதி இல்லை. பயண நேரத்தைக் கணக்கிட முடியவில்லை.",
  "Leave now": "இப்போது புறப்பட்டால்",
  "Leave later": "பிறகு புறப்பட்டால்",
  "Unavailable": "கிடைக்கவில்லை",
  "Open-Meteo hourly outlook": "Open-Meteo மணிநேர வானிலை",
  "Arrival times use average speed along the selected route.": "தேர்ந்தெடுத்த வழியின் சராசரி வேகத்தில் வருகை நேரம் கணக்கிடப்படுகிறது.",
  "Forecast unavailable.": "வானிலை முன்னறிவிப்பு கிடைக்கவில்லை.",
  "Status unknown": "நிலை தெரியவில்லை",
  " °C feels like · ": " °C உணரும் வெப்பநிலை · ",
  " mm hourly rain · Heat ": " மி.மீ. மணிநேர மழை · வெப்பம் ",
  "LOW": "குறைவு",
  "MODERATE": "மிதம்",
  "HIGH": "அதிகம்",
  "CRITICAL": "மிக அதிகம்"
};

async function forecast(route, departure) {
  const path = route.geometry.coordinates;
  const distances = [0];
  for (let i=1; i<path.length; i++) {
    const [x,y] = path[i];
    distances.push(distances[i-1] + Math.hypot(y-path[i-1][1], (x-path[i-1][0])*Math.cos(y*Math.PI/180)));
  }
  const count = Math.min(5,path.length);
  const points = Array.from({length:count}, (_,i)=>Math.round(i*(path.length-1)/(count-1)));
  const params = new URLSearchParams({latitude:points.map(i=>path[i][1]).join(","),
    longitude:points.map(i=>path[i][0]).join(","),hourly:"apparent_temperature,precipitation",forecast_days:7,timeformat:"unixtime"});
  const response = await fetch("https://api.open-meteo.com/v1/forecast?"+params,{signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw Error("Forecast unavailable");
  const data = await response.json();
  return points.map((index,i)=>{
    const time = departure + route.durationMinutes*60000*distances[index]/(distances.at(-1)||1);
    const hourly = data[i]?.hourly;
    const hour = hourly?.time.indexOf(Math.floor(time/3600000)*3600);
    return {time,temp:hourly?.apparent_temperature?.[hour],rain:hourly?.precipitation?.[hour]};
  });
}
async function drivingTime(route, stops, departureTime) {
  const {Route} = await window.google.maps.importLibrary("routes");
  const position=([lng,lat])=>({lat,lng});
  const path=route.geometry.coordinates;
  const {routes}=await Route.computeRoutes({origin:position(path[0]),destination:position(path.at(-1)),
    intermediates:stops.map(({place})=>({location:{lat:place.latitude,lng:place.longitude}})),
    travelMode:"DRIVING",routingPreference:"TRAFFIC_AWARE",...(departureTime?{departureTime:new Date(departureTime)}:{}),
    computeAlternativeRoutes:stops.length===0,
    fields:["durationMillis","distanceMeters","staticDurationMillis"]});
  if (!Number.isFinite(routes?.[0]?.durationMillis)) throw Error();
  return routes.filter(r=>Number.isFinite(r.durationMillis)).sort((a,b)=>a.durationMillis-b.durationMillis);
}
export default function TripForecast({route,mode,stops}) {
  const {language} = useLanguage();
  const local = text => language === "ta" ? translation[text] || text : text;
  const [date,setDate]=useState("");
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  const [past,setPast] = useState(false);
  async function check() {
    if (date && Date.parse(date)<Date.now()) {
      setPast(true);
      return;
    }
    setBusy(true);
    const departure=date?Date.parse(date):Date.now();
    const jobs=[forecast(route,departure)];
    if (mode==="car" && window.google?.maps) {
      jobs.push(drivingTime(route,stops,null));
      if(date) jobs.push(drivingTime(route,stops,departure));
    }
    const [weather,now,later]=await Promise.allSettled(jobs);
    setResult({date,route,weather:weather.value,now:now?.value,later:later?.value,denied:[now,later].some(r=>String(r?.reason).includes("PERMISSION_DENIED"))});
    setBusy(false);
  }
  function timings(options) {
    if(!options?.length) return local("Unavailable");
    return options.map((r,i)=>{
      const delay=Number.isFinite(r.staticDurationMillis)?Math.round((r.durationMillis-r.staticDurationMillis)/60000):null;
      return <span key={i} style={{display:"block"}}>
        {i===0&&options.length>1&&<strong>{language==="ta"?"விரைவான வழி · ":"Fastest with traffic · "}</strong>}
        {r.description||("Google "+(i+1))} · {Math.ceil(r.durationMillis/60000)} min · {(r.distanceMeters/1000).toFixed(1)} km
        {delay!==null && <> · {delay>0?"+":""}{delay} {language==="ta"?"நிமிடம் வழக்கமான நேரத்துடன் ஒப்பிடுகையில்":"min vs usual"}</>}
      </span>;
    });
  }
  return <details><summary>{local("Departure time and checkpoint outlook")}</summary>
    <label>{local("Departure (local time, optional)")} <input type="datetime-local" value={date} onChange={e=>{setDate(e.target.value);setPast(false);}}/></label>
    <button type="button" disabled={busy} onClick={check}>{busy?local("Checking…"):local("Check journey")}</button>
    {past && <p role="alert">{local("Choose a future departure time.")}</p>}
    {!past && result?.route===route && date===result.date && <section aria-live="polite">
      {mode==="car" && <><h3>{local("Google driving estimate with traffic")}</h3><p>{local("Google may select a different road route.")}</p>{result.denied && <p>{local("Google denied Routes API access for this website. Traffic time is unavailable.")}</p>}<p>{local("Leave now")} · {timings(result.now)}</p>{date && <p>{local("Leave later")} · {timings(result.later)}</p>}</>}
      <h3>{local("Open-Meteo hourly outlook")}</h3><p>{local("Arrival times use average speed along the selected route.")}</p>
      {result.weather ? <ol>{result.weather.map(({time,temp,rain},i)=><li key={i}>{new Date(time).toLocaleString()} · {Number.isFinite(temp) && Number.isFinite(rain) ?
        temp+local(" °C feels like · ")+rain+local(" mm hourly rain · Heat ")+[local("LOW"),local("MODERATE"),local("HIGH"),local("CRITICAL")][[30,35,40].filter(n=>temp>=n).length] : local("Status unknown")}</li>)}</ol> : <p>{local("Forecast unavailable.")}</p>}
    </section>}
  </details>;
}
