import {test} from "node:test";
import assert from "node:assert/strict";
import {direction} from "../src/services/directions.js";

test("Tamil directions preserve junction type and street names",()=>{
  assert.equal(direction({type:"exit roundabout",modifier:"right",road:"Avinashi Road"},true),"சுற்றுவட்டத்திலிருந்து வெளியேறவும் · Avinashi Road");
  assert.match(direction({type:"fork",modifier:"left"},true),/இடப்பக்கம்/);
  assert.match(direction({type:"merge",modifier:"right"},true),/வலப்பக்கம்/);
});
test("Provider directions retain exits, names and compass orientation",()=>{
  const turn=instruction=>direction({type:"continue",instruction},true);
  assert.equal(turn("Head northwest on Main Road."),"வடமேற்கு நோக்கிச் செல்லவும் · Main Road");
  assert.match(turn("Enter the roundabout and take the 3rd exit onto Park Street."),/3 .*Park Street/);
  assert.equal(turn("Turn right onto Hill Road"),"வலப்புறம் திரும்பவும் · Hill Road");
  assert.equal(turn("Cross at the marked island"),"Cross at the marked island");
  assert.equal(direction({instruction:"Turn right"},false),"Turn right");
});
