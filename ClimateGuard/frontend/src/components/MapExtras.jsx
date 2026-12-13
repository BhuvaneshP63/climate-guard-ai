import {streetMapFile} from "../services/offlineStreets";
import {Translated} from "../services/language";
import {useLanguage} from "../services/language";

import { addRouteOverlays } from "../services/googleRouteOverlays";
import { useEffect, useRef, useState } from "react";
import { offlineMap } from "../services/offlineMap";

const key = window.climateGuardMapsKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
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

export function GooglePanel({view, path, name, route, navPosition, navigating, pin, onPin, destinationOnly}) {
  const {language:ui}=useLanguage();
  const isTamil=ui==="ta";
  const host = useRef(null);
  const [status,setStatus] = useState("");
  const [place,setPlace] = useState(null);
  const [transitSteps, setTransitSteps] = useState([]);
  const [selection,setSelection] = useState({view,path,pin,name,route,destinationOnly});
  if (selection.view !== view || selection.path !== path || selection.pin !== pin ||
      selection.name !== name || selection.route !== route || selection.destinationOnly !== destinationOnly) {
    setSelection({view,path,pin,name,route,destinationOnly});
    setStatus("");
    setPlace(null);
    setTransitSteps([]);
  }
  const [trafficMap,setTrafficMap] = useState(null);
  useEffect(() => {
    if (!trafficMap || !navPosition) return;
    const [lat,lng] = navPosition.point;
    const center = {lat,lng};
    const maps = window.google.maps;
    const radius = new maps.Circle({map:trafficMap,center,radius:navPosition.accuracy,clickable:false,
      strokeColor:"#1778d4",strokeWeight:1,fillColor:"#1778d4",fillOpacity:.12});
    const dot = new maps.Marker({map:trafficMap,position:center,title:"Device estimate",clickable:false,zIndex:10000,
      icon:{path:maps.SymbolPath.CIRCLE,scale:8,fillColor:"#1778d4",fillOpacity:1,strokeColor:"white",strokeWeight:2}});
    return () => {radius.setMap(null);dot.setMap(null);};
  }, [trafficMap,navPosition]);
  const [follow, setFollow] = useState(true);
  if (!navigating && !follow) setFollow(true);
  useEffect(() => {
    if (!trafficMap || !navigating) return;
    const listener = trafficMap.addListener("dragstart", () => setFollow(false));
    return () => {
      listener.remove();
      trafficMap.setTilt(0);
      trafficMap.setHeading(0);
    };
  }, [trafficMap, navigating]);
  useEffect(() => {
    if (!trafficMap || !navigating || !follow || pin || !navPosition || navPosition.accuracy > 75) return;
    const [lat, lng] = navPosition.point;
    trafficMap.panTo({lat, lng});
    if (trafficMap.getZoom() < 17) trafficMap.setZoom(17);
    trafficMap.setTilt(view === "Satellite" ? 45 : 0);
    if (Number.isFinite(navPosition.heading)) trafficMap.setHeading(navPosition.heading);
  }, [trafficMap, navigating, follow, pin, navPosition, view]);
  const [lng,lat] = path.at(-1) || [];
  const pinHandler = useRef(onPin);
  useEffect(() => { pinHandler.current = onPin; }, [onPin]);

  useEffect(() => {
    let active = true;
    googleMaps().then(async maps => {
      const { Map } = await maps.importLibrary("maps");
      if (!active) return;
      setTrafficMap(new Map(host.current, {
        center:{lat:20,lng:78},zoom:4, gestureHandling:"greedy", mapTypeControl:false, streetViewControl:false,
        clickableIcons:false
      }));
    }).catch(() => { if (active) setStatus("Google Maps could not load. Select Road map to retry with OpenStreetMap."); });
    return () => { active = false; };
  }, []);

  const previewPosition = route ? null : navPosition;
  useEffect(() => {
    if (!trafficMap) return;
    if (!path.length) return;
    const bounds = new window.google.maps.LatLngBounds();
    for (const [x,y] of path) bounds.extend({lat:y,lng:x});
    if (!route && previewPosition && pin !== "Pinned destination") {
      const [latitude,longitude] = previewPosition.point;
      const area = new window.google.maps.Circle({center:{lat:latitude,lng:longitude},radius:Math.max(100,previewPosition.accuracy)});
      trafficMap.fitBounds(area.getBounds(),32);
      return;
    }
    if (bounds.getNorthEast().equals(bounds.getSouthWest())) { trafficMap.setCenter(bounds.getCenter()); trafficMap.setZoom(14); }
    else trafficMap.fitBounds(bounds,32);
  }, [trafficMap,path,route,pin,previewPosition]);

  useEffect(() => {
    if (!trafficMap || !pin) return;
    if (path.length && !(pin === "Pinned start" && navPosition?.accuracy > 100)) {
    const [x,y] = pin === "Pinned start" ? path[0] : path.at(-1);
    trafficMap.setCenter({lat:y,lng:x});
    trafficMap.setZoom(17);
    }
    trafficMap.setOptions({draggableCursor:"crosshair"});
    const listener = trafficMap.addListener("click", ({latLng}) => {
      const latitude = latLng.lat(), longitude = latLng.lng();
      pinHandler.current({latitude,longitude,name:pin+" · "+latitude.toFixed(6)+", "+longitude.toFixed(6)});
    });
    return () => { listener.remove(); trafficMap.setOptions({draggableCursor:null}); };
  }, [trafficMap,pin,path,navPosition?.accuracy]);

  const transit = view === "Public transit";
  useEffect(() => {
    if (trafficMap && !pin && destinationOnly && !route) {
      const marker = new window.google.maps.Marker({map:trafficMap,position:{lat,lng},title:"Destination"});
      return () => marker.setMap(null);
    }
    if (trafficMap && !pin && path.length) return addRouteOverlays(window.google.maps,trafficMap,path,transit ? null : route);
  }, [trafficMap,path,route,pin,transit,destinationOnly,lat,lng]);

  useEffect(() => {
    if (!trafficMap) return;
    let active=true, layer, panorama, transitLine;
    const map = trafficMap;
    const maps = window.google.maps;
    if (view === "Satellite") map.setMapTypeId("hybrid");
    if (view === "Google road map") map.setMapTypeId("roadmap");
    async function load() {
      if (pin) return;
      if ((view === "Public transit" && path.length < 2) ||
          (["Street View","Place reviews"].includes(view) && !route && !destinationOnly && path.length < 2)) {
        setStatus(view === "Public transit" ? "Select both endpoints." : "Select a destination.");
        return;
      }
      if (view === "Street View") {
        setStatus("Finding nearby street imagery…");
        const {StreetViewService} = await maps.importLibrary("streetView");
        const {data} = await new StreetViewService().getPanorama({location:{lat,lng}, radius:500});
        if (!active) return;
        panorama = map.getStreetView();
        panorama.setPano(data.location.pano);
        panorama.setVisible(true);
        setStatus("");
      } else if (view !== "Place reviews") {
        if (view === "Public transit") {
          layer = new maps.TransitLayer();
          layer.setMap(map);
          setStatus("Looking for a public transit itinerary…");
          const {Route} = await maps.importLibrary("routes");
          const [x,y] = path[0];
          const {routes} = await Route.computeRoutes({origin:{lat:y,lng:x},destination:{lat,lng},travelMode:"TRANSIT",language:isTamil?"ta":"en",fields:["path","legs"]});
          if (!active) return;
          const trip = routes[0];
          if (!trip) { setStatus("No scheduled transit route returned for these endpoints."); return; }
          transitLine = new maps.Polyline({map,path:trip.path,strokeColor:"#176ac0",strokeWeight:5});
          setTransitSteps(trip.legs.flatMap(leg => leg.steps || []));
          setStatus("Public transit itinerary");
          return;
        }

        if (view==="Traffic") { layer=new maps.TrafficLayer(); layer.setMap(map); }
        setStatus(view==="Traffic" ? "Traffic colours appear where Google has coverage." : "");
      } else {
        setStatus("Looking up destination reviews…");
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
    load().catch(error => {
      if (!active) return;
      if (view === "Public transit") setStatus("Scheduled itinerary unavailable. Check Routes API access and local transit coverage.");
      else if (view === "Street View") setStatus(String(error).includes("ZERO_RESULTS") ? "No Street View panorama within 500 m of this destination." : "Street View imagery could not be loaded for this destination.");
      else if (view === "Place reviews") setStatus("Google place reviews could not be loaded. Check Places API (New) access for this website.");
      else setStatus("Map provider unavailable. Select Road map to continue.");
    });
    return ()=>{ active=false; panorama?.setVisible(false); transitLine?.setMap(null); layer?.setMap(null); };
  },[trafficMap,view,path,name,lat,lng,pin,route,destinationOnly,isTamil]);
  if (!key) return <p>Google Maps integration requires a configured browser API key.</p>;
  const guide = navigating && navPosition?.guidance;
  const ta = guide?.language === "ta-IN";
  return <><div className="navigation-map-frame"><div className="provider-map" ref={host}/>
    {guide && <><div className="navigation-turn">{guide.turn}</div>
      <div className="navigation-trip">{guide.minutes != null && <strong>{guide.minutes} {ta ? "நிமி" : "min"} · </strong>}
        {(guide.remaining / 1000).toFixed(1)} {ta ? "கி.மீ" : "km remaining"}
        {guide.arrival && <> · {ta ? "வருகை" : "Est. arrival"} {new Date(guide.arrival).toLocaleTimeString(guide.language,{hour:"numeric",minute:"2-digit"})}</>}
      </div></>}</div>{navigating && !follow && <button type="button" onClick={() => setFollow(true)}><Translated>Re-centre on my location</Translated></button>}{navPosition && <small>{isTamil
        ? <>நீலப் புள்ளியும் வட்டமும் சாதனம் கணித்த இருப்பிடத்தைக் காட்டும் (±{Math.ceil(navPosition.accuracy)} மீ). பச்சைப் புள்ளி பயணத்தின் தொடக்கம்.</>
        : <>Blue dot and shaded circle show the device estimate (±{Math.ceil(navPosition.accuracy)} m). Green marks the route start.</>}</small>}<p role="status"><Translated>{status}</Translated></p>{view === "Public transit" && transitSteps.length > 0 && <ol aria-label="Transit journey steps">
    {transitSteps.map((step, index) => {
      const details = step.transitDetails;
      if (!details) return <li key={index}>{step.instructions || (isTamil?"அடுத்த நிறுத்தத்திற்கு நடந்து செல்லவும்":"Walk to the next stop")}</li>;
      const { transitLine, departureStop, arrivalStop, departureTime, headsign } = details;
      const departure = departureTime;
      return <li key={index}><strong>{transitLine?.shortName || transitLine?.name || (isTamil?"பொதுப் போக்குவரத்து":"Transit")}</strong>
        {headsign && (isTamil?" · "+headsign+" நோக்கி":" toward "+headsign)}
        {departureStop?.name && (isTamil?" · ஏறும் இடம் ":" · Board at ") + departureStop.name}
        {departure && Number.isFinite(departure.getTime()) && " · " + departure.toLocaleTimeString("en-IN", {timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit"}) + " IST"}
        {arrivalStop?.name && (isTamil?" · இறங்கும் இடம் ":" · Get off at ") + arrivalStop.name}</li>;
    })}
  </ol>}{view === "Place reviews" && place && <section>
    <a href={place.googleMapsURI} target="_blank" rel="noreferrer">{place.displayName} · Google Maps</a>
    {place.attributions?.map((a,i)=><p key={i}>{a.provider}</p>)}
    {place.reviews?.map((r,i)=><article key={i}><strong><a href={r.authorAttribution?.uri}>{r.authorAttribution?.displayName}</a> · {r.rating}/5</strong><p>{r.text}</p></article>)}
  </section>}</>;
}

export default function MapExtras({routes,mode,stops,route,previewPath,view,setView}) {
  const {t,language}=useLanguage();

  const path=route?.geometry?.coordinates || previewPath;
  const [progress,setProgress]=useState("");
  const [download,setDownload]=useState("");
  const [attachment,setAttachment]=useState(null);
  const generation=useRef(0);
  useEffect(()=>{
    const reset=setTimeout(()=>{setAttachment(null);setDownload("");setProgress("");},0);
    return ()=>{clearTimeout(reset);generation.current=null;};
  },[route,mode,language]);
  useEffect(()=>()=>{if(attachment) URL.revokeObjectURL(attachment.url);},[attachment]);
  const current=attachment && attachment.route===route && attachment?.mode===mode && attachment?.language===language;
  async function streets(quick=false) {
    const id=Symbol();
    generation.current=id;
    setAttachment(null);
    setDownload("Downloading streets…");
    try {

      const {file,hasStreets,partial}=await streetMapFile(route,mode,stops.filter(s=>s.place).map(s=>[s.place.latitude,s.place.longitude]),routes,language,quick,(done,total)=>id===generation.current && setProgress(done+" / "+total));
      if(id!==generation.current) return;
      const url=URL.createObjectURL(file);
      const name=hasStreets?"climateguard-offline-streets.html":"climateguard-journey.html";
      setAttachment({route,mode,language,url,name});
      const a=document.createElement("a");
      a.href=url;
      a.download=name;
      document.body.append(a);
      try { a.click(); } finally { a.remove(); }
      setDownload(partial ? (language==="ta" ? "சில சாலைகள் மட்டும் சேமிக்கப்பட்டன. விடுபட்ட பகுதிகளுக்கு மீண்டும் பதிவிறக்கவும்." : "Partial streets saved. Download again on this page to retry missing areas.") : hasStreets?"Open the downloaded HTML file to use it offline.":"Saved routes and turns only. Import a local OSM file for nearby streets and rerouting.");
    } catch (error) {
      if(id===generation.current) setDownload(error.message || "Street download failed.");
    } finally {
      if(id===generation.current) setProgress("");
    }
  }
  function save() {
    const url=URL.createObjectURL(new Blob([offlineMap(path)],{type:"image/svg+xml"}));
    const a=document.createElement("a"); a.href=url;a.download="climateguard-route.svg";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section aria-label="Additional map views"><div className="travel-modes">
    {["Road map","Google road map","Traffic","Public transit","Satellite","Street View","Place reviews"].map(v=><button type="button" disabled={v !== "Road map" && !key} title={v !== "Road map" && !key ? "Google Maps is unavailable on this installation" : undefined} aria-pressed={view===v} key={v} onClick={()=>setView(v)}>{t(v)}</button>)}
    <button type="button" disabled={!route} onClick={save}>{t("Download route outline")}</button>
    {route && <small>{language==="ta"
      ? "சேமித்த சாலைத் தரவு இல்லாத இடங்களில், தோராயமான வழித்தடம் VK Maps சேவைக்கு அனுப்பப்படும். இதைத் தவிர்க்க சாலைத் தரவின்றிச் சேமிக்கவும்."
      : "Street downloads use saved street data in selected town centres. Otherwise VK Maps receives approximate route areas. Save without streets to skip this request."}</small>}
    <button type="button" disabled={!route || download==="Downloading streets…"} onClick={()=>streets(false)}>{t("Download offline streets and directions")}</button></div>
    <button type="button" disabled={!route || download==="Downloading streets."} onClick={()=>streets(true)}>{t("Save routes and turns without streets")}</button>
    {current && <a className="offline-save" href={attachment.url} download={attachment.name}>
      {language==="ta"?"\u0baa\u0ba4\u0bbf\u0bb5\u0bbf\u0bb1\u0b95\u0bcd\u0b95\u0bc1":"Save file"} &middot; {attachment.name}
    </a>}
    <p role="status"><Translated>{download}</Translated> {progress}</p>
    </section>;
}
