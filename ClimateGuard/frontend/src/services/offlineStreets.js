import centreBounds from "./centreBounds.json";
import {collectStreets} from "./collectStreets.js";
import {direction} from "./directions.js";
import solver from "./offlineRouting.js?raw";
import controls from "./offlineControls.txt?raw";
import leafletCode from "leaflet/dist/leaflet.js?raw";
import leafletCss from "leaflet/dist/leaflet.css?raw";
import {streetQuery,parseStreets} from "./streetQuery.js";

const cacheByPath=new WeakMap();
async function fetchStreets(path,progress) {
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

  const area=Object.keys(centreBounds).find(name=>{
    const [south,west,north,east]=centreBounds[name];
    return path.length && path.every(([x,y])=>x>=west && x<=east && y>=south && y<=north);
  });
  if(area){
    try {
      const response=await fetch("/assets/tn-centres-v1.bin");
      if(!response.ok) throw Error("Local extract unavailable");
      const stream=response.body.pipeThrough(new DecompressionStream("gzip"));
      const pack=(await new Response(stream).json()).packs[area];
      if(pack?.streets?.length && pack.osmBase) return pack;
    } catch { /* Keep the live download option for older browsers. */ }
  }
  if(!cacheByPath.has(path)) cacheByPath.set(path,new Map());
  const deadline=Date.now()+300000;
  return collectStreets(path,section=>fetchSegment(section,deadline),cacheByPath.get(path),progress);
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
    error.stop=[401,403,429].includes(response.status);
    throw error;
  }
  return parseStreets(await response.json());
}

export async function streetMapFile(route,mode,stops=[],routes=[],language="en",quick=false,progress) {
  const path=route.geometry.coordinates;
  const {streets=[],restrictions=[],osmBase,missing=[]}=quick?{}:await fetchStreets(path,progress);
  const journeys=[route,...routes.filter(r=>r.routeNumber!==route.routeNumber)].map(r=>({
    path:r.geometry.coordinates.map(([x,y])=>[y,x]),steps:(r.steps||[]).map(step=>({instruction:direction(step,language==="ta")})),number:r.routeNumber,
    km:r.distanceKm,minutes:Math.round(r.durationMinutes)
  }));
  const payload=JSON.stringify({streets,restrictions,osmBase,missing,mode,stops,journeys,language}).replaceAll("<","\\u003c");
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClimateGuard offline streets</title><style>'+leafletCss+
    'body{margin:0;background:#102437;color:white;font:16px system-ui}#map{height:55vh;background:#e6eef0}section{padding:1rem;max-width:800px;margin:auto}button,select,input{max-width:100%;padding:.7rem;margin:.25rem;border-radius:.5rem;font:inherit}button{background:#a9efdf;border:0;color:#102437}button:disabled{opacity:.5}li{margin:.5rem}</style><div id="map"></div><section><h2 id="heading"></h2><select id="choices"></select><p id="coverage"></p><small id="snapshot"></small> <a style="color:#a9efdf" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL 1.0</a><label><span id="importLabel"></span><input id="import" type="file" accept=".osm,.xml"/></label><p id="warning"></p><time>'+new Date().toISOString()+'</time><br><button id="pick"></button> <button id="restore"></button><p role="status" id="feedback"></p><ol id="steps"></ol></section><script>'+leafletCode.replace(/<\/script/gi,"<\\/script")+
    '</script><script type="application/json" id="data">'+payload+'</script><script>'+
    solver.replace("export function","function")+controls+'</script></html>';
  return {file:new Blob([html],{type:"text/html;charset=utf-8"}),partial:missing.length>0 && streets.length>0,hasStreets:streets.length>0};
}
