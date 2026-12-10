import leafletCode from "leaflet/dist/leaflet.js?raw";
import leafletCss from "leaflet/dist/leaflet.css?raw";

export async function streetMapFile(route) {
  const path = route.geometry.coordinates;
  const bounds = path.reduce(([s,w,n,e],[x,y])=>[Math.min(s,y),Math.min(w,x),Math.max(n,y),Math.max(e,x)],
    [90,180,-90,-180]);
  const [s,w,n,e]=bounds;
  if ((n-s+.008)*(e-w+.008)>.035) throw Error("Choose a shorter route for an offline street download.");
  const query = "[out:json][timeout:20];way[highway]("+[s-.004,w-.004,n+.004,e+.004].join(",")+");out tags geom;";
  const response=await fetch("https://overpass-api.de/api/interpreter?"+new URLSearchParams({data:query}),{signal:AbortSignal.timeout(35000)});
  if(!response.ok) throw Error("Street download unavailable. Retry when connected.");
  const data=await response.json();
  if(data.remark || !data.elements?.length) throw Error("Street coverage unavailable for this route.");
  const streets=data.elements.filter(w=>Array.isArray(w.geometry)).map(w=>[w.tags?.name || w.tags?.["name:ta"] || "",w.geometry.map(p=>[p.lat,p.lon])]);
  const payload=JSON.stringify({streets,path:path.map(([x,y])=>[y,x]),steps:route.steps || []}).replaceAll("<","\\u003c");
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClimateGuard offline streets</title><style>'+leafletCss+
    'body{margin:0;background:#172a40;color:white;font:16px system-ui}#map{height:66vh;background:#e6eef0}section{padding:1rem}</style><div id="map"></div><section><h1>Saved journey</h1><p>Offline streets · Saved '+new Date().toISOString()+' · Tap a street for its name.</p><ol id="steps"></ol></section><script>'+leafletCode.replace(/<\/script/gi,"<\\/script")+
    '</script><script type="application/json" id="data">'+payload+'</script><script>'+
    'const d=JSON.parse(document.getElementById("data").textContent);const map=L.map("map",{preferCanvas:true,maxZoom:20,minZoom:3});map.attributionControl.addAttribution("© OpenStreetMap contributors · openstreetmap.org/copyright");for(const [name,coords] of d.streets){const line=L.polyline(coords,{color:"#64748b",weight:3}).addTo(map);if(name){const label=document.createElement("span");label.textContent=name;line.bindTooltip(label,{sticky:true});line.bindPopup(label.cloneNode(true))}}const route=L.polyline(d.path,{color:"#2563eb",weight:5,interactive:false}).addTo(map);map.fitBounds(route.getBounds(),{padding:[18,18]});for(const pt of [d.path[0],d.path.at(-1)])L.circleMarker(pt,{radius:5}).addTo(map);for(const step of d.steps){const li=document.createElement("li");li.textContent=step.instruction||[step.type,step.modifier,step.road].filter(Boolean).join(" ");document.getElementById("steps").append(li)}</script></html>';
  return new Blob([html],{type:"text/html;charset=utf-8"});
}
