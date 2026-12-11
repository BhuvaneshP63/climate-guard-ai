import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

test("periodic checks ignore expired and repeated notices and stop after opt-out",async()=>{
  const events={}, shown=[], data=new Map();
  const self={
    Notification:{permission:"granted"},
    registration:{showNotification:async(title,options)=>shown.push(options)},
    addEventListener:(key,fn)=>{events[key]=fn;}
  };
  const cache={match:async key=>data.get(key)?.clone(),put:async(k,v)=>data.set(k,v)};
  data.set("/watched",Response.json({version:"one",routes:[{names:["Erode"]}]}));
  let calls=0;
  const fetch=async()=>{
    calls++;
    return Response.json({notices:[
      {title:"Test notice",source:"https://erode.nic.in/",district:"Erode",through:"2099-01-01"},
      {title:"Expired",expiresAt:"2001-01-01T00:00:00Z"}
    ]});
  };
  vm.runInNewContext(readFileSync(new URL("../public/alerts-worker.js",import.meta.url),"utf8"),
    {self,fetch,Response,AbortSignal,caches:{open:async()=>cache}});
  async function tick(){
    let pending;
    events.periodicsync({tag:"climateguard-advisories",waitUntil:p=>{pending=p;}});
    await pending;
  }
  await tick();
  await tick();
  assert.equal(shown.length,1);
  assert.match(shown[0].body,/Test notice/);
  data.delete("/watched");
  await tick();
  assert.equal(calls,2);
});
