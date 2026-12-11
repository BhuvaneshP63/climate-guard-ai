import {useState} from "react";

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
    fields:["durationMillis","distanceMeters"]});
  if (!Number.isFinite(routes?.[0]?.durationMillis)) throw Error();
  return Math.ceil(routes[0].durationMillis/60000)+" min · "+(routes[0].distanceMeters/1000).toFixed(1)+" km";
}
export default function TripForecast({route,mode,stops}) {
  const [date,setDate]=useState("");
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  async function check() {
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
  return <details><summary>Departure time and checkpoint outlook</summary>
    <label>Departure (local time, optional) <input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label>
    <button type="button" disabled={busy || !!date && Date.parse(date)<Date.now()} onClick={check}>{busy?"Checking…":"Check journey"}</button>
    {result?.route===route && date===result.date && <section aria-live="polite">
      {mode==="car" && <><h3>Google driving estimate with traffic</h3><p>Google may select a different road route.</p>{result.denied && <p>Google denied Routes API access for this website. Traffic time is unavailable.</p>}<p>Leave now · {result.now||"Unavailable"}</p>{date && <p>Leave later · {result.later||"Unavailable"}</p>}</>}
      <h3>Open-Meteo hourly outlook</h3><p>Arrival times use average speed along the selected route.</p>
      {result.weather ? <ol>{result.weather.map(({time,temp,rain},i)=><li key={i}>{new Date(time).toLocaleString()} · {Number.isFinite(temp) && Number.isFinite(rain) ?
        temp+" °C feels like · "+rain+" mm hourly rain · Heat "+["LOW","MODERATE","HIGH","CRITICAL"][[30,35,40].filter(n=>temp>=n).length] : "Status unknown"}</li>)}</ol> : <p>Forecast unavailable.</p>}
    </section>}
  </details>;
}
