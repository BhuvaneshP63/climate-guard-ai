// Reduce vertices for the street request only. Keep the original route in the download.
function simplify(path) {
  const last = path.length - 1;
  const keep = new Set([0,last]);
  const pending = [[0,last]];
  while (pending.length) {
    const [a,b] = pending.pop();
    const [x,y] = path[a];
    const dx = path[b][0]-x, dy = path[b][1]-y;
    let max = 0.0004, pivot = -1; // less than 50 m within Tamil Nadu
    for(let i=a+1;i<b;i++) {
      const u=path[i][0]-x, v=path[i][1]-y;
      const t=Math.min(1,Math.max(0,(u*dx+v*dy)/(dx*dx+dy*dy||1)));
      const distance=Math.hypot(u-t*dx,v-t*dy);
      if(distance>max) {max=distance; pivot=i;}
    }
    if(pivot>=0) {
      keep.add(pivot);
      pending.push([a,pivot],[pivot,b]);
    }
  }
  return path.filter((_,i)=>keep.has(i));
}

export function streetQuery(path,[s,w,n,e]) {
  if ((n-s+.008)*(e-w+.008)<=.001) {
    return "[out:json][timeout:20];way[highway]("+[s-.004,w-.004,n+.004,e+.004].join(",")+");out body geom;rel(bw)[type=restriction];out body;";
  }
  const points=simplify(path).map(([lng,lat])=>lat.toFixed(5)+","+lng.toFixed(5));
  return "[out:json][timeout:50];way[highway](around:150,"+points.join(",")+");out body geom;rel(bw)[type=restriction];out body;";
}
