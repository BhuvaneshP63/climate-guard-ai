import {test} from "node:test";
import assert from "node:assert/strict";
import {offlineRoute} from "../src/services/offlineRouting.js";
const a=[11,77], b=[11,77.001], c=[11,77.002], d=[11.001,77.001];
const street=(name,points,nodes,options={})=>[name,points,nodes,{highway:"residential",...options}];
const main=street("Main",[a,b,c],[1,2,3],{oneway:"yes"});
const side=street("Side",[b,d],[2,4]);
test("direction, stops, distance and reverse walking",()=>{
  const trip=offlineRoute([main,side],"car",[a,d,c]);
  assert.deepEqual(trip.line,[a,b,d,b,c]);
  assert.ok(trip.length>430 && trip.length<450);
  assert.equal(offlineRoute([main],"motorcycle",[c,a]),null);
  assert.deepEqual(offlineRoute([main],"pedestrian",[c,a]).line,[c,b,a]);
});
test("no invented links across bridges, private roads or outside the extract",()=>{
  for(const road of [street("Bridge",[b,d],[5,4]),street("Private",[b,d],[2,4],{access:"private"})])
    assert.equal(offlineRoute([main,road],"car",[a,d]),null);
  assert.equal(offlineRoute([main],"car",[[12,77],a]),null);
});
test("bicycle rules and shortest valid branch",()=>{
  const path=street("Cycle",[a,c],[1,3],{highway:"cycleway"});
  const detour=street("Detour",[a,d,c],[1,4,3]);
  assert.deepEqual(offlineRoute([detour,path],"bicycle",[a,c]).line,[a,c]);
  assert.deepEqual(offlineRoute([detour,path],"car",[a,c]).line,[a,d,c]);
});

import {deviationTracker} from "../src/services/deviation.js";
test("via node restrictions and conditional access",()=>{
  const roads=[[...main,10],[...side,11]];
  const restriction={members:[{role:"from",ref:10},{role:"via",type:"node",ref:2},{role:"to",ref:11}],tags:{restriction:"no_left_turn"}};
  assert.equal(offlineRoute(roads,"car",[a,d],[restriction]),null);
  assert.deepEqual(offlineRoute(roads,"pedestrian",[a,d],[restriction]).line,[a,b,d]);
  assert.equal(offlineRoute([street("Closed",[a,b],[1,2],{"access:conditional":"no @ (Mo)"})],"car",[a,b]),null);
});
test("ignore weak and duplicate fixes, reroute after sustained deviation, enforce cooldown",()=>{
  const track=deviationTracker();
  for(const t of [0,3000,6000]) assert.equal(track(t,50000,500),false);
  for(const t of [9000,9000,12000]) assert.equal(track(t,10,90),false);
  assert.equal(track(15000,10,90),true);
  for(const t of [18000,21000,24000]) assert.equal(track(t,10,90),false);
});
