export function addRouteOverlays(maps, map, path, route) {
  const overlays = [];
  const points = path.map(([lng,lat]) => ({lat,lng}));
  const popup = new maps.InfoWindow();
  function marker(position, fillColor, title) {
    const item = new maps.Marker({map, position, title, icon: {
      path: maps.SymbolPath.CIRCLE, scale: 7, strokeColor: "white", strokeWeight: 2, fillColor, fillOpacity: 1
    }});
    item.addListener("click", () => {
      const label = document.createElement("div");
      label.style.color = "#163536";
      label.textContent = title;
      popup.setContent(label); popup.open({map,anchor:item});
    });
    overlays.push(item);
  }
  if (route) {
    overlays.push(new maps.Polyline({map, path: points, strokeColor: "#ffffff", strokeWeight: 8, clickable: false, zIndex: 1}));
    overlays.push(new maps.Polyline({map, path: points, strokeColor: "#2563eb", strokeWeight: 5, zIndex: 2}));
    for (const [i,p] of (route.riskPoints || []).entries()) {
      marker({lat:p.latitude,lng:p.longitude},"#365ca1",
        `Checkpoint ${i+1} · Heat: ${p.heatRisk} · Flood: ${p.floodRisk} · Peak daily rain: ${p.maxRainfall ?? "unknown"} mm`);
    }
    const zones = new maps.Data({map});
    zones.setStyle({fillColor:"#b83252",fillOpacity:.18,strokeColor:"#ab294b",strokeWeight:2});
    for (const a of route.healthAlerts || []) {
      if (a.kind === "containment" && a.geometry) zones.addGeoJson({type:"Feature",geometry:a.geometry,properties:{title:a.title}});
    }
    zones.addListener("click", event => {
      const label=document.createElement("div"); label.style.color="#163536";
      label.textContent=event.feature.getProperty("title"); popup.setContent(label);
      popup.setPosition(event.latLng); popup.open({map});
    });
    overlays.push(zones);
  }
  marker(points[0],"#169950",route ? "Mapped road start" : "Starting point");
  if (points.length>1 && (route || points[0].lat!==points.at(-1).lat || points[0].lng!==points.at(-1).lng))
    marker(points.at(-1),"#dc4545","Destination");
  return () => {popup.close(); for(const item of overlays) item.setMap(null);};
}
