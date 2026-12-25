// Void campaign route safety and specialty networks, including migration and parked maps.
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const { S, tick, getWorld, HOME, armyRoom, armyAt, persist, postEffect, postResearch, garrisonCap, holdPower, bonus, specializePost, loseLand } = await import('../js/save.js');
const { enterVoid, leaveVoid, campaignRouteError, startCampaign, cancelCampaign, liveTile, claimHex } = await import('../js/conquer.js');
const { npc } = await import('../js/npc.js');
const { key, NB, unkey, seenKeys } = await import('../js/world.js');
const { ROLES, ROLE_NEED } = await import('../js/voidposts.js');
S.tut = 99; S.hole = 123; S.world.seed = 10000;
const NOW = Date.now();
const nFreeze = () => { const n = npc(); n.nextRival = n.nextDuck = n.nextCart = Number.MAX_SAFE_INTEGER; n.parties = []; n.carts = []; n.rival = {}; n.flat = {}; };
assert.equal(startCampaign(HOME, ['1,0'], { hooper: 50 }).ok, false);
assert(enterVoid('dacius')); nFreeze();
const W = getWorld();
const neighbors = k => NB.map(([dq, dr]) => { const [q, r] = unkey(k); return key(q + dq, r + dr); }).filter(k => W.has(k) && W.get(k).land !== 'lake' && W.get(k).type !== 'home' && W.get(k).type !== 'lair');
function route(n = 3, start = HOME, visited = []) {
  if (!n) return visited;
  for (const k of neighbors(start).filter(k => !S.world.owned[k] && !visited.includes(k))) {
    const r = route(n - 1, k, [...visited, k]); if (r) return r;
  }
  return null;
}
const initial = route();
assert.equal(campaignRouteError(initial), '');
assert(campaignRouteError([initial[0], initial[0]]));
assert(campaignRouteError([initial[0], '18,0']));
S.crew = { hooper: 500 }; S.lvWins = { 15: 4 };
const total = () => armyRoom(S.crew) + Object.values(S.garrison).reduce((n, a) => n + armyRoom(a), 0) + S.marches.reduce((n, m) => n + armyRoom(m.units), 0);
let last = total();
assert(startCampaign(HOME, initial, { hooper: 300 }).ok);
assert(!startCampaign(HOME, initial, { hooper: 50 }).ok, 'Only one campaign runs');
assert.equal(S.crew.hooper, 200);
for (const k of initial) {
  const m = S.marches.find(m => S.campaign.ids.includes(m.id));
  assert(m && m.to === k, 'Campaign follows its route');
  tick(m.eta + 1);
  assert(S.world.owned[k]);
  assert(total() <= last, 'No crew duplication');
  last = total();
}
assert.equal(S.campaign.status, 'complete'); assert.equal(S.campaign.done, 3); assert(!S.campaign.active);
// A campaign that starts but encounters an unmastered hex stops without attacking.
let pair;
for (const k of neighbors(HOME).filter(k => !S.world.owned[k])) {
  const other = neighbors(k).find(o => !S.world.owned[o] && liveTile(W.get(o)).L > liveTile(W.get(k)).L);
  if (other) { pair = [k, other]; break; }
}
assert(pair);
S.lvWins = { [liveTile(W.get(pair[0])).L]: 4 }; S.crew = { hooper: 500 };
assert(startCampaign(HOME, pair, { hooper: 160 }).ok);
tick(S.marches.find(m => S.campaign.ids.includes(m.id)).eta + 1);
assert.equal(S.campaign.status, 'stopped'); assert.match(S.campaign.reason, /mastered/); assert(S.world.owned[pair[0]] && !S.world.owned[pair[1]]);
assert(!S.marches.some(m => m.atk && m.to === pair[1]));
// Cancellation and map swap: the current march arrives normally but never auto-launches another.
S.lvWins = { 15: 4 }; S.crew = { hooper: 500 };
const more = route(2);
assert(startCampaign(HOME, more, { hooper: 150 }).ok); const id = S.campaign.ids[0];
assert(cancelCampaign()); assert(!cancelCampaign());
assert(leaveVoid()); assert.equal(S.campaign, null); assert(S.maps.void.campaign.status === 'cancelled');
assert(enterVoid('dacius')); nFreeze(); const march = S.marches.find(m => m.id === id); assert(march);
tick(march.eta + 1);
assert(S.world.owned[more[0]] && !S.world.owned[more[1]]);
assert(!S.marches.some(m => m.atk && m.to === more[1]));
// Crew too weak to win: launching returns a reason and moves nobody.
const low = route(1); S.crew = { hooper: 1 };
assert.match(startCampaign(HOME, low, S.crew).reason, /strength/);
assert.equal(S.crew.hooper, 1);
// Two adjacent specialties: link effects, resource income and research persist across maps.
const a = initial[0], b = initial[1], c = initial[2];
S.res = { planks: 500000, bolts: 500000, snacks: 500000 }; S.posts[a] = 0;
assert(!specializePost(a, 'military'));
S.posts[a] = S.posts[b] = S.posts[c] = ROLE_NEED;
const cap = garrisonCap(a), power = holdPower(a), income = bonus().income.planks;
assert(specializePost(a, 'military')); assert.equal(garrisonCap(a), cap + 12); assert.equal(holdPower(a), Math.round(power + 8));
assert(specializePost(b, 'resource')); assert.equal(postEffect(a).links, 1); assert(garrisonCap(a) >= cap + 16);
assert(bonus().income.planks > income + (7 / 60) * 2);
assert(!specializePost(b, 'resource'), 'Do not pay to change to same node');
assert(specializePost(c, 'research')); assert(postResearch() > .02);
const beforeResearch = postResearch(), beforeIncome = bonus().income.planks;
assert(leaveVoid()); assert.equal(postResearch(), beforeResearch); assert(Math.abs(bonus().income.planks - beforeIncome) < 1e-9);
assert(enterVoid('dacius')); nFreeze();
assert(specializePost(c, 'scouting')); assert.equal(postEffect(c).sight, 5);
const visible = seenKeys(W, S.world.owned, { [c]: 5 });
assert(visible.size > seenKeys(W, S.world.owned, { [c]: 4 }).size);
const beforeLink = postEffect(a).links;
loseLand(b); assert.equal(S.postRoles[b], undefined); assert(postEffect(a).links < beforeLink);
persist();
const saved = JSON.parse(store['dr2-save-v1']);
assert(saved.postRoles[a] && saved.campaign.status === 'cancelled');
delete saved.postRoles; delete saved.campaign;
store['dr2-save-v1'] = JSON.stringify(saved);
const { S: old } = await import('../js/save.js?campaign-old');
assert.deepEqual(old.postRoles, {}); assert.equal(old.campaign, null);
console.log('Void campaign route, stop, cancellation, troop conservation, role network and old-save migration passed.');
