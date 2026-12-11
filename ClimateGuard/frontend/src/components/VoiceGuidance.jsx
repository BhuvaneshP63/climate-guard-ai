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

export default function VoiceGuidance({route, onPosition}) {
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem("climateguard.navigationLanguage") || "en-IN"; } catch { return "en-IN"; }
  });
  const tamil = language === "ta-IN";
  const previous = useRef(null);
  const steps = route.steps;
  const path = route.geometry?.coordinates;
  function direction(step) {
    if (!tamil) return instruction(step);
    const turns = {"left":"இடப்புறம் திரும்பவும்","right":"வலப்புறம் திரும்பவும்","straight":"நேராகச் செல்லவும்",
      "slight left":"சற்று இடப்புறம் செல்லவும்","slight right":"சற்று வலப்புறம் செல்லவும்","uturn":"யூ டர்ன் எடுக்கவும்",
      "sharp left":"இடப்புறம் கூர்மையாகத் திரும்பவும்","sharp right":"வலப்புறம் கூர்மையாகத் திரும்பவும்"};
    if (step.type === "arrive") return "இலக்கை அடையவும்";
    if (step.type === "depart") return "பயணத்தைத் தொடங்கவும் " + (step.road || "");
    if (step.type?.includes("roundabout") || step.type === "rotary") return "ரவுண்டானாவில் " + (step.exit ? step.exit + " ஆம் வெளியேற்றத்தை எடுக்கவும்" : "தொடரவும்");
    return (turns[step.modifier] || step.instruction || instruction(step)) + (turns[step.modifier] && step.road ? " · " + step.road : "");
  }
  function speak(text) {
    if (window.speechSynthesis && window.SpeechSynthesisUtterance)
      {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language;
        window.speechSynthesis.speak(utterance);
      }
  }
  useEffect(() => {
    if (!active || !path?.length) return;
    let next = 0, open = true, lastBucket = null;
    setMessage("Requesting your current position…");
    const deadline = setTimeout(() => {
      if (open) setMessage("No device reading yet. Check location permission or pin your starting point in the planner.");
    }, 8000);
    const watch = navigator.geolocation.watchPosition(({coords}) => {
      if (!open) return;
      clearTimeout(deadline);
      if (coords.accuracy > 75) {
        onPosition(null);
        setMessage("Approximate device position (±" + Math.ceil(coords.accuracy) + " m). Turn guidance is paused while the device refines its reading.");
        return;
      }
      const progress = routeProgress(path, coords);
      const onRoute = progress.offset <= Math.max(55, coords.accuracy);
      const minutes = route.distanceKm > 0 && route.durationMinutes > 0
        ? Math.ceil(route.durationMinutes * Math.min(1, progress.remaining / (route.distanceKm * 1000))) : null;
      const turn = steps?.[next];
      onPosition({point:[coords.latitude, coords.longitude], accuracy:coords.accuracy, heading:coords.heading,
        guidance:onRoute ? {turn:turn ? direction(turn) : (tamil ? "பாதையில் தொடரவும்" : "Follow the highlighted route"),
          remaining:progress.remaining, minutes, arrival:minutes == null ? null : Date.now() + minutes * 60000, language} : null});
      if (progress.offset > Math.max(55, coords.accuracy)) {
        const away = "You are away from the selected route. Check the map.";
        setMessage(away);
        if (lastBucket !== "away") speak(away);
        lastBucket = "away";
        return;
      }
      if (lastBucket === "away") lastBucket = null;
      if (!steps?.length) {
        const {offset, remaining} = progress;
        const offRoute = offset > Math.max(55,coords.accuracy);
        const arrived = !offRoute && remaining < 25 && offset < 25;
        const text = offRoute ? "You are away from the selected route. Check the map." : arrived ?
          "Near the route destination." : "Follow the highlighted route. " + Math.ceil(remaining/10)*10 + " metres remaining.";
        const bucket = offRoute ? "away" : arrived ? "arrived" : Math.ceil(remaining/250);
        setMessage(text);
        if (bucket !== lastBucket) { speak(text); lastBucket = bucket; }
        if (arrived) { open = false; setActive(false); }
        return;
      }
      const range = ([lng,lat]) => 111320 * Math.hypot(lat-coords.latitude,
        (lng-coords.longitude)*Math.cos(lat*Math.PI/180));
      const step = steps[next];
      const distance = range(step.point);
      if (distance > (step.type === "arrive" ? 25 : 55)) {
        setMessage(next === 0 ? "Mapped road start is about " + Math.round(distance) + " m from the device estimate." :
          Math.round(distance) + " m to next maneuver · " + direction(step));
        return;
      }
      const text = direction(step);
      const key = JSON.stringify([step.point, text]);
      setMessage(text);
      if (previous.current !== key) {
        speak(text);
        previous.current = key;
      }
      next++;
      if (next === steps.length) { open = false; setActive(false); }
    }, error => {
      if (!open) return;
      setMessage(error.code === 1 ? "Allow location access to use voice guidance." : "GPS unavailable. Try again.");
      setActive(false);
    }, {enableHighAccuracy:true, maximumAge:0, timeout:20000});
    return () => { open = false; clearTimeout(deadline); navigator.geolocation.clearWatch(watch); onPosition(null); };
  }, [active, steps, path, onPosition, language, route.distanceKm, route.durationMinutes]);
  useEffect(() => () => window.speechSynthesis?.cancel(), [route]);
  return <div className="voice-guidance"><label><Translated>Navigation language</Translated> <select value={language} disabled={active} onChange={e => {
      setLanguage(e.target.value);
      try { localStorage.setItem("climateguard.navigationLanguage", e.target.value); } catch { /* Session selection still applies. */ }
    }}><option value="en-IN">English</option><option value="ta-IN">தமிழ்</option></select></label> <button type="button" disabled={!path?.length} aria-pressed={active}
    onClick={() => {
      if (!navigator.geolocation) {
        setMessage("This browser does not support GPS voice guidance."); return;
      }
      window.speechSynthesis?.cancel();
      previous.current = null;
      if (active) setMessage("");
      else speak(tamil ? "வழிகாட்டுதல் தொடங்கியது" : "Navigation started");
      setActive(!active);
    }}>{active ? "Stop navigation" : "Start navigation"}</button>
    <small role="status">{message || (steps?.length ? "Turn-by-turn guidance" : "GPS route progress · Follow the highlighted road")}</small>
    {steps?.length > 0 && <details><summary><Translated>Step-by-step directions (</Translated>{steps.length})</summary>
      <ol>{steps.map((step,index) => <li key={index}>{direction(step)}</li>)}</ol></details>}</div>;
}
