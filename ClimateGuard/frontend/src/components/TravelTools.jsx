import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useLanguage} from "../services/language";
import {MapContainer,TileLayer,CircleMarker} from "react-leaflet";
import "../styles/tools.css";

const base="/api/community";
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const encode=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const spec={name:"AES-GCM"};
const api=async(path,method="GET",body,headers={})=>{
  const r=await fetch(base+path,{method,headers:{"Content-Type":"application/json",...headers},
    body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(!r.ok) throw new Error(String(r.status));
  return r.status===204?null:r.json();
};
function useText(){
  const {language}=useLanguage();
  return (en,ta)=>language==="ta"?ta:en;
}

function revoke(s){
  if(!s) return;
  s.done=true;
  clearInterval(s.timer);
  if(s.watch!==undefined) navigator.geolocation.clearWatch(s.watch);
  if(s.id) fetch(base+"/share/"+s.id,{method:"DELETE",keepalive:true,headers:{"X-Share-Owner":s.owner}}).catch(()=>{});
}

export function TravelTools(){
  const t=useText();
  const session=useRef(null);
  const [state,setState]=useState("idle");
  const [link,setLink]=useState("");
  const [hospitals,setHospitals]=useState(null);
  function stop(reason="idle"){
    revoke(session.current);
    session.current=null;
    setLink("");setState(reason);
  }
  useEffect(()=>{
    const leave=()=>stop();
    window.addEventListener("pagehide",leave);
    return ()=>{window.removeEventListener("pagehide",leave);revoke(session.current);};
  },[]);
  async function start(){
    if(session.current) return;
    const s={started:Date.now(),last:0};
    session.current=s;
    setState("waiting");
    try {
      const key=await crypto.subtle.generateKey({...spec,length:256},true,["encrypt"]);
      const secret=encode(await crypto.subtle.exportKey("raw",key));
      if(s.done) return;
      s.watch=navigator.geolocation.watchPosition(({coords,timestamp})=>{
        if(coords.accuracy<=75 && timestamp>=s.started-5000)
          s.fix={lat:coords.latitude,lng:coords.longitude,accuracy:Math.ceil(coords.accuracy),timestamp};
      },e=>{if(!s.done && e.code===1) stop("error");},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
      s.timer=setInterval(async()=>{
        const now=Date.now();
        if(now-s.started>=900000) return stop();
        if(!s.fix || now-s.fix.timestamp>30000){
          if(now-s.started>30000) stop("error");
          return;
        }
        if(s.busy || now-s.last<10000) return;
        s.busy=true;
        try{
          const iv=crypto.getRandomValues(new Uint8Array(12));
          const ciphertext=await crypto.subtle.encrypt({...spec,iv},key,new TextEncoder().encode(JSON.stringify(s.fix)));
          const data={payload:encode([...iv,...new Uint8Array(ciphertext)])};
          if(s.done) return;
          if(!s.id){
            Object.assign(s,await api("/share","POST",data));
            if(s.done) return revoke(s);
            setLink(location.origin+"/share#"+s.id+"."+secret);
            setState("sharing");
          } else await api("/share/"+s.id,"PUT",data,{"X-Share-Owner":s.owner});
          s.last=now;
        }catch{if(!s.done) stop("error");}
        finally{s.busy=false;}
      },1000);
    } catch {if(!s.done) stop("error");}
  }
  function find(){
    setHospitals("loading");
    if(!navigator.geolocation) return setHospitals("error");
    navigator.geolocation.getCurrentPosition(async({coords})=>{
      if(coords.accuracy>500) return setHospitals("error");
      try {
        const {Place,SearchNearbyRankPreference}=await window.google.maps.importLibrary("places");
        const {places}=await Place.searchNearby({fields:["displayName","formattedAddress","googleMapsURI"],
          locationRestriction:{center:{lat:coords.latitude,lng:coords.longitude},radius:10000},
          includedTypes:["hospital"],rankPreference:SearchNearbyRankPreference.DISTANCE,maxResultCount:5});
        setHospitals(places);
      }catch{setHospitals("error");}
    },()=>setHospitals("error"),{timeout:12000,enableHighAccuracy:true});
  }
  const enabled=state==="sharing"||state==="waiting";
  return <details className="cg-tools"><summary>{t("SOS, hospitals and location sharing","அவசர உதவி, மருத்துவமனைகள், இருப்பிடப் பகிர்வு")}</summary>
    <a href="tel:112">{t("India emergency · Dial 112","இந்திய அவசர உதவி · 112 அழைக்க")}</a>
    <button type="button" onClick={find}>{t("Find hospitals within 10 km","10 கி.மீ. அருகிலுள்ள மருத்துவமனைகள்")}</button>
    {hospitals==="loading"&&<p>{t("Searching…","தேடப்படுகிறது…")}</p>}
    {hospitals && (hospitals==="error"||hospitals.length===0) && <p>{t("No nearby results available.","அருகிலுள்ள விவரங்கள் கிடைக்கவில்லை.")} <a href="https://www.google.com/maps/search/?api=1&query=hospital+near+me" target="_blank" rel="noreferrer">{t("Search Google Maps","Google Maps இல் தேடு")}</a></p>}
    {Array.isArray(hospitals)&&hospitals.map(p=><p key={p.googleMapsURI}><a href={p.googleMapsURI} target="_blank" rel="noreferrer">{p.displayName}</a> · {p.formattedAddress}</p>)}
    <p>{t("Anyone with the link can view your location. Share only with a trusted person. Stay on this page. Sharing ends after 15 minutes or when updates stop.","இணைப்பு உள்ளவர்கள் உங்கள் இருப்பிடத்தைப் பார்க்கலாம். நம்பிக்கையானவருக்கு மட்டும் பகிருங்கள். இந்தப் பக்கத்தில் இருங்கள். 15 நிமிடங்களில் அல்லது தகவல் வருவது நின்றால் பகிர்வு முடியும்.")}</p>
    <button type="button" onClick={()=>enabled?stop():start()}>{enabled?t("Stop sharing","பகிர்வை நிறுத்து"):t("Create live location link","நேரடி இருப்பிட இணைப்பை உருவாக்கு")}</button>
    <span role="status">{state==="waiting"?t("Waiting for GPS…","GPS காத்திருக்கிறது…"):state==="error"?t("Sharing stopped. Check precise location and connection.","பகிர்வு நின்றது. இருப்பிடம் மற்றும் இணையத்தைச் சரிபார்க்கவும்."):""}</span>
    {link&&<><input readOnly value={link} aria-label="Private location link" onFocus={e=>e.target.select()}/><button type="button" onClick={e=>navigator.clipboard.writeText(link).catch(()=>e.target.previousElementSibling.select())}>{t("Copy link","இணைப்பை நகலெடு")}</button></>}
    <Link to="/reports">{t("Community road reports","மக்களின் சாலை அறிக்கைகள்")}</Link>
  </details>;
}

function DistrictStatus(){
  const t=useText();
  const [data,update]=useState(null);
  const [busy,setBusy]=useState(false);
  async function load(){
    setBusy(true);
    try{update(await api("/districts"));}catch{update(false);}finally{setBusy(false);}
  }
  const unknown=t("Status unknown","நிலை தெரியவில்லை");
  const labels={health:t("Health","சுகாதாரம்"),district:t("District advisory","மாவட்ட அறிவிப்பு"),
    flood:t("Flood","வெள்ளம்"),road:t("Road advisory","சாலை அறிவிப்பு"),containment:t("Containment","கட்டுப்பாடு")};
  return <details onToggle={e=>{if(e.currentTarget.open&&!busy)load();}}>
    <summary>{t("Official notices by district","மாவட்ட வாரியான அரசு அறிவிப்புகள்")}</summary>
    <p>{t("Coverage is incomplete. An area notice cannot confirm whether a specific road is open or closed.","தகவல்கள் முழுமையாக இல்லை. பகுதி அறிவிப்பு ஒரு குறிப்பிட்ட சாலை திறந்துள்ளதா என்பதை உறுதிப்படுத்தாது.")}</p>
    <button disabled={busy} onClick={load}>{busy?t("Checking…","சரிபார்க்கிறது…"):t("Refresh","புதுப்பி")}</button>
    {data===false&&<p role="status">{unknown}</p>}
    {data&&!busy&&<>
      <a href="https://www.idsp.mohfw.gov.in/index4.php?lang=1&level=0&lid=3689&linkid=406" target="_blank" rel="noreferrer">{t("IDSP weekly outbreak reports (historical)","வாராந்திர நோய்ப் பரவல் பதிவுகள்")}</a>
      <a href="https://mausam.imd.gov.in/chennai/" target="_blank" rel="noreferrer">{t("IMD Chennai weather warnings","சென்னை வானிலை எச்சரிக்கைகள்")}</a>
      <a href={data.source} target="_blank" rel="noreferrer">NDMA SACHET</a>
      <p>{data.status==="partial"?t("Some official notices could not be checked.","சில அரசு அறிவிப்புகளைச் சரிபார்க்க முடியவில்லை."):data.status==="checked"?t("Feed checked","சரிபார்த்த நேரம்"):unknown} · {new Date(data.checkedAt).toLocaleString()}</p>
      {data.status!=="checked"&&data.lastSuccessAt&&<p>{t("Last successful check","கடைசி வெற்றிகரமான சரிபார்ப்பு")} · {new Date(data.lastSuccessAt).toLocaleString()}</p>}
      {data.snapshotAt&&<p>{t("Local records updated","உள்ளூர் பதிவுகள் புதுப்பிக்கப்பட்ட நேரம்")} · {new Date(data.snapshotAt).toLocaleString()}</p>}
      {data.districts.map(d=><article key={d.name}><strong>{d.name}</strong>
        {!d.notices.length&&" · "+unknown}
        {d.notices.map((n,i)=><p key={i}>{n.roadMessage==="closure"?t("Closure reported in bulletin","மூடப்பட்டதாக அறிவிப்பு"):n.roadMessage==="reopening"?t("Reopening reported in bulletin","மீண்டும் திறந்ததாக அறிவிப்பு"):labels[n.kind]} · <a href={n.source} target="_blank" rel="noreferrer">{n.title}</a>
          {n.issuedAt&&new Date(n.issuedAt).toLocaleString()} · {n.startsAt?new Date(n.startsAt).toLocaleString():n.from} – {n.expiresAt?new Date(n.expiresAt).toLocaleString():n.through}</p>)}
      </article>)}
    </>}
  </details>;
}

export function Reports(){
  const t=useText();
  const [rows,setRows]=useState([]);
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),10000);
    return ()=>clearInterval(timer);
  },[]);
  const [message,setMessage]=useState("");
  const [token,setToken]=useState("");
  const [review,setReview]=useState(false);
  const kinds={blocked:t("Road blocked","சாலைத் தடை"),flood:t("Flooding","வெள்ளம்"),reopened:t("Reopened","மீண்டும் திறந்தது")};
  const headers={Authorization:"Bearer "+token};
  const failure=e=>setMessage(e.message==="503"?t("Admin access is not configured.","நிர்வாக அணுகல் அமைக்கப்படவில்லை."):e.message==="409"?t("Already reported recently.","ஏற்கெனவே தெரிவிக்கப்பட்டது."):t("Request failed. Check your details.","கோரிக்கை தோல்வியடைந்தது. விவரங்களைச் சரிபார்க்கவும்."));
  async function refresh(asAdmin){
    try{
      const data=await api("/reports"+(asAdmin?"?review=1":""),"GET",null,asAdmin?headers:{});
      setRows(data);setReview(asAdmin);setMessage("");
    }catch(e){failure(e);}
  }
  useEffect(()=>{
    let active=true;
    api("/reports").then(data=>{if(active)setRows(data);}).catch(()=>{if(active)setMessage("Unavailable / கிடைக்கவில்லை");});
    return ()=>{active=false;};
  },[]);
  return <section className="cg-tools"><h1>{t("Community road reports","மக்களின் சாலை அறிக்கைகள்")}</h1>
    <p>{t("Unofficial reports last up to six hours and may disappear when the server redeploys. They never change official warnings or routing. Do not include personal information.","மக்கள் அறிக்கைகள் ஆறு மணி நேரத்தில் காலாவதியாகும். இவை அதிகாரப்பூர்வ அறிவிப்புகளையோ பயண வழிகளையோ மாற்றாது. தனிப்பட்ட தகவல்களைப் பதிவு செய்யாதீர்கள்.")}</p>
    <DistrictStatus/>
    <small lang="ta">{t("", "சேவையகம் மீண்டும் நிறுவப்பட்டால் சமூகப் பதிவுகள் முன்கூட்டியே நீங்கலாம்.")}</small>
    <form onSubmit={async e=>{
      e.preventDefault(); const form=e.currentTarget;
      try{await api("/reports","POST",Object.fromEntries(new FormData(form)));form.reset();setMessage(t("Submitted for review.","மதிப்பாய்வுக்கு அனுப்பப்பட்டது."));}
      catch(err){failure(err);}
    }}>
      <label>{t("District","மாவட்டம்")}<input name="district" required minLength={2} maxLength={90}/></label>
      <label>{t("Road and landmark","சாலையும் அடையாளமும்")}<input name="road" required minLength={2} maxLength={90}/></label>
      <select name="kind" aria-label={t("Report type","அறிக்கை வகை")}>{Object.entries(kinds).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select>
      <button>{t("Submit report","அறிக்கையை அனுப்பு")}</button>
    </form>
    <details><summary>{t("Admin review","நிர்வாக மதிப்பாய்வு")}</summary>
      <input type="password" autoComplete="off" placeholder={t("Admin token","நிர்வாகக் குறியீடு")} value={token} onChange={e=>setToken(e.target.value)}/>
      <button onClick={()=>refresh(true)}>{t("Review queue","மதிப்பாய்வுப் பட்டியல்")}</button>
      {review&&<button onClick={()=>{setToken("");setRows([]);setReview(false);refresh(false);}}>{t("Exit review","வெளியேறு")}</button>}
    </details>
    <p role="status">{message}</p><button onClick={()=>refresh(review)}>{t("Refresh","புதுப்பி")}</button>
    {rows.filter(r=>r.expires>now/1000).map(row=><article key={row.id}><strong>{row.district} · {row.road}</strong>
      <p>{kinds[row.kind]} · {new Date(row.created*1000).toLocaleString()} · {t("Expires","முடிவு")} {new Date(row.expires*1000).toLocaleTimeString()}</p>
      {review&&<>{row.status==="published"?t("Published","வெளியிடப்பட்டது"):t("Pending","நிலுவையில்")} {["publish","remove"].map(action=><button key={action} disabled={action==="publish"&&row.status==="published"}
        onClick={async()=>{try{await api("/reports/"+row.id+"/"+action,"POST",{},headers);await refresh(true);}catch(e){failure(e);}}}>{action==="publish"?t("Publish","வெளியிடு"):t("Remove","நீக்கு")}</button>)}</>}
    </article>)}
  </section>;
}

