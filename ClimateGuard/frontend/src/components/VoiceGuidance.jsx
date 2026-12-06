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
  const previous = useRef(null);
  const steps = route.steps;
  const path = route.geometry?.coordinates;
  function speak(text) {
    if (window.speechSynthesis && window.SpeechSynthesisUtterance)
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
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
        setMessage("Approximate device position (±" + Math.ceil(coords.accuracy) + " m). Turn guidance is paused while the device refines its reading.");
        return;
      }
      onPosition({point:[coords.latitude, coords.longitude], accuracy:coords.accuracy, heading:coords.heading});
      const progress = routeProgress(path, coords);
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
          Math.round(distance) + " m to next maneuver · " + instruction(step));
        return;
      }
      const text = instruction(step);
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
  }, [active, steps, path, onPosition]);
  useEffect(() => () => window.speechSynthesis?.cancel(), [route]);
  return <div className="voice-guidance"><button type="button" disabled={!path?.length} aria-pressed={active}
    onClick={() => {
      if (!navigator.geolocation) {
        setMessage("This browser does not support GPS voice guidance."); return;
      }
      window.speechSynthesis?.cancel();
      previous.current = null;
      if (active) setMessage("");
      else speak("Navigation started");
      setActive(!active);
    }}>{active ? "Stop navigation" : "Start navigation"}</button>
    <small role="status">{message || (steps?.length ? "Turn-by-turn guidance" : "GPS route progress · Follow the highlighted road")}</small>
    {steps?.length > 0 && <details><summary>Step-by-step directions ({steps.length})</summary>
      <ol>{steps.map((step,index) => <li key={index}>{instruction(step)}</li>)}</ol></details>}</div>;
}
