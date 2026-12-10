import {useSyncExternalStore} from "react";
const key="climateguard.interfaceLanguage";
function read(){try{return localStorage.getItem(key)||"en";}catch{return "en";}}
let language=read();
const listeners=new Set();
function subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
export function setLanguage(value){
  language=value;
  document.documentElement.lang=value;
  try{localStorage.setItem(key,value);}catch{/* Session preference still applies. */}
  listeners.forEach(listener=>listener());
}
document.documentElement.lang=language;
const labels={
  Dashboard:"முகப்பு",Weather:"வானிலை","Risk Prediction":"அபாயக் கணிப்பு","Safe Route":"பாதுகாப்பான வழி",History:"வரலாறு",Settings:"அமைப்புகள்",Help:"உதவி",
  "MAIN MENU":"முதன்மைப் பட்டியல்","Plan your route":"பயண வழியைத் திட்டமிடுங்கள்","Where are you going?":"எங்கு செல்கிறீர்கள்?",
  "Starting Location":"புறப்படும் இடம்",Destination:"சேருமிடம்","Show Route":"வழியைக் காட்டு","Add stop":"இடைநிறுத்தம் சேர்","Reverse journey":"வழியைத் திருப்பு",
  "Stop live location":"இருப்பிடக் கண்காணிப்பை நிறுத்து","Use my current location":"என் இருப்பிடத்தைப் பயன்படுத்து","Pin my starting point":"புறப்படும் இடத்தைக் குறி",
  "Pin destination":"சேருமிடத்தைக் குறி","Cancel pin selection":"தேர்வை ரத்து செய்",Car:"கார்",Bike:"மோட்டார் சைக்கிள்",Cycle:"மிதிவண்டி",Walk:"நடை",
  "Selected location":"தேர்ந்தெடுத்த இடம்","Choose location":"இடத்தைத் தேர்ந்தெடு","Clear location":"இடத்தை நீக்கு","Three-day forecast":"மூன்று நாள் முன்னறிவிப்பு",
  Refresh:"புதுப்பி","Risk Prediction":"அபாயக் கணிப்பு","Location and journey history":"இருப்பிடம் மற்றும் பயண வரலாறு","Saved journeys":"சேமித்த பயணங்கள்",
  "Download route outline":"வழித்தடத்தைப் பதிவிறக்கு","Download offline streets and directions":"தெரு வரைபடத்தையும் வழிகாட்டுதலையும் பதிவிறக்கு",
  "Status unknown. Forecast unavailable. Try Refresh.":"நிலை தெரியவில்லை. முன்னறிவிப்பு கிடைக்கவில்லை. புதுப்பிக்கவும்.",
  "Loading forecast…":"முன்னறிவிப்பு பெறப்படுகிறது…","Road map":"சாலை வரைபடம்","Google road map":"கூகுள் சாலை வரைபடம்",
  Traffic:"போக்குவரத்து","Public transit":"பொதுப் போக்குவரத்து",Satellite:"செயற்கைக்கோள்","Street View":"தெருக் காட்சி","Place reviews":"இட மதிப்புரைகள்"
};
export function useLanguage(){
  const value=useSyncExternalStore(subscribe,()=>language);
  return {language:value,t:text=>value==="ta"?(labels[text]||text):text};
}
