// Expanded home Yard: progression, save migration, placements, friends and battle isolation.
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, yardSize, syncYardSize, persist, getWorld, newId } = await import('../js/save.js');
const { enterVoid, leaveVoid } = await import('../js/conquer.js');
const { key } = await import('../js/world.js');
const { B, GRID } = await import('../js/data.js');
const { applyPreset, PRESETS, saveSlot, loadSlot } = await import('../js/layouts.js');
const { myCode, readCode } = await import('../js/friends.js');
const { Battle, duckWaves } = await import('../js/battle.js');
const { fitYard, V } = await import('../js/view.js');
const yardBefore = JSON.stringify(S.yard);
assert.equal(yardSize(), GRID);
const v2 = myCode(), oldFriend = readCode(v2);
assert.equal(oldFriend.size, GRID);
assert.equal(oldFriend.layout.length, S.yard.filter(e=>B[e.t].kind !== 'deco').length);
S.hole = 1;
assert.ok(enterVoid('dacius'));
assert.equal(yardSize(), 32);
assert.equal(JSON.stringify(S.yard), yardBefore, 'no existing coords or IDs moved');
const W = getWorld(), claims = [...W.values()].filter(t=>t.land !== 'lake').map(t=>key(t.q,t.r));
function claim(pct) {
  const n = Math.ceil(pct * claims.length);
  S.world.owned = Object.fromEntries(claims.filter(k=>k!=='0,0').slice(0,n-1).concat('0,0').map(k=>[k,1]));
}
claim(.24); syncYardSize(); assert.equal(yardSize(),32);
claim(.25); syncYardSize(); assert.equal(yardSize(),36);
claim(.75); syncYardSize(); assert.equal(yardSize(),40);
claim(.05); syncYardSize(); assert.equal(yardSize(),40);
leaveVoid(); assert.equal(yardSize(),40);
assert.equal(JSON.stringify(S.yard), yardBefore);
const edge = { t:'gerald', lv:2, id:newId(), x:36,y:36 };
S.yard.push(edge); saveSlot(0);
const originalEdge = [edge.x,edge.y];
// Layouts all respect expanded bounds and don't overlap any building.
function legal() {
  const occ = new Set();
  for (const e of S.yard) {
    const b = B[e.t];
    assert.ok(e.x>=1&&e.y>=1&&e.x+b.size<=yardSize()-1&&e.y+b.size<=yardSize()-1, 'fits yard');
    for(let y=e.y;y<e.y+b.size;y++)for(let x=e.x;x<e.x+b.size;x++){const k=x+','+y;assert.ok(!occ.has(k),'no overlap: '+k);occ.add(k);}
  }
}
for(const kind in PRESETS){applyPreset(kind);legal();}
loadSlot(0);legal();assert.deepEqual([edge.x,edge.y], originalEdge);
// Larger friend code records size, and can serialize beyond old one-byte count.
const occ=new Set();
for(const e of S.yard)for(let y=e.y;y<e.y+B[e.t].size;y++)for(let x=e.x;x<e.x+B[e.t].size;x++)occ.add(x+','+y);
for(let y=1; y<39 && S.yard.length<280; y++)for(let x=1;x<39 && S.yard.length<280;x++)if(!occ.has(x+','+y)) S.yard.push({t:'fence',lv:1,x,y,id:newId()});
const v3 = myCode(), friend = readCode(v3);
assert.equal(friend.size,40); assert.ok(friend.layout.length > 255);
assert.ok(friend.layout.some(b=>b.x===36 && b.y===36));
assert.equal(readCode(v2).size,24, 'old friend codes still read');
// Per-battle board: grid, distance fields and edge-spawn waves must work at x/y>24.
const layout = [{t:'hall',lv:1,x:10,y:10},{t:'gerald',lv:2,x:36,y:36}];
const waves = duckWaves(3,10,737,40);
assert.ok(waves.every(w=>w.x <40&&w.y<40));
assert.ok(waves.some(w=>w.x>24 || w.y>24));
const battle = new Battle({layout,size:40,mode:'defend',waves,seed:12});
assert.equal(battle.grid.length,1600);assert.equal(battle.grid[36*40+36],1);
assert.equal(battle.field(battle.bs[1],false).length,1600);
battle.finish(); assert.ok(battle.over);
const normal=new Battle({layout:[layout[0]],army:{hooper:1},seed:12});assert.equal(normal.grid.length,576);
assert.equal(normal.canDeploy(28,28),false);
const practice=new Battle({layout,size:40,army:{hooper:1},seed:12});assert.equal(practice.canDeploy(30,30),true);
V.W=390;V.H=844;fitYard(true,40);assert.equal(V.boardSize,40);assert.ok(V.bounds.y1>1200);
fitYard(false);assert.equal(V.boardSize,24);
persist();
// Reload an old save, lacking yardSize, that already owns a large part of the parked Void.
const saved=JSON.parse(store['dr2-save-v1']);
delete saved.yardSize;
saved.maps.void.world.owned=Object.fromEntries(claims.slice(0,Math.ceil(.75*claims.length)).map(k=>[k,1]));
store['dr2-save-v1']=JSON.stringify(saved);
const reloaded=await import('../js/save.js?old-yard');
assert.equal(reloaded.yardSize(),40);assert.ok(reloaded.S.yard.some(e=>e.x===36&&e.y===36));
console.log('expanded Yard progression, layouts, friend codes, camera, battle and old saves: all good');
