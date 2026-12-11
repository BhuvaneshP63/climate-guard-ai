import {Translated} from "../services/language";
import {useEffect,useState} from "react";

export default function SavedAlerts({journey}) {
  const [result,setResult]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    let timer;
    async function check(){
      try {
        const response=await fetch("/api/journey-notices",{method:"POST",signal:controller.signal,
          headers:{"Content-Type":"application/json"},body:JSON.stringify({line:journey.line,
            names:[journey.start,...journey.stops,journey.destination].map(p=>p.name)})});
        if (!response.ok) throw Error();
        const data=await response.json();
        if(!controller.signal.aborted) setResult(data);
      } catch { if(!controller.signal.aborted) setResult({status:"unavailable",notices:[]}); }
      if(!controller.signal.aborted) timer=setTimeout(check,300000);
    }
    check();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[journey]);
  return <section aria-live="polite">{!result ? <Translated>Checking notices…</Translated> : <>
    <small><Translated>Official feed ·</Translated> <Translated>{result.status}</Translated> <Translated>· Local coverage incomplete</Translated></small>
    {result.notices.map(n=><p key={[n.kind,n.title,n.source,n.district,n.from].join("|")}><a href={n.source} target="_blank" rel="noreferrer">{n.title}</a> · {n.district} <Translated>· through</Translated> {n.through}</p>)}
    {!result.notices.length && <p><Translated>No active match in checked records. Local status unknown.</Translated></p>}
  </>}</section>;
}
