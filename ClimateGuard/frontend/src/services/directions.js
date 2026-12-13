function instruction(step) {
  if (step.instruction) return step.instruction;
  if (step.type === "arrive") return "Arrive at your destination";
  const road = step.road ? " onto " + step.road : "";
  if (["roundabout","rotary","roundabout turn"].includes(step.type))
    return "At the roundabout" + (step.exit ? ", take exit " + step.exit : ", continue") + road;
  if (step.type === "depart") return "Start your journey" + (step.road ? " on " + step.road : "");
  return [step.type === "new name" ? "Continue" : step.type, step.modifier].filter(Boolean).join(" ") + road;
}

export function direction(step,tamil) {
    if (!tamil) return instruction(step);
    const turns = {"left":"இடப்புறம் திரும்பவும்","right":"வலப்புறம் திரும்பவும்","straight":"நேராகச் செல்லவும்",
      "slight left":"சற்று இடப்புறம் செல்லவும்","slight right":"சற்று வலப்புறம் செல்லவும்","uturn":"யூ டர்ன் எடுக்கவும்",
      "sharp left":"இடப்புறம் கூர்மையாகத் திரும்பவும்","sharp right":"வலப்புறம் கூர்மையாகத் திரும்பவும்"};
    if (step.type === "arrive") return "இலக்கை அடையவும்";
    if (step.type === "depart") return "பயணத்தைத் தொடங்கவும் " + (step.road || "");
    const road=step.road?" · "+step.road:"";
    const side=step.modifier?.includes("left")?"இடப்பக்கம்":step.modifier?.includes("right")?"வலப்பக்கம்":"";
    if(["exit roundabout","exit rotary"].includes(step.type)) return "சுற்றுவட்டத்திலிருந்து வெளியேறவும்"+road;
    if(step.type==="fork") return "சாலை பிரியும் இடத்தில் "+side+" செல்லவும்"+road;
    if(step.type==="merge") return side+" சாலையில் இணையவும்"+road;
    if(step.type==="on ramp") return side+" இணைப்புச் சாலையில் ஏறவும்"+road;
    if(step.type==="off ramp") return side+" வெளியேறும் வழியில் செல்லவும்"+road;
    if(step.type==="end of road") return "சாலை முடிவில் "+(turns[step.modifier]||"வரைபடத்தைப் பார்க்கவும்")+road;
    if (step.type?.includes("roundabout") || step.type === "rotary") return "ரவுண்டானாவில் " + (step.exit ? step.exit + " ஆம் வெளியேற்றத்தை எடுக்கவும்" : "தொடரவும்");
    if(turns[step.modifier]) return turns[step.modifier]+(step.road?" · "+step.road:"");
    const original=instruction(step);
    const compass={north:"வடக்கு",south:"தெற்கு",east:"கிழக்கு",west:"மேற்கு",northeast:"வடகிழக்கு",northwest:"வடமேற்கு",southeast:"தென்கிழக்கு",southwest:"தென்மேற்கு"};
    const start=original.match(/^(?:Head|Drive|Walk|Ride|Start) (north(?:east|west)?|south(?:east|west)?|east|west)(?: on (.+?))?[.]?$/i);
    if(start) return compass[start[1].toLowerCase()]+" நோக்கிச் செல்லவும்"+(start[2]?" · "+start[2]:"");
    const circle=original.match(/^Enter the roundabout and take the ([0-9]+)(?:st|nd|rd|th) exit(?: onto (.*))?[.]?$/i);
    if(circle) return "சுற்றுவட்டத்தில் "+circle[1]+" ஆவது வெளியேறும் வழியில் செல்லவும்"+(circle[2]?" · "+circle[2]:"");
    const phrases=[
      [/^Turn slightly left/i,turns["slight left"]],[/^Turn slightly right/i,turns["slight right"]],
      [/^Take the ramp on the left/i,"இடதுபுற இணைப்புச் சாலையில் செல்லவும்"],
      [/^Take the ramp on the right/i,"வலதுபுற இணைப்புச் சாலையில் செல்லவும்"],
      [/^Take the exit on the left/i,"இடதுபுற வெளியேறும் வழியில் செல்லவும்"],
      [/^Take the exit on the right/i,"வலதுபுற வெளியேறும் வழியில் செல்லவும்"],
      [/^You have arrived at your destination/i,"இலக்கை அடைந்துவிட்டீர்கள்"],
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
    if(!step.instruction&&["continue","new name","notification"].includes(step.type)) return "தொடர்ந்து செல்லவும்"+road;
    return original;
  }
