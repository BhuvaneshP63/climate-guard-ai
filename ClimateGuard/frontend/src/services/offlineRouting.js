// Embedded in the portable map. Keep this function independent of the app and network.
export function offlineRoute(streets, mode, points) {
  const graph = new Map();
  const walking = mode === "pedestrian", cycling = mode === "bicycle";
  const vehicle = walking ? "foot" : cycling ? "bicycle" : mode === "car" ? "motorcar" : "motorcycle";
  const metres = (a,b) => 111320 * Math.hypot(a[0]-b[0], (a[1]-b[1])*Math.cos(a[0]*Math.PI/180));
  for (const [name,coords,ids,t] of streets) {
    if (!ids || ids.length !== coords.length || !t) continue;
    const access = t[vehicle] ?? (!walking && !cycling ? t.motor_vehicle : undefined)
      ?? (!walking ? t.vehicle : undefined) ?? t.access;
    if (access && !["yes","permissive","designated","official"].includes(access)) continue;
    if (["construction","proposed","abandoned","raceway","platform"].includes(t.highway)) continue;
    if (!t[vehicle]) {
      if ((walking || cycling || mode==="motorcycle") && /^motorway/.test(t.highway)) continue;
      if (!walking && ["footway","pedestrian","steps","bridleway"].includes(t.highway)) continue;
      if (!walking && !cycling && ["cycleway","path","track","corridor"].includes(t.highway)) continue;
    }
    const one = t["oneway:"+vehicle] ?? (walking ? "no" : t.oneway ??
      (t.junction === "roundabout" || t.highway === "motorway" ? "yes" : "no"));
    if (!["yes","true","1","-1","no","false","0"].includes(one)) continue;
    for (let i=0;i<ids.length;i++) {
      if (!graph.has(ids[i])) graph.set(ids[i],{point:coords[i],edges:[]});
      if (!i) continue;
      const a=graph.get(ids[i-1]), b=graph.get(ids[i]);
      const distance=metres(a.point,b.point);
      if (one !== "-1") a.edges.push({to:b,distance,name});
      if (!["yes","true","1"].includes(one)) b.edges.push({to:a,distance,name});
    }
  }
  const via=points.map(point=>{
    let best=null, range=100;
    for (const node of graph.values()) {
      const d=metres(point,node.point);
      if (d<range) {best=node;range=d;}
    }
    return best;
  });
  if (via.some(v=>!v)) return null;
  const line=[via[0].point], roads=[];
  let length=0;
  for(let i=1;i<via.length;i++){
    const start=via[i-1], goal=via[i], heap=[[0,start]];
    const costs=new Map([[start,0]]), prev=new Map();
    while(heap.length){
      const [cost,node]=heap[0], tail=heap.pop();
      if(heap.length){
        let j=0;
        while(j*2+1<heap.length){
          let k=j*2+1;
          if(k+1<heap.length && heap[k+1][0]<heap[k][0]) k++;
          if(heap[k][0]>=tail[0]) break;
          heap[j]=heap[k]; j=k;
        }
        heap[j]=tail;
      }
      if(cost!==costs.get(node)) continue;
      if(node===goal) break;
      for(const {to,distance,name} of node.edges){
        const next=cost+distance;
        if(next >= (costs.get(to) ?? Infinity)) continue;
        costs.set(to,next); prev.set(to,{node,name,distance});
        let k=heap.length;
        while(k && heap[(k-1)>>1][0]>next){heap[k]=heap[(k-1)>>1]; k=(k-1)>>1;}
        heap[k]=[next,to];
      }
    }
    if(!costs.has(goal)) return null;
    const leg=[];
    for(let n=goal;n!==start;n=prev.get(n).node) leg.push({point:n.point,...prev.get(n)});
    for(const {point,name,distance} of leg.reverse()){
      line.push(point); length+=distance;
      if(roads.at(-1)?.name===name) roads.at(-1).distance+=distance;
      else roads.push({name,distance});
    }
  }
  return {line,roads,length};
}
