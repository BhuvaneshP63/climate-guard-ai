import {Translated} from "../services/language";
import {useLanguage} from "../services/language";
import {useState,useEffect} from "react";
import {useLocationContext} from "../context/LocationContext";
import LocationMap from "../components/LocationMap";
import {getCurrentRisk} from "../services/riskApi";
import {formatTemperature,readPreferences} from "../services/preferences";

export default function RiskPrediction(){
  const {t}=useLanguage();
  const {location} = useLocationContext();
  const [revision,setRevision] = useState(0);
  const [result,setResult] = useState(null);
  useEffect(()=>{
    if (!location) return;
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
    <header className="page-heading"><h1>{t("Risk Prediction")}</h1><button type="button" disabled={!location || !ready} onClick={()=>setRevision(revision+1)}>{t("Refresh")}</button></header>
    <LocationMap/>
    <section className="dashboard-card" aria-live="polite"><h2>{t("Three-day forecast")}</h2>
      {!location ? <p>{t("Choose location")}</p> : !ready ? <p>{t("Loading forecast…")}</p> : !data ? <p>{t("Status unknown. Forecast unavailable. Try Refresh.")}</p> : <>
        <p>{data.displayName} · {data.forecastSource}</p>
        <h3>{t(data.riskLevel)} · {data.climateScore}/100</h3>
        <p><Translated>Heat ·</Translated> {t(data.heatRisk)} <Translated>· Peak</Translated> {data.temperatureMetric} · {formatTemperature(data.maxTemperature,readPreferences().unit)}</p>
        <p><Translated>Flood outlook ·</Translated> {t(data.floodRisk)} · {data.maxRainfall} <Translated>mm peak daily rain</Translated></p>
        <p><Translated>River discharge ·</Translated> {data.riverDischarge == null ? "Unavailable" : data.riverDischarge+" m³/s"}</p>
        <p><Translated>The index combines heat (40%) and flood outlook (60%). Street flooding and waterlogging status unknown.</Translated></p>
      </>}
    </section>
  </section>;
}
