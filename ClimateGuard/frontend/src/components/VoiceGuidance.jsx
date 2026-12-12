import {Translated} from "../services/language";
import { useEffect, useRef, useState } from "react";

import { routeProgress } from "../services/routeProgress";

function instruction(step) {
  if (step.instruction) return step.instruction;
  if (step.type === "arrive") return "Arrive at your destination";
  const road = step.road ? " onto " + step.road : "";
  if (["roundabout","rotary","roundabout turn"].includes(step.type))
    return "At the roundabout" + (step.exit ? ", take exit " + step.exit : ", continue") + road;
  if (step.type === "depart") return "Start your journey" + (step.road ? " on " + step.road : "");
  return [step.type === "new name" ? "Continue" : step.type, step.modifier].filter(Boolean).join(" ") + road;
}

  function direction(step,tamil) {
    if (!tamil) return instruction(step);
    const turns = {"left":"இடப்புறம் திரும்பவும்","right":"வலப்புறம் திரும்பவும்","straight":"நேராகச் செல்லவும்",
      "slight left":"சற்று இடப்புறம் செல்லவும்","slight right":"சற்று வலப்புறம் செல்லவும்","uturn":"யூ டர்ன் எடுக்கவும்",
      "sharp left":"இடப்புறம் கூர்மையாகத் திரும்பவும்","sharp right":"வலப்புறம் கூர்மையாகத் திரும்பவும்"};
    if (step.type === "arrive") return "இலக்கை அடையவும்";
    if (step.type === "depart") return "பயணத்தைத் தொடங்கவும் " + (step.road || "");
    if (step.type?.includes("roundabout") || step.type === "rotary") return "ரவுண்டானாவில் " + (step.exit ? step.exit + " ஆம் வெளியேற்றத்தை எடுக்கவும்" : "தொடரவும்");
    if(turns[step.modifier]) return turns[step.modifier]+(step.road?" · "+step.road:"");
    const original=instruction(step);
    const phrases=[
      [/^Turn sharp left/i,turns["sharp left"]],[/^Turn sharp right/i,turns["sharp right"]],
      [/^Turn left/i,turns.left],[/^Turn right/i,turns.right],
      [/^Bear left/i,turns["slight left"]],[/^Bear right/i,turns["slight right"]],
      [/^Keep left/i,"இடப்பக்கம் செல்லவும்"],[/^Keep right/i,"வலப்பக்கம் செல்லவும்"],
      [/^Make a U-turn/i,turns.uturn],[/^Continue straight/i,turns.straight],
      [/^Continue/i,"தொடர்ந்து செல்லவும்"],[/^Exit the roundabout/i,"சுற்றுவட்டத்திலிருந்து வெளியேறவும்"],
      [/^Enter the roundabout/i,"சுற்றுவட்டத்திற்குள் நுழையவும்"],[/^Merge/i,"சாலையில் இணையவும்"],
      [/^Your destination is on the left/i,"உங்கள் இலக்கு இடதுபுறம் உள்ளது"],
      [/^Your destination is on the right/i,"உங்கள் இலக்கு வலதுபுறம் உள்ளது"]
    ];
    for(const [pattern,label] of phrases){
      if(!pattern.test(original)) continue;
      const suffix=original.replace(pattern,"").replace(/^ (onto|on|to stay on) /i," · ");
      return label+suffix;
    }
    return original;
  }
  function speak(text,language) {
    if (window.speechSynthesis && window.SpeechSynthesisUtterance)
      {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language;
        window.speechSynthesis.speak(utterance);
      }
  }