export function SharedLocation(){
  const [fix,setFix]=useState(null);
  const t=useText();
  useEffect(()=>{
    const [id,secret]=location.hash.slice(1).split(".");
    let done=false,timer;
    async function read(){
      try{
        if(!/^[\w-]{32}$/.test(id)) throw Error();
        const raw=bytes((await api("/share/"+id)).payload);
        const key=await crypto.subtle.importKey("raw",bytes(secret),spec,false,["decrypt"]);
        const clear=await crypto.subtle.decrypt({...spec,iv:raw.slice(0,12)},key,raw.slice(12));
        const point=JSON.parse(new TextDecoder().decode(clear));
        if(!(Math.abs(point.lat)<=90&&Math.abs(point.lng)<=180&&Math.abs(Date.now()-point.timestamp)<60000)) throw Error();
        if(!done) setFix(point);
      }catch{if(!done) setFix(false);}
      if(!done) timer=setTimeout(read,10000);
    }
    read();return ()=>{done=true;clearTimeout(timer);};
  },[]);
  return <main className="cg-tools"><h1>{t("Shared location","பகிர்ந்த இருப்பிடம்")}</h1>
    {fix?<><p>{new Date(fix.timestamp).toLocaleTimeString()} · ±{fix.accuracy} m</p>
      <MapContainer key={fix.lat+","+fix.lng} center={[fix.lat,fix.lng]} zoom={16} style={{height:"60vh"}}>
        <TileLayer attribution="© OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"/>
        <CircleMarker center={[fix.lat,fix.lng]}/>
      </MapContainer></>:<p>{fix===null?t("Checking…","சரிபார்க்கிறது…"):t("Sharing ended or location unavailable.","பகிர்வு முடிந்தது அல்லது இருப்பிடம் கிடைக்கவில்லை.")}</p>}
  </main>;
}
