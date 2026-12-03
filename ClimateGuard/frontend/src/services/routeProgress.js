export function routeProgress(path, coords) {
  const east = 111320 * Math.cos(coords.latitude * Math.PI / 180);
  let length = 0, closest = Infinity, along = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i];
    const x = (a[0]-coords.longitude)*east, y = (a[1]-coords.latitude)*111320;
    const dx = (b[0]-a[0])*east, dy = (b[1]-a[1])*111320;
    const segment = Math.hypot(dx,dy);
    if (!segment) continue;
    const t = Math.max(0, Math.min(1, -(x*dx+y*dy)/(segment*segment)));
    const offset = Math.hypot(x+t*dx,y+t*dy);
    if (offset < closest) { closest = offset; along = length + t*segment; }
    length += segment;
  }
  return {offset: closest, remaining: Math.max(0,length-along)};
}