import {deviationTracker} from "../services/deviation";
export default function VoiceGuidance({route, onPosition, onDeviation, onStart, stops}) {
  const reroute=useRef(onDeviation);
  const visited=useRef(0);
  useEffect(()=>{visited.current=0;},[stops]);
  const [automatic,setAutomatic]=useState(true);
  useEffect(()=>{reroute.current=automatic?onDeviation:null;},[automatic,onDeviation]);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem("climateguard.navigationLanguage") || "en-IN"; } catch { return "en-IN"; }
  });
  const tamil = language === "ta-IN";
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
      const turn = steps?.[next];
      onPosition({point:[coords.latitude, coords.longitude], accuracy:coords.accuracy, heading:coords.heading,
        guidance:onRoute ? {turn:turn ? direction(turn,tamil) : (tamil ? "பாதையில் தொடரவும்" : "Follow the highlighted route"),
          remaining:progress.remaining, minutes, arrival:minutes == null ? null : Date.now() + minutes * 60000, language} : null});
      if (progress.offset > Math.max(55, coords.accuracy)) {
        const away = tamil ? "தேர்ந்தெடுத்த வழியிலிருந்து விலகியுள்ளீர்கள். வரைபடத்தைப் பாருங்கள்." : "You are away from the selected route. Check the map.";
        setMessage(away);
        if (lastBucket !== "away") speak(away,language);
        lastBucket = "away";
        return;
      }
      if (lastBucket === "away") lastBucket = null;
      if (!steps?.length) {
        const {offset, remaining} = progress;
        const offRoute = offset > Math.max(55,coords.accuracy);
        const arrived = !offRoute && remaining < 25 && offset < 25;
        const text = tamil ? (arrived ? "இலக்கை நெருங்கிவிட்டீர்கள்." : "குறிக்கப்பட்ட வழியில் செல்லவும். மீதமுள்ள தூரம் " + Math.ceil(remaining/10)*10 + " மீட்டர்.") : offRoute ? "You are away from the selected route. Check the map." : arrived ?
          "Near the route destination." : "Follow the highlighted route. " + Math.ceil(remaining/10)*10 + " metres remaining.";
        const bucket = offRoute ? "away" : arrived ? "arrived" : Math.ceil(remaining/250);
        setMessage(text);
        if (bucket !== lastBucket) { speak(text,language); lastBucket = bucket; }
        if (arrived) { open = false; setActive(false); }
        return;
      }
      const range = ([lng,lat]) => 111320 * Math.hypot(lat-coords.latitude,
        (lng-coords.longitude)*Math.cos(lat*Math.PI/180));
      const step = steps[next];
      const distance = range(step.point);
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
      if (next === steps.length) { open = false; setActive(false); }
    }, error => {
      if (!open) return;
      setMessage(error.code === 1 ? (tamil ? "குரல் வழிகாட்டலுக்கு இருப்பிட அனுமதி வழங்கவும்." : "Allow location access to use voice guidance.") : (tamil ? "GPS கிடைக்கவில்லை. மீண்டும் முயலவும்." : "GPS unavailable. Try again."));
      setActive(false);
    }, {enableHighAccuracy:true, maximumAge:0, timeout:20000});
    return () => { open = false; clearTimeout(deadline); navigator.geolocation.clearWatch(watch); onPosition(null); };
  }, [active, steps, path, onPosition, language, tamil, route.distanceKm, route.durationMinutes,stops]);
  useEffect(() => () => window.speechSynthesis?.cancel(), [route]);
  return <div className="voice-guidance"><label><Translated>Navigation language</Translated> <select value={language} disabled={active} onChange={e => {
      setLanguage(e.target.value);
      try { localStorage.setItem("climateguard.navigationLanguage", e.target.value); } catch { /* Session selection still applies. */ }
    }}><option value="en-IN">English</option><option value="ta-IN">தமிழ்</option></select></label> <button type="button" disabled={!path?.length} aria-pressed={active}
    onClick={() => {
      if (!navigator.geolocation) {
        setMessage((tamil ? "இந்த உலாவியில் GPS குரல் வழிகாட்டல் வசதி இல்லை." : "This browser does not support GPS voice guidance.")); return;
      }
      window.speechSynthesis?.cancel();
      previous.current = null;
      if (active) setMessage("");
      else speak(tamil ? "வழிகாட்டுதல் தொடங்கியது" : "Navigation started",language);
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
    {steps?.length > 0 && <details><summary><Translated>Step-by-step directions (</Translated>{steps.length})</summary>
      <ol>{steps.map((step,index) => <li key={index}>{direction(step,tamil)}</li>)}</ol></details>}</div>;
}
