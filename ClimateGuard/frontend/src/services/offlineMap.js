export function offlineMap(path) {
  let west=Infinity, east=-Infinity, south=Infinity, north=-Infinity;
  for (const [lon,lat] of path) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) throw Error("Invalid route coordinates");
    west=Math.min(west,lon); east=Math.max(east,lon); south=Math.min(south,lat); north=Math.max(north,lat);
  }
  const aspect=Math.cos((north+south)*Math.PI/360);
  const scale=Math.min(900/Math.max((east-west)*aspect,.00001),560/Math.max(north-south,.00001));
  const points=path.map(([lon,lat])=>[(500+(lon-(west+east)/2)*aspect*scale).toFixed(1),(345-(lat-(south+north)/2)*scale).toFixed(1)]);
  const marker=([x,y],color)=>`<circle cx="${x}" cy="${y}" r="7" fill="${color}" stroke="white"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 710"><title>Offline route map</title><rect width="100%" height="100%" fill="#102732"/><g fill="white" font-family="sans-serif"><text x="28" y="36" font-size="24">ClimateGuard · Saved route</text><text x="28" y="677">Green: start · Red: destination · North up · Route outline only · No live updates</text></g><polyline points="${points.map(p=>p.join(",")).join(" ")}" fill="none" stroke="#83e5c1" stroke-width="4"/>${marker(points[0],"#16a35e")}${marker(points.at(-1),"#eb4343")}<text x="28" y="700" fill="white">Road data © OpenStreetMap contributors · openstreetmap.org/copyright</text></svg>`;
}
