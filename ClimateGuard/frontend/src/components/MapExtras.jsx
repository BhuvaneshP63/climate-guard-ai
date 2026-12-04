import { addRouteOverlays } from "../services/googleRouteOverlays";
import { useEffect, useRef, useState } from "react";
import { offlineMap } from "../services/offlineMap";

const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
let loading;
function googleMaps() {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (!loading) loading = new Promise((resolve,reject) => {
    const script = document.createElement("script");
    window.climateGuardMapsReady = () => { delete window.climateGuardMapsReady; resolve(window.google.maps); };
    script.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({key,loading:"async",callback:"climateGuardMapsReady"});
    script.onerror = () => { loading = null; script.remove(); delete window.climateGuardMapsReady; reject(Error("Google Maps could not load.")); };
    document.head.appendChild(script);
  });
  return loading;
}

export function GooglePanel({view, path, name, route, navPosition}) {
  const host = useRef(null);
  const [status,setStatus] = useState("");
  const [place,setPlace] = useState(null);
  const [trafficMap,setTrafficMap] = useState(null);
  useEffect(() => {
    if (!trafficMap || !navPosition) return;
    const [lat,lng] = navPosition.point;
    const center = {lat,lng};
    const maps = window.google.maps;
    const radius = new maps.Circle({map:trafficMap,center,radius:navPosition.accuracy,
      strokeColor:"#1778d4",strokeWeight:1,fillColor:"#1778d4",fillOpacity:.12});
    const dot = new maps.Marker({map:trafficMap,position:center,title:"Device estimate",
      icon:{path:maps.SymbolPath.CIRCLE,scale:8,fillColor:"#1778d4",fillOpacity:1,strokeColor:"white",strokeWeight:2}});
    return () => {radius.setMap(null);dot.setMap(null);};
  }, [trafficMap,navPosition]);
  const [lng,lat] = path.at(-1);
  useEffect(() => {
    if (!key || !["Google road map","Satellite","Traffic","Place reviews"].includes(view)) return;
    let active=true, layer, clearRoute;
    setStatus("Loading…"); setPlace(null);
    async function load() {
      const maps=await googleMaps();
      if (!active) return;
      if (["Google road map","Satellite","Traffic"].includes(view)) {
        const {Map,TrafficLayer}=await maps.importLibrary("maps");
        if (!active) return;
        const map=new Map(host.current,{center:{lat,lng},zoom:13,mapTypeId:view==="Satellite"?"hybrid":"roadmap",gestureHandling:"greedy"});
        const bounds=new maps.LatLngBounds();
        for (const [x,y] of path) bounds.extend({lat:y,lng:x});
        if (!bounds.getNorthEast().equals(bounds.getSouthWest())) map.fitBounds(bounds);
        clearRoute = addRouteOverlays(maps,map,path,route);
        setTrafficMap(map);
        if (view==="Traffic") { layer=new TrafficLayer(); layer.setMap(map); }
        setStatus(view==="Traffic" ? "Traffic colours appear where Google has coverage." : "");
      } else {
        const {Place}=await maps.importLibrary("places");
        const {places}=await Place.searchByText({textQuery:name,fields:["displayName","location","id"],locationBias:{center:{lat,lng},radius:500},maxResultCount:1});
        if (!active) return;
        const match=places[0];
        if (!match || Math.hypot(match.location.lat()-lat,(match.location.lng()-lng)*Math.cos(lat*Math.PI/180))*111320>750) {
          setStatus("No nearby matching place found."); return;
        }
        await match.fetchFields({fields:["reviews","rating","googleMapsURI","attributions"]});
        if (!active) return;
        setPlace(match); setStatus(match.reviews?.length ? "" : "No reviews returned for this place.");
      }
    }
    load().catch(()=>{if(active)setStatus("Map provider unavailable. Select Road map to continue.");});
    return ()=>{ active=false; clearRoute?.(); layer?.setMap(null); setTrafficMap(null); };
  },[view,path,name,lat,lng,route]);
  if (!key) return <p>Google Maps integration requires a configured browser API key.</p>;
  if (["Google road map","Satellite","Traffic"].includes(view)) return <><div className="provider-map" ref={host}/><p role="status">{status}</p></>;
  if (view==="Place reviews") return <><p role="status">{status}</p>{place && <section>
    <a href={place.googleMapsURI} target="_blank" rel="noreferrer">{place.displayName} · Google Maps</a>
    {place.attributions?.map((a,i)=><p key={i}>{a.provider}</p>)}
    {place.reviews?.map((r,i)=><article key={i}><strong><a href={r.authorAttribution?.uri}>{r.authorAttribution?.displayName}</a> · {r.rating}/5</strong><p>{r.text}</p></article>)}
  </section>}</>;
  const point=([x,y])=>[y,x].join(",");
  const params=new URLSearchParams({key});
  const endpoint={Satellite:"view","Street View":"streetview","Public transit":"directions"}[view];
  if(view==="Satellite"){params.set("center",point(path.at(-1)));params.set("zoom","16");params.set("maptype","satellite");}
  if(view==="Street View")params.set("location",point(path.at(-1)));
  if(view==="Public transit"){params.set("origin",point(path[0]));params.set("destination",point(path.at(-1)));params.set("mode","transit");}
  return <><iframe title={view} className="provider-map" referrerPolicy="strict-origin-when-cross-origin" src={"https://www.google.com/maps/embed/v1/"+endpoint+"?"+params}/>
    {view==="Public transit" && <small>Transit searches between the endpoints. Availability depends on local schedules.</small>}</>;
}

export default function MapExtras({route,previewPath,view,setView}) {

  const path=route?.geometry?.coordinates || previewPath;
  function save() {
    const url=URL.createObjectURL(new Blob([offlineMap(path)],{type:"image/svg+xml"}));
    const a=document.createElement("a"); a.href=url;a.download="climateguard-route.svg";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section aria-label="Additional map views"><div className="travel-modes">
    {["Road map","Google road map","Traffic","Public transit","Satellite","Street View","Place reviews"].map(v=><button type="button" disabled={v !== "Road map" && !key} title={v !== "Road map" && !key ? "Google Maps is unavailable on this installation" : undefined} aria-pressed={view===v} key={v} onClick={()=>setView(v)}>{v}</button>)}
    <button type="button" disabled={!route} onClick={save}>Download offline route map</button></div>
    </section>;
}
