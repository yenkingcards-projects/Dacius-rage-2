// Home cosmetic selection is independent of the army, guilding, layout and resources.
import assert from 'node:assert/strict';
import { KINGDOM_ORDER, KINGDOMS, HALL_STAGES, kingdomId, hallStage, hallBody, hallDeck, hallFlag } from '../js/kingdoms.js';
import { HERO_ORDER } from '../js/data.js';
assert.deepEqual(KINGDOM_ORDER.slice(1), HERO_ORDER);
assert.equal(HALL_STAGES.length,15);
assert.equal(new Set(HALL_STAGES.map(x=>x[0])).size,15);
for(const id of KINGDOM_ORDER){assert.equal(kingdomId(id),id);assert.ok(KINGDOMS[id].name);}
for(let lv=1;lv<=15;lv++){
  assert.ok(hallStage(lv)[1]);assert.ok(hallBody(lv)<hallDeck(lv)&&hallDeck(lv)<hallFlag(lv));
  if(lv>1)assert.ok(hallBody(lv)>hallBody(lv-1));
}
assert.equal(kingdomId('constructor'),'classic');
assert.equal(kingdomId(null),'classic');
const store = {};
globalThis.localStorage = { getItem:k=>store[k]??null, setItem:(k,v)=>store[k]=String(v), removeItem:k=>delete store[k] };
const {S,persist}=await import('../js/save.js');
assert.equal(S.cos.kingdom,'classic');
S.cos.flag='blue'; S.cos.owned=['blue','red']; S.cos.suit='red'; S.cos.orn={flowers:2};
S.cos.kingdom='thrillhouse';
const hero=S.hero, yard=JSON.stringify(S.yard),res=JSON.stringify(S.res),gold=S.gold;
persist();
const cur=await import('../js/save.js?kingdom-current');
assert.equal(cur.S.cos.kingdom,'thrillhouse');
assert.equal(cur.S.hero,hero);assert.equal(JSON.stringify(cur.S.yard),yard);assert.equal(JSON.stringify(cur.S.res),res);assert.equal(cur.S.gold,gold);
const old=JSON.parse(store['dr2-save-v1']);delete old.cos.kingdom;store['dr2-save-v1']=JSON.stringify(old);
const migrated=await import('../js/save.js?kingdom-old');
assert.equal(migrated.S.cos.kingdom,'classic');assert.deepEqual(migrated.S.cos.owned,['blue','red']);assert.equal(migrated.S.cos.orn.flowers,2);
assert.equal(migrated.S.cos.flag,'blue');assert.equal(JSON.stringify(migrated.S.yard),yard);
console.log('Kingdom selection, 15 architectural stages, old saves and unrelated cosmetic/army data preserved.');
