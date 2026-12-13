import {Translated,useLanguage} from "../services/language";
import { useEffect, useRef, useState } from "react";

import { routeProgress } from "../services/routeProgress";

import {direction} from "../services/directions";
import {navigationAudio} from "../services/navigationAudio";
import {deviationTracker} from "../services/deviation";
export default function VoiceGuidance({route, onPosition, onDeviation, onStart, stops}) {
  const [audioError,setAudioError]=useState(false);
  const [audio]=useState(()=>navigationAudio(()=>setAudioError(true)));
  const {speak}=audio;
  useEffect(()=>()=>audio.dispose(),[audio]);
  const reroute=useRef(onDeviation);
  const visited=useRef(0);
  useEffect(()=>{visited.current=0;},[stops]);
  const [automatic,setAutomatic]=useState(true);
  useEffect(()=>{reroute.current=automatic?onDeviation:null;},[automatic,onDeviation]);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  const {language:ui}=useLanguage();
  const [preferred, setLanguage] = useState(() => {
    try { return localStorage.getItem("climateguard.navigationLanguage") || null; } catch { return null; }
  });
  const language=preferred || (ui==="ta"?"ta-IN":"en-IN");
  const tamil = language === "ta-IN";
  const [voiceUnavailable,setVoiceUnavailable]=useState(false);
  useEffect(()=>{
    const engine=window.speechSynthesis;
    function checkVoice(){
      const voices=engine?.getVoices?.() || [];
      setVoiceUnavailable(!voices.some(v=>v.lang.toLowerCase().split(/[-_]/)[0]===language.slice(0,2)));
    }
    checkVoice();
    engine?.addEventListener?.("voiceschanged",checkVoice);
    return ()=>engine?.removeEventListener?.("voiceschanged",checkVoice);
  },[language]);
  const previous = useRef(null);
  const steps = route.steps;
  const path = route.geometry?.coordinates;
  useEffect(() => {
    if (!active || !path?.length) return;
    let next = 0, open = true, lastBucket = null;
    const deadline = setTimeout(() => {
      if (open) setMessage((tamil ? "இருப்பிடம் கிடைக்கவில்லை. அனுமதியைச் சரிபார்க்கவும் அல்லது வரைபடத்தில் தொடக்க இடத்தைக் குறிக்கவும்." : "No device reading yet. Check location permission or pin your starting point in the planner."));
    }, 8000);
    const deviated=deviationTracker();
    const watch = navigator.geolocation.watchPosition(({coords,timestamp}) => {
      if (!open) return;
      if (!Number.isFinite(coords.accuracy) || Date.now()-timestamp>20000) return;
      clearTimeout(deadline);
      if (coords.accuracy > 75) {
        onPosition(null);
        setMessage(tamil ? "துல்லியம் ±" + Math.ceil(coords.accuracy) + " மீட்டர். துல்லியம் மேம்படும் வரை வழிகாட்டல் இடைநிறுத்தப்பட்டுள்ளது." : "Approximate device position (±" + Math.ceil(coords.accuracy) + " m). Turn guidance is paused while the device refines its reading.");
        return;
      }
      const progress = routeProgress(path, coords);
      const stop=stops?.[visited.current]?.place;
      if(stop && coords.accuracy<=35 && 111320*Math.hypot(coords.latitude-stop.latitude,
          (coords.longitude-stop.longitude)*Math.cos(coords.latitude*Math.PI/180))<45) visited.current++;
      if(deviated(timestamp,coords.accuracy,progress.offset)) reroute.current?.(coords,visited.current);
      const onRoute = progress.offset <= Math.max(55, coords.accuracy);
      const minutes = route.distanceKm > 0 && route.durationMinutes > 0
        ? Math.ceil(route.durationMinutes * Math.min(1, progress.remaining / (route.distanceKm * 1000))) : null;
      // Advance past maneuvers missed between GPS samples, only after a good fix.
      if (onRoute && coords.accuracy<=35) {
        while (next+1 < (steps?.length || 0)) {
          const [longitude,latitude]=steps[next].point;
          const atTurn=routeProgress(path,{longitude,latitude});
          if(atTurn.offset>30 || atTurn.remaining-progress.remaining<=Math.max(45,coords.accuracy*2)) break;
          next++;
        }
      }
      const turn = steps?.[next];
      onPosition({point:[coords.latitude, coords.longitude], accuracy:coords.accuracy, heading:coords.heading,
        guidance:onRoute ? {turn:turn ? direction(turn,tamil) : (tamil ? "பாதையில் தொடரவும்" : "Follow the highlighted route"),
          remaining:progress.remaining, minutes, arrival:minutes == null ? null : Date.now() + minutes * 60000, language} : null});
      if (progress.offset > Math.max(55, coords.accuracy)) {
        const away = tamil ? "தேர்ந்தெடுத்த வழியிலிருந்து விலகியுள்ளீர்கள். வரைபடத்தைப் பாருங்கள்." : "You are away from the selected route. Check the map.";
        setMessage(away);
        if (lastBucket !== "away") speak(away,language,"away");
        lastBucket = "away";
        return;
      }
      if (lastBucket === "away") lastBucket = null;
      // A maneuver list can end before the destination. Only GPS arrival ends guidance.
      if (!steps?.length || next >= steps.length || (progress.remaining < 25 && progress.offset < 25 && coords.accuracy <= 25)) {
        const {offset, remaining} = progress;
        const offRoute = offset > Math.max(55,coords.accuracy);
        const arrived = !offRoute && remaining < 25 && offset < 25 && coords.accuracy <= 25;
        const text = tamil ? (arrived ? "இலக்கை நெருங்கிவிட்டீர்கள்." : "குறிக்கப்பட்ட வழியில் செல்லவும். மீதமுள்ள தூரம் " + Math.ceil(remaining/10)*10 + " மீட்டர்.") : offRoute ? "You are away from the selected route. Check the map." : arrived ?
          "Near the route destination." : "Follow the highlighted route. " + Math.ceil(remaining/10)*10 + " metres remaining.";
        const bucket = offRoute ? "away" : arrived ? "arrived" : Math.ceil(remaining/250);
        setMessage(text);
        if (bucket !== lastBucket) { speak(text,language,arrived?"arrive":"follow"); lastBucket = bucket; }
        if (arrived) { open = false; setActive(false); }
        return;
      }
      const range = ([lng,lat]) => 111320 * Math.hypot(lat-coords.latitude,
        (lng-coords.longitude)*Math.cos(lat*Math.PI/180));
      const step = steps[next];
      const distance = range(step.point);
      const finalPoint=path.at(-1);
      const atDestinationStep=next===steps.length-1 && (step.type==="arrive" ||
        Math.hypot(step.point[0]-finalPoint[0],step.point[1]-finalPoint[1])<.0001);
      if(atDestinationStep){
        setMessage(tamil ? "சேருமிடத்திற்கு மீதமுள்ள தூரம்: "+Math.round(progress.remaining)+" மீ" :
          Math.round(progress.remaining)+" m remaining to destination");
        return;
      }
      if (distance > (step.type === "arrive" ? 25 : 55)) {
        setMessage(tamil ? (next === 0 ? "சாலைத் தொடக்கம் சுமார் " + Math.round(distance) + " மீட்டர் தொலைவில் உள்ளது." :
          Math.round(distance) + " மீட்டரில் " + direction(step,tamil)) : next === 0 ? "Mapped road start is about " + Math.round(distance) + " m from the device estimate." :
          Math.round(distance) + " m to next maneuver · " + direction(step,tamil));
        return;
      }
      const text = direction(step,tamil);
      const key = JSON.stringify([step.point, text]);
      setMessage(text);
      if (previous.current !== key) {
        speak(text,language);
        previous.current = key;
      }
      next++;

    }, error => {
      if (!open) return;
      setMessage(error.code === 1 ? (tamil ? "குரல் வழிகாட்டலுக்கு இருப்பிட அனுமதி வழங்கவும்." : "Allow location access to use voice guidance.") : (tamil ? "GPS கிடைக்கவில்லை. மீண்டும் முயலவும்." : "GPS unavailable. Try again."));
      clearTimeout(deadline);
      onPosition(null);
      if (error.code === 1) {
        audio.stop();
        open = false;
        setActive(false);
      } else {
        setMessage(tamil ? "GPS இணைப்புக்காகக் காத்திருக்கிறது. வழிகாட்டல் தானாகத் தொடரும்." : "Waiting for GPS. Guidance will resume when a fresh position arrives.");
      }
    }, {enableHighAccuracy:true, maximumAge:0, timeout:20000});
    return () => { open = false; clearTimeout(deadline); navigator.geolocation.clearWatch(watch); onPosition(null); };
  }, [active, steps, path, onPosition, language, tamil, route.distanceKm, route.durationMinutes,stops,speak,audio]);
  useEffect(() => () => audio.stop(), [audio,route]);
  return <div className="voice-guidance"><label><Translated>Navigation language</Translated> <select value={language} disabled={active} onChange={e => {
      setLanguage(e.target.value);
      try { localStorage.setItem("climateguard.navigationLanguage", e.target.value); } catch { /* Session selection still applies. */ }
    }}><option value="en-IN">English</option><option value="ta-IN">தமிழ்</option></select></label> <button type="button" disabled={!path?.length} aria-pressed={active}
    onClick={() => {
      if (!navigator.geolocation) {
        setMessage((tamil ? "இந்த உலாவியில் GPS குரல் வழிகாட்டல் வசதி இல்லை." : "This browser does not support GPS voice guidance.")); return;
      }
      audio.stop();
      setAudioError(false);
      if (!active) audio.prepare();
      previous.current = null;
      if (active) setMessage("");
      else speak(tamil ? "வழிகாட்டுதல் தொடங்கியது" : "Navigation started",language,"start");
      if (!active) {
        visited.current=0;
        onStart?.();
        setMessage(tamil ? "உங்கள் இருப்பிடம் பெறப்படுகிறது." : "Requesting your current position.");
      }
      setActive(!active);
    }}>{active ? (tamil ? "வழிகாட்டலை நிறுத்து" : "Stop navigation") : (tamil ? "வழிகாட்டலைத் தொடங்கு" : "Start navigation")}</button>
    <label><input type="checkbox" checked={automatic} onChange={e=>setAutomatic(e.target.checked)}/>
      {tamil?"வழி தவறினால் தானாக மாற்று வழி தேடு":"Automatically reroute when off course"}</label>
    <small role="status">{message || (steps?.length ? (tamil ? "திருப்பங்களுக்கான வழிகாட்டல்" : "Turn-by-turn guidance") : (tamil ? "குறிக்கப்பட்ட சாலையில் செல்லுங்கள்" : "GPS route progress · Follow the highlighted road"))}</small>
    {audioError ? <p role="alert">{tamil ? "ஒலி கிடைக்கவில்லை. திரையில் வழிமுறைகளைப் பார்க்கவும்." : "Audio unavailable. Follow the on-screen directions."}</p> :
      voiceUnavailable && <p>{tamil ? "சுருக்கமான தமிழ் ஒலி வழிகாட்டல். முழு வழிமுறைகளைத் திரையில் பார்க்கவும்." : "Using short recorded prompts. Full directions are shown on screen."}</p>}
    {steps?.length > 0 && <details><summary><Translated>Step-by-step directions (</Translated>{steps.length})</summary>
      <ol>{steps.map((step,index) => <li key={index}>{direction(step,tamil)}</li>)}</ol></details>}</div>;
}
