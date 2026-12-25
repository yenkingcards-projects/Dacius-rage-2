import assert from 'node:assert/strict';
import { B, BUILD_ORDER } from '../js/data.js';
import { Siege, TOWERS, TOWER_ORDER, FORT_TOWERS, makeRoad, makeWave, waveProfile, waveCount } from '../js/siegesim.js';
import { PATHS } from '../js/boons.js';

assert.deepEqual(TOWER_ORDER.filter(t => TOWERS[t].tdOnly), ['arc', 'gravity']);
for (const t of ['arc','gravity']) {
  assert(!B[t] && !BUILD_ORDER.includes(t) && !FORT_TOWERS.includes(t));
  assert.equal(PATHS[t].length, 2);
  const lock = new Siege({ hall: TOWERS[t].hall - 1, seed: 11 });
  lock.coins = 10000;
  assert.equal(lock.build(0, t), false);
  const s = new Siege({ hall: TOWERS[t].hall, seed: 11, forts: [{ i: 0, t, lv: 3 }] });
  s.coins = 10000;
  assert.equal(s.pads[0].b, null);
  assert(s.build(0, t));
  for (let lv = 1; lv < 4; lv++) assert(s.upgrade(0));
  assert(s.upgrade(0, PATHS[t][0].id));
  assert(s.pads[0].b.def);
}
const types = new Set(), biomes = new Set(), layouts = new Set();
for (let i = 0; i < 90; i++) {
  const seed = i * 2971 + 3, r = makeRoad(seed), old = makeRoad(seed, 1);
  assert.deepEqual(r, makeRoad(seed));
  assert(old.layout < 3);
  assert(r.pads.length >= 10);
  const tiles = new Set(r.tiles.map(p => p.join(',')));
  for(const p of r.pads) for(let i=0;i<2;i++) for(let j=0;j<2;j++) assert(!tiles.has([p.x+i,p.y+j].join(',')));
  layouts.add(r.layout); biomes.add(r.biome.id);
  for (let n = 0; n < waveCount(12); n++) {
    const p = waveProfile(12,n,seed), a = makeWave(12,n,seed);
    assert.deepEqual(a,makeWave(12,n,seed));
    types.add(p.id);
    if (p.id === 'flock') assert(a.filter(t=>t==='drake').length / a.length > .4);
    if (p.id === 'rush') assert(a.filter(t=>t==='waddler').length / a.length > .6);
    if (p.id === 'armor') assert(a.some(t=>t==='knight'));
  }
}
assert.equal(layouts.size, 9);
assert.equal(biomes.size, 6);
assert(types.size >= 6);
assert(waveProfile(1,0,1).legacy && waveProfile(20,2,1,0).legacy);
assert(makeWave(10,waveCount(10)-1,1).includes('boss'));
{
  const s = new Siege({ hall: 8, seed: 303 });
  s.coins = 10000; s.build(0,'arc');
  const b = s.pads[0].b, x=b.x+1,y=b.y+1;
  for (const [i,t] of ['waddler','drake','waddler','waddler'].entries()) {
    s.spawn(t); const u=s.ducks.at(-1); u.x=x+i*.5;u.y=y;u.d=i;
  }
  s.tower(b);
  assert.equal(s.ducks.filter(u=>u.hp<u.max).length,3);
  assert(s.fx.some(f=>f.c==='#8cddff'));
}
{
  const s = new Siege({ hall: 8, seed: 404 });
  s.coins = 10000; s.build(0,'gravity');
  const b = s.pads[0].b, x=b.x+1,y=b.y+1;
  for(const t of ['waddler','honker','drake']) { s.spawn(t); const u=s.ducks.at(-1); u.x=x;u.y=y;u.d=5; }
  s.tower(b);
  assert(s.ducks[0].d<5 && s.ducks[1].d<5);
  assert(s.ducks[0].slow>0 && s.ducks[1].slow>0);
  assert.equal(s.ducks[2].d,5); assert.equal(s.ducks[2].hp,s.ducks[2].max);
}
console.log('TD overhaul: 9 layouts, 6 biomes, seeded formations, field-only towers and their mechanics passed');
