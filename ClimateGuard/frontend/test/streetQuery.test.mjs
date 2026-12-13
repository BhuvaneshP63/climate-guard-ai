import {test} from "node:test";
import assert from "node:assert/strict";
import {streetQuery,parseStreets} from "../src/services/streetQuery.js";

test("offline request rounds the bounding box outwards and hides precise pins",()=>{
  const path=[[76.95587,11.01683],[76.95586,11.01681],[76.9997,11.0797]];
  const query=streetQuery(path);
  assert.ok(query.includes("11.010,76.950,11.085,77.005)"));
  assert.equal(path[0][0],76.95587);
});
const way={type:"way",id:3,nodes:[4,5],tags:{highway:"primary",oneway:"yes",name:"Main"},
  geometry:[{lat:11,lon:77},{lat:11.1,lon:77}]};
test("offline response preserves one-way information, node IDs and restrictions",()=>{
  const rule={type:"relation",tags:{type:"restriction"},members:[]};
  const data=parseStreets({elements:[way,rule]});
  assert.deepEqual(data.streets,[["Main",[[11,77],[11.1,77]],[4,5],way.tags,3]]);
  assert.deepEqual(data.restrictions,[rule]);
});
test("server errors and incomplete geometry cannot produce a street download",()=>{
  for(const invalid of [{error:"denied"},{elements:[]},{remark:"timeout",elements:[way]},
      {elements:[{...way,geometry:[null,null]}]},{elements:[{...way,nodes:[4]}]}])
    assert.throws(()=>parseStreets(invalid));
});
