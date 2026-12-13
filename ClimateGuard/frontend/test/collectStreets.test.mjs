import {test} from "node:test";
import assert from "node:assert/strict";
import {collectStreets} from "../src/services/collectStreets.js";

const path=Array.from({length:62},(_,i)=>[77+i*.055,11]);
const pack=id=>({streets:[["Road",[],[],{},id]],restrictions:[{id}]});

test("a long route retains good sections and retries only gaps",async()=>{
  const cache=new Map();
  const result=await collectStreets(path,async section=>{
    if(section[0]===path[12])throw Error("network");
    return pack(section[0][0]);
  },cache);
  assert.equal(result.streets.length,60);
  assert.deepEqual(result.missing,[[[11,path[12][0]],[11,path[13][0]]]]);
  let requests=0;
  const retry=await collectStreets(path,async section=>{requests++;return pack(section[0][0])},cache);
  assert.equal(requests,1);
  assert.equal(retry.streets.length,61);
  assert.equal(retry.missing.length,0);
});
test("stop on rate limits, keep restrictions, bound memory",async()=>{
  let calls=0;
  const partial=await collectStreets(path,async()=>{
    if(++calls===2)throw Object.assign(Error("429"),{stop:true});
    return pack(1);
  });
  assert.equal(calls,2);
  assert.equal(partial.missing.length,60);
  assert.deepEqual(partial.restrictions,[{id:1}]);
  const bounded=await collectStreets(path,async s=>pack(s[0][0]),new Map(),()=>{},2);
  assert.equal(bounded.streets.length,2);
  assert.equal(bounded.missing.length,59);
});
