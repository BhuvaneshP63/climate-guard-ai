import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {turnPrompt} from '../src/services/navigationAudio.js';

test('English and Tamil turn recordings distinguish direction and severity',()=>{
  for(const [a,b,expected] of [
    ['Turn right onto Main Road','வலப்புறம் திரும்பவும்','right'],
    ['Turn left.','இடப்புறம் திரும்பவும்','left'],
    ['Slight right','சற்று வலப்புறம் செல்லவும்','slightRight'],
    ['Sharp left','இடப்புறம் கூர்மையாகத் திரும்பவும்','sharpLeft'],
    ['Make a U-turn','யூ டர்ன் எடுக்கவும்','uturn'],
    ['Continue straight','நேராகச் செல்லவும்','straight'],
    ['Keep right at fork','பிரிவில் வலப்பக்கம் செல்லவும்','turn']
  ]){
    assert.equal(turnPrompt(a),expected);
    assert.equal(turnPrompt(b),expected);
  }
});
test('both voice packs contain the complete set of prompts',()=>{
  const pack=JSON.parse(readFileSync(new URL('../public/assets/turn-prompts-v1.json',import.meta.url)));
  for(const lang of ['ta','en']){
    for(const key of ['start','left','right','slightLeft','slightRight','sharpLeft','sharpRight','straight','uturn','away','arrive','follow','turn'])
      assert.ok(pack[lang][key].length>1000);
  }
});
