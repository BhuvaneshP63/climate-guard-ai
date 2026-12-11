import {Translated} from "../services/language";
import {useEffect,useState} from "react";

export default function ProviderStatus() {
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try {
        const r=await fetch("/api/providers",{signal:controller.signal,cache:"no-store"});
        if(!r.ok) throw Error();
        const value=await r.json();
        if(!controller.signal.aborted) setResult({revision,value});
      } catch {if(!controller.signal.aborted) setResult({revision});}
    }
    load(); return ()=>controller.abort();
  },[revision]);
  const stamp=value=>value?new Date(value).toLocaleString():"Unknown";
  const value=result?.revision===revision && result.value;
  return <section className="dashboard-card"><h2><Translated>Data provider status</Translated></h2>
    <button type="button" onClick={()=>setRevision(n=>n+1)}><Translated>Refresh status</Translated></button>
    {value ? <><p><Translated>Official notice feed ·</Translated> <Translated>{value.notices.status}</Translated> <Translated>· Last success</Translated> {stamp(value.notices.lastSuccessAt)}</p>
      <p><Translated>Local notice snapshot ·</Translated> {stamp(value.snapshotUpdated)}</p>
      {Object.entries(value.providers).map(([host,p])=><p key={host}>{host} · <Translated>{p.available?"Responding":"Unavailable"}</Translated> <Translated>· Last success</Translated> {stamp(p.lastSuccessAt)}</p>)}
      {!Object.keys(value.providers).length && <p><Translated>No provider requests recorded since this server started.</Translated></p>}</>
      : <p role="status"><Translated>{result?.revision===revision?"Status unavailable":"Checking providers…"}</Translated></p>}
  </section>;
}
