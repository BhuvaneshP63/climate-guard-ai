import {useState,useEffect} from "react";
import {useLocationContext} from "../context/LocationContext";
import LocationMap from "../components/LocationMap";
import {getCurrentRisk} from "../services/riskApi";
import {formatTemperature,readPreferences} from "../services/preferences";

export default function RiskPrediction(){
  const {location} = useLocationContext();
  const [revision,setRevision] = useState(0);
  const [result,setResult] = useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    getCurrentRisk(location.name,controller.signal,location).then(data=>{
      if (!controller.signal.aborted) setResult({location,revision,data});
    }).catch(()=>{
      if (!controller.signal.aborted) setResult({location,revision});
    });
    return ()=>controller.abort();
  },[location,revision]);
  const ready=result?.location===location && result.revision===revision;
  const data=ready && result.data;
  return <section className="data-page">
    <header className="page-heading"><h1>Risk Prediction</h1><button type="button" disabled={!ready} onClick={()=>setRevision(revision+1)}>Refresh</button></header>
    <LocationMap/>
    <section className="dashboard-card" aria-live="polite"><h2>Three-day forecast</h2>
      {!ready ? <p>Loading forecast…</p> : !data ? <p>Status unknown. Forecast unavailable. Try Refresh.</p> : <>
        <p>{data.displayName} · {data.forecastSource}</p>
        <h3>{data.riskLevel} · {data.climateScore}/100</h3>
        <p>Heat · {data.heatRisk} · Peak {data.temperatureMetric} · {formatTemperature(data.maxTemperature,readPreferences().unit)}</p>
        <p>Flood outlook · {data.floodRisk} · {data.maxRainfall} mm peak daily rain</p>
        <p>River discharge · {data.riverDischarge == null ? "Unavailable" : data.riverDischarge+" m³/s"}</p>
        <p>The index combines heat (40%) and flood outlook (60%). Street flooding and waterlogging status unknown.</p>
      </>}
    </section>
  </section>;
}
