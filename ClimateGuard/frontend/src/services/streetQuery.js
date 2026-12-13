// Round outwards to a grid and request the surrounding streets, never exact pins.
export function streetQuery(path) {
  let south=90, north=-90, west=180, east=-180;
  for (const [lon,lat] of path) {
    south=Math.min(south,lat); north=Math.max(north,lat);
    west=Math.min(west,lon); east=Math.max(east,lon);
  }
  const down=v=>Math.floor((v-.002)*200)/200;
  const up=v=>Math.ceil((v+.002)*200)/200;
  const box=[down(south),down(west),up(north),up(east)].map(v=>v.toFixed(3));
  return "[out:json][timeout:35];way[highway]("+box.join(",")+");out body geom;rel(bw)[type=restriction];out body;";
}

export function parseStreets(data) {
  if (data?.remark || data?.error || !Array.isArray(data?.elements))
    throw Error("Incomplete street response");
  const streets = [], restrictions = [];
  for (const way of data.elements) {
    if (way.type === "relation" && way.tags?.type === "restriction" && Array.isArray(way.members))
      restrictions.push(way);
    if (way.type !== "way" || !way.tags?.highway) continue;
    if (!Array.isArray(way.geometry) || way.geometry.length < 2 ||
        way.nodes?.length !== way.geometry.length ||
        way.geometry.some(p => !Number.isFinite(p?.lat) || !Number.isFinite(p?.lon)))
      throw Error("Incomplete street geometry");
    streets.push([way.tags.name || way.tags["name:ta"] || "",way.geometry.map(p=>[p.lat,p.lon]),way.nodes,way.tags,way.id]);
  }
  if (!streets.length || streets.length > 35000) throw Error("Street coverage unavailable for this route.");
  return {streets,restrictions};
}
