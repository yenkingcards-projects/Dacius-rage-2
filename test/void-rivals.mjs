// Capital progression, AI personalities and migration. Run: node test/void-rivals.mjs
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, getWorld, fx, persist, tick } = await import('../js/save.js');
const { npc, KINGDOMS, capitalOf, kingdomAura, kingdomScore, RIVALS } = await import('../js/npc.js');
const { enterVoid, leaveVoid, claimHex, liveTile } = await import('../js/conquer.js');
const { key, NB, unkey } = await import('../js/world.js');
S.tut = 99;
const home = npc(), original = JSON.stringify(home.rival);
assert.equal(capitalOf('0,0'), null);
assert.equal(home.capitals, undefined);
S.hole = Date.now();
assert(enterVoid('twobeard'));
const n = npc(), W = getWorld(), caps = Object.entries(n.capitals);
assert.equal(caps.length, 5);
assert.equal(new Set(caps.map(([, id]) => id)).size, 5);
assert(caps.every(([k, id]) => id !== 'twobeard' && n.rival[k] === RIVALS.findIndex(r => r.champ === id)));
for (const [k, id] of caps) {
  const base = W.get(k); assert(base && base.land !== 'lake' && base.type !== 'lair');
  const live = liveTile(base); assert.equal(live.type, 'stronghold');
  assert.equal(live.capital, id); assert.equal(live.L, Math.min(15, base.L + 3));
  assert.equal(capitalOf(k).name, KINGDOMS[id].name);
  const rv = n.rival[k], [q, r] = unkey(k);
  const adjacent = NB.map(([a,b]) => key(q+a,r+b)).find(t => n.rival[t] === rv);
  if (adjacent) assert(kingdomAura(adjacent, rv));
}
assert(KINGDOMS.twobeard.speed < KINGDOMS.barnold.speed);
assert(kingdomScore('dacius', {type:'camp'}, true, 10) > kingdomScore('dacius', {type:'camp'}, true, 200));
assert(kingdomScore('wheresscuba',{type:'outpost'},false) > kingdomScore('wheresscuba',{type:'camp'},false));
assert(kingdomScore('barnold',{type:'stronghold'},false) > kingdomScore('barnold',{type:'camp'},false));
assert(kingdomScore('bbear',{type:'camp'},false,0,0,1) > kingdomScore('bbear',{type:'camp'},false,0,0,7));
assert(kingdomScore('thrillhouse',{type:'camp'},true,0,4) > kingdomScore('thrillhouse',{type:'camp'},true,0,1));
// Capture pays once with permanent effect and ends the aura, even if land is retaken.
const [first, id] = caps[0], K = KINGDOMS[id], before = fx()[K.fx], gold = S.gold, side = n.rival[first];
assert.match(claimHex(first), /liberated/);
assert.equal(n.rival[first], undefined); assert(!kingdomAura(first, side)); assert(capitalOf(first).won);
assert(Math.abs(fx()[K.fx] - before - K.amount) < 1e-9); assert.equal(S.gold, gold + 15);
delete S.world.owned[first]; n.rival[first] = side;
assert.equal(claimHex(first), ''); assert.equal(S.gold, gold + 15);
assert(Math.abs(fx()[K.fx] - before - K.amount) < 1e-9);
// Old Void saves have no capital metadata. A previously owned capital must count, with no
// changes to rival ownership, armies, timers or pending marches. Repeated reads do not pay.
const [second, id2] = caps[1], K2 = KINGDOMS[id2], before2 = fx()[K2.fx];
S.world.owned[second] = Date.now(); delete n.rival[second]; delete n.capitals;
const rivalSnapshot = JSON.stringify(n.rival), partiesSnapshot = JSON.stringify(n.parties);
assert.equal(npc().capitals[second], id2); assert(capitalOf(second).won);
assert.equal(JSON.stringify(n.rival), rivalSnapshot); assert.equal(JSON.stringify(n.parties), partiesSnapshot);
assert(Math.abs(fx()[K2.fx] - before2 - K2.amount) < 1e-9);
const migratedGold = S.gold; npc(); assert.equal(S.gold, migratedGold);
const capitalSnapshot = JSON.stringify(n.capitals), crownsSnapshot = JSON.stringify(n.crowns);
assert(leaveVoid()); assert.equal(JSON.stringify(npc().rival), original);
assert.equal(capitalOf(first), null);
assert(enterVoid('dacius')); assert.equal(JSON.stringify(npc().capitals), capitalSnapshot);
assert.equal(JSON.stringify(npc().crowns), crownsSnapshot);
persist(); assert.equal(JSON.stringify(JSON.parse(store['dr2-save-v1']).npc.crowns), crownsSnapshot);
// The Void continues to generate rival moves without touching the parked home map.
const oldCount = Object.keys(npc().rival).length;
let now = Date.now();
for (let i = 0; i < 400; i++) { now += 30e3; tick(now); }
assert(Object.keys(npc().rival).length > oldCount);
console.log('5 deterministic capitals, distinct faction preferences, one-time bonuses and old-save migration pass.');
