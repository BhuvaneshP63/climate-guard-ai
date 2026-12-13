export function turnPrompt(text) {
  const phrase=text.trim().toLowerCase();
  const patterns=[
    ["slightLeft",/^(?:bear left|turn slightly left|slight left|சற்று இடப்புறம்)/],
    ["slightRight",/^(?:bear right|turn slightly right|slight right|சற்று வலப்புறம்)/],
    ["sharpLeft",/^(?:turn sharp left|sharp left|இடப்புறம் கூர்மையாக)/],
    ["sharpRight",/^(?:turn sharp right|sharp right|வலப்புறம் கூர்மையாக)/],
    ["left",/^(?:turn left\b|இடப்புறம் திரும்பவும்)/],
    ["right",/^(?:turn right\b|வலப்புறம் திரும்பவும்)/],
    ["uturn",/^(?:(?:make a |turn )?u[- ]?turn\b|யூ டர்ன்)/],
    ["straight",/^(?:continue straight\b|go straight\b|நேராகச் செல்லவும்)/]
  ];
  return patterns.find(([,pattern])=>pattern.test(phrase))?.[0] || "turn";
}

// Short eSpeak NG recordings are used only when device speech is unavailable.
let pack;
function recordings(){
  if(!pack) pack=fetch("/assets/turn-prompts-v1.json").then(r=>{
    if(!r.ok) throw Error("Prompt download failed");
    return r.json();
  }).catch(error=>{pack=null;throw error;});
  return pack;
}

export function navigationAudio(onError) {
  let context, source, generation=0;
  function stop(){
    generation++;
    window.speechSynthesis?.cancel();
    source?.stop();
    source=null;
  }
  function prepare(){
    const Engine=window.AudioContext || window.webkitAudioContext;
    if(Engine){
      try {
        context ??= new Engine();
        context.resume().catch(()=>{});
      } catch { /* device speech can still work */ }
    }
  }
  function speak(text,language,key=turnPrompt(text)){
    const engine=window.speechSynthesis;
    const code=language.slice(0,2);
    const voice=engine?.getVoices?.().find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===code);
    const ticket=++generation;
    async function fallback(){
      if(ticket!==generation)return;
      try {
        const encoded=(await recordings())[code][key];
        const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
        const audio=await context.decodeAudioData(bytes.buffer);
        if(ticket!==generation)return;
        if(context.state!=="running")throw Error("Playback unavailable");
        source?.stop();
        source=context.createBufferSource();
        source.buffer=audio;
        source.connect(context.destination);
        source.start();
      } catch { if(ticket===generation)onError(); }
    }
    if(!voice || !window.SpeechSynthesisUtterance) return fallback();
    try {
      const u=new SpeechSynthesisUtterance(text);
      u.voice=voice;
      u.lang=language;
      u.onerror=e=>{if(!["canceled","interrupted"].includes(e.error))fallback();};
      engine.speak(u);
    } catch {fallback();}
  }
  return {prepare,speak,stop,dispose(){stop();context?.close();context=null;}};
}
