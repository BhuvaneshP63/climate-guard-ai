import {direction} from "./directions.js";
import solver from "./offlineRouting.js?raw";
import controls from "./offlineControls.txt?raw";
import leafletCode from "leaflet/dist/leaflet.js?raw";
import leafletCss from "leaflet/dist/leaflet.css?raw";
import {streetQuery} from "./streetQuery.js";

async function fetchStreets(path) {
  const deadline=Date.now()+60000;
  const segments=[];
  let chunk=[],length=0;
  for(const p of path){
    const prev=chunk.at(-1);
    if(prev) length+=Math.hypot(prev[0]-p[0],prev[1]-p[1]);
    chunk.push(p);
    if(length>=0.45 || chunk.length>=2500){
      segments.push(chunk);chunk=[p];length=0;
    }
  }
  if(chunk.length>1) segments.push(chunk);
  if(segments.length<2) return fetchSegment(path,deadline);
  if(segments.length>18) throw Error("Split your journey into shorter trips.");
  const roads=new Map(),rules=new Map();
  for(const section of segments){
    const {streets,restrictions}=await fetchSegment(section,deadline);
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
  const bounds = path.reduce(([s,w,n,e],[x,y])=>[Math.min(s,y),Math.min(w,x),Math.max(n,y),Math.max(e,x)],
    [90,180,-90,-180]);
  const [s,w,n,e]=bounds;
  const query = streetQuery(path,bounds);
  let streets,relations;
  try {
    const endpoint = "https://overpass-api.de/api/interpreter";
    const body = new URLSearchParams({data:query});
    const response = body.toString().length > 7000
      ? await fetch(endpoint,{method:"POST",body,signal:limit(55000)})
      : await fetch(endpoint+"?"+body,{signal:limit(query.includes("around:")?55000:23000)});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.remark) throw Error();
    relations=data.elements;
    streets = data.elements.filter(w=>w.type==="way" && Array.isArray(w.geometry)).map(w=>[w.tags?.name || w.tags?.["name:ta"] || "",w.geometry.map(p=>[p.lat,p.lon]),w.nodes,w.tags,w.id]);
  } catch {
    // Limit the raw OSM extract to a small area to keep downloads manageable.
    if ((n-s+.008)*(e-w+.008) > .001) throw Error("Street service is busy. Try again or download the route outline.");
    const params = new URLSearchParams({bbox:[w-.004,s-.004,e+.004,n+.004].join(",")});
    const response = await fetch("https://api.openstreetmap.org/api/0.6/map.json?"+params,{signal:limit(30000)});
    if (!response.ok) throw Error("Street download unavailable. Try again later.");
    const {elements} = await response.json();
    relations=elements;
    const nodes = new Map(elements.filter(e=>e.type==="node").map(node=>[node.id,[node.lat,node.lon]]));
    streets = elements.filter(e=>e.type==="way" && e.tags?.highway && e.nodes?.every(id=>nodes.has(id)))
      .map(way=>[way.tags.name || way.tags["name:ta"] || "", way.nodes.map(id=>nodes.get(id)),way.nodes,way.tags,way.id]);
  }
  if (!streets.length) throw Error("Street coverage unavailable for this route.");
  return {streets,restrictions:relations.filter(r=>r.type==="relation" && r.tags?.type==="restriction" && r.members)};
}

export async function streetMapFile(route,mode,stops=[],routes=[],language="en",quick=false) {
  const path=route.geometry.coordinates;
  const {streets=[],restrictions=[]}=quick?{}:await fetchStreets(path).catch(()=>({}));
  const journeys=[route,...routes.filter(r=>r.routeNumber!==route.routeNumber)].map(r=>({
    path:r.geometry.coordinates.map(([x,y])=>[y,x]),steps:(r.steps||[]).map(step=>({instruction:direction(step,language==="ta")})),number:r.routeNumber,
    km:r.distanceKm,minutes:Math.round(r.durationMinutes)
  }));
  const payload=JSON.stringify({streets,restrictions,mode,stops,journeys,language}).replaceAll("<","\\u003c");
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClimateGuard offline streets</title><style>'+leafletCss+
    'body{margin:0;background:#102437;color:white;font:16px system-ui}#map{height:55vh;background:#e6eef0}section{padding:1rem;max-width:800px;margin:auto}button,select,input{max-width:100%;padding:.7rem;margin:.25rem;border-radius:.5rem;font:inherit}button{background:#a9efdf;border:0;color:#102437}button:disabled{opacity:.5}li{margin:.5rem}</style><div id="map"></div><section><h2 id="heading"></h2><select id="choices"></select><p id="coverage"></p><label><span id="importLabel"></span><input id="import" type="file" accept=".osm,.xml"/></label><p id="warning"></p><time>'+new Date().toISOString()+'</time><br><button id="pick"></button> <button id="restore"></button><p role="status" id="feedback"></p><ol id="steps"></ol></section><script>'+leafletCode.replace(/<\/script/gi,"<\\/script")+
    '</script><script type="application/json" id="data">'+payload+'</script><script>'+
    solver.replace("export function","function")+controls+'</script></html>';
  return {file:new Blob([html],{type:"text/html;charset=utf-8"}),hasStreets:streets.length>0};
}
