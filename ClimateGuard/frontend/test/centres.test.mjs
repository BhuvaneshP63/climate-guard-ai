import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {offlineRoute} from "../src/services/offlineRouting.js";
const read=path=>readFileSync(new URL(path,import.meta.url));
const bounds=JSON.parse(read("../src/services/centreBounds.json"));
const sources=JSON.parse(read("../src/services/districtSources.json"));
const {packs}=JSON.parse(gunzipSync(read("../public/assets/tn-centres-v1.bin")));
test("all district links are HTTPS government sources",()=>{
  assert.equal(Object.keys(sources).length,38);
  for(const url of Object.values(sources)) assert.match(url,/^https:\/\/[a-z]+\.nic\.in\//);
});
test("every packaged centre has a dated street sample with a working offline walking path",()=>{
  assert.deepEqual(Object.keys(packs).sort(),Object.keys(bounds).sort());
  for(const [district,[s,w,n,e]] of Object.entries(bounds)){
    assert.ok(sources[district]);
    const {streets,restrictions,osmBase}=packs[district];
    assert.ok(Number.isFinite(Date.parse(osmBase)));
    const pass=streets.some(([,line])=>{
      const pts=line.filter(([y,x])=>x>=w && x<=e && y>=s && y<=n);
      return pts.length>1 && offlineRoute(streets,"pedestrian",[pts[0],pts.at(-1)],restrictions)?.length>25;
    });
    assert.ok(pass,district);
  }
});
