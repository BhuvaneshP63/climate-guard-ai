import {direction} from "./directions.js";
import solver from "./offlineRouting.js?raw";
import controls from "./offlineControls.txt?raw";
import leafletCode from "leaflet/dist/leaflet.js?raw";
import leafletCss from "leaflet/dist/leaflet.css?raw";
import {streetQuery,parseStreets} from "./streetQuery.js";

async function fetchStreets(path) {
  // This dated ODbL extract covers only the Coimbatore–Saravanampatti area.
  if (path.every(([x,y])=>x>=76.95 && x<=77.01 && y>=11.01 && y<=11.085)) {
    try {
      const response=await fetch("/assets/coimbatore-20261213.bin");
      if (!response.ok) throw Error("Local extract unavailable");
      const stream=response.body.pipeThrough(new DecompressionStream("gzip"));
      const pack=await new Response(stream).json();
      if (pack.streets?.length && pack.osmBase) return pack;
    } catch { /* Older browsers can still request a live extract. */ }
  }

  const segments=[];
  let chunk=[],length=0;
  for(const p of path){
    const prev=chunk.at(-1);
    if(prev) length+=Math.hypot(prev[0]-p[0],prev[1]-p[1]);
    chunk.push(p);
    if(length>=0.05 || chunk.length>=2500){
      segments.push(chunk);chunk=[p];length=0;
    }
  }
  if(chunk.length>1) segments.push(chunk);
  const deadline=Date.now()+Math.min(300000,80000*Math.max(1,segments.length));
  if(!segments.length) throw Error("Empty route");
  if(segments.length>50) throw Error("Split your journey into shorter trips.");
  const roads=new Map(),rules=new Map();
  const queue=segments.map(section=>({section,split:true}));
  while(queue.length){
    const {section,split}=queue.shift();
    let result;
    try {
      result=await fetchSegment(section,deadline);
    } catch(error) {
      if (!split || section.length<3 || !error.retrySmaller || Date.now()>=deadline) throw error;
      const mid=Math.floor(section.length/2);
      queue.unshift({section:section.slice(0,mid+1)},{section:section.slice(mid)});
      continue;
    }
    const {streets,restrictions}=result;
    for(const way of streets) roads.set(way[4],way);
    for(const rule of restrictions) rules.set(rule.id,rule);
    if(roads.size>35000) throw Error("Street extract too large.");
  }
  return {streets:[...roads.values()],restrictions:[...rules.values()]};
}

async function fetchSegment(path,deadline) {
  function limit(ms) {
    const remaining=deadline-Date.now();
    if(remaining<=0) throw Error("Street download timed out.");
    return AbortSignal.timeout(Math.min(ms,remaining));
  }
  const body = new URLSearchParams({data:streetQuery(path)});
  const endpoint = "https://maps.vk.com/osm/tools/overpass/api/interpreter";
  const options = {signal:limit(48000),credentials:"omit",referrerPolicy:"no-referrer"};
  const response = await fetch(endpoint+"?"+body,options);
  if (!response.ok) {
    const error=Error("Street download unavailable. Try again later.");
    error.retrySmaller=response.status===504;
    throw error;
  }
  return parseStreets(await response.json());
}

export async function streetMapFile(route,mode,stops=[],routes=[],language="en",quick=false) {
  const path=route.geometry.coordinates;
  const {streets=[],restrictions=[],osmBase}=quick?{}:await fetchStreets(path).catch(()=>({}));
  const journeys=[route,...routes.filter(r=>r.routeNumber!==route.routeNumber)].map(r=>({
    path:r.geometry.coordinates.map(([x,y])=>[y,x]),steps:(r.steps||[]).map(step=>({instruction:direction(step,language==="ta")})),number:r.routeNumber,
    km:r.distanceKm,minutes:Math.round(r.durationMinutes)
  }));
  const payload=JSON.stringify({streets,restrictions,osmBase,mode,stops,journeys,language}).replaceAll("<","\\u003c");
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClimateGuard offline streets</title><style>'+leafletCss+
    'body{margin:0;background:#102437;color:white;font:16px system-ui}#map{height:55vh;background:#e6eef0}section{padding:1rem;max-width:800px;margin:auto}button,select,input{max-width:100%;padding:.7rem;margin:.25rem;border-radius:.5rem;font:inherit}button{background:#a9efdf;border:0;color:#102437}button:disabled{opacity:.5}li{margin:.5rem}</style><div id="map"></div><section><h2 id="heading"></h2><select id="choices"></select><p id="coverage"></p><small id="snapshot"></small> <a style="color:#a9efdf" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL 1.0</a><label><span id="importLabel"></span><input id="import" type="file" accept=".osm,.xml"/></label><p id="warning"></p><time>'+new Date().toISOString()+'</time><br><button id="pick"></button> <button id="restore"></button><p role="status" id="feedback"></p><ol id="steps"></ol></section><script>'+leafletCode.replace(/<\/script/gi,"<\\/script")+
    '</script><script type="application/json" id="data">'+payload+'</script><script>'+
    solver.replace("export function","function")+controls+'</script></html>';
  return {file:new Blob([html],{type:"text/html;charset=utf-8"}),hasStreets:streets.length>0};
}
