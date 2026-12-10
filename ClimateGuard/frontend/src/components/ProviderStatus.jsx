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
  return <section className="dashboard-card"><h2>Data provider status</h2>
    <button type="button" onClick={()=>setRevision(n=>n+1)}>Refresh status</button>
    {value ? <><p>Official notice feed · {value.notices.status} · Last success {stamp(value.notices.lastSuccessAt)}</p>
      <p>Local notice snapshot · {stamp(value.snapshotUpdated)}</p>
      {Object.entries(value.providers).map(([host,p])=><p key={host}>{host} · {p.available?"Responding":"Unavailable"} · Last success {stamp(p.lastSuccessAt)}</p>)}
      {!Object.keys(value.providers).length && <p>No provider requests recorded since this server started.</p>}</>
      : <p role="status">{result?.revision===revision?"Status unavailable":"Checking providers…"}</p>}
  </section>;
}
