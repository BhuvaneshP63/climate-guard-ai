import {streetQuery} from "./streetQuery.js";

// Keep successful sections only while this route is open. No persistent GPS history.
export async function collectStreets(path,load,cache=new Map(),progress=()=>{},maxRoads=35000) {
  const chunks=[];
  let part=[], length=0;
  for(const point of path){
    const last=part.at(-1);
    if(last) length+=Math.hypot(last[0]-point[0],last[1]-point[1]);
    part.push(point);
    if(length>=.05 || part.length>=2500){
      chunks.push(part);
      part=[point]; length=0;
    }
  }
  if(part.length>1) chunks.push(part);
  const roads=new Map(), rules=new Map(), missing=[];
  let stopped=false, failures=0;
  async function add(section,split){
    const key=streetQuery(section);
    let result=cache.get(key);
    if(!result && !stopped) {
      try {
        result=await load(section);
        failures=0;
      } catch(error) {
        if(split && section.length>2 && error.retrySmaller){
          const mid=Math.floor(section.length/2);
          await add(section.slice(0,mid+1),false);
          await add(section.slice(mid),false);
          return;
        }
        if(error.stop || ++failures>=3) stopped=true;
      }
    }
    if(result){
      const extra=result.streets.filter(w=>!roads.has(w[4]));
      if(roads.size+extra.length<=maxRoads){
        for(const w of extra) roads.set(w[4],w);
        for(const r of result.restrictions) rules.set(r.id,r);
        cache.set(key,result);
        return;
      }
      stopped=true;
    }
    missing.push(section.map(([x,y])=>[y,x]));
  }
  for(const [i,section] of chunks.entries()){
    await add(section,true);
    progress(i+1,chunks.length);
  }
  return {streets:[...roads.values()],restrictions:[...rules.values()],missing};
}
