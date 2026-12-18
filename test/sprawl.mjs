// The Sprawl's troop marches, possum buildings and the black hole, with no screen. Run: node test/sprawl.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, tick, getWorld, armyPower, HOME, inVoid, bonus, persist } = await import('../js/save.js');
const { npc, RIVALS, possumAt } = await import('../js/npc.js');
const { foePower, atkPower, marchable, marchOn, claimHex, claimable, cleared, enterVoid, leaveVoid, holeHex, voidSize } = await import('../js/conquer.js');
const { key, NB, hexDist } = await import('../js/world.js');
const { foeOf, VOID_R, WORLD_R } = await import('../js/data.js');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } };
S.tut = 99;
const W = getWorld(), now0 = Date.now();
// 1. a march takes a hex next to home, and the crew move in
const first = NB.map(([q, r]) => W.get(key(q, r))).filter(t => t && t.land !== 'lake' && t.type !== 'lair').sort((a, b) => foePower(a) - foePower(b))[0];
const k1 = key(first.q, first.r);
console.log(`start crew strength ${armyPower(S.crew)} · easiest hex next door strength ${foePower(first)} · level 1/5/10/15: ${[1, 5, 10, 15].map(foeOf).join('/')}`);
ok(marchable(k1), 'next to home is marchable');
ok(!marchable(key(4, 0)), 'far away is not');
S.crew = { hooper: 30, sniper: 10 };
ok(marchOn(HOME, k1, { hooper: 30, sniper: 10 }), 'march starts');
ok(!S.crew.hooper && S.marches.length === 1 && S.marches[0].atk, 'crew left the Yard');
let notes = tick(S.marches[0].eta + 10);
ok(S.world.owned[k1], 'hex taken: ' + notes.join(' | '));
ok(S.garrison[k1] && armyPower(S.garrison[k1]) > 0, 'survivors moved in');
console.log('after the march:', notes.join(' | '), JSON.stringify(S.garrison[k1]));
// 2. send them on from there to the next hex
const next = NB.map(([q, r]) => W.get(key(first.q + q, first.r + r))).filter(t => t && !S.world.owned[key(t.q, t.r)] && t.land !== 'lake' && t.type !== 'lair').sort((a, b) => foePower(a) - foePower(b))[0];
const k2 = key(next.q, next.r), g = { ...S.garrison[k1] };
const a = atkPower(g, k1, k2); console.log(`onward: ${a.base} x${a.mul} = ${a.power} vs ${foePower(next)}`);
ok(marchOn(k1, k2, g), 'onward march');
notes = tick(S.marches.find(m => m.atk).eta + 10);
console.log('onward:', notes.join(' | '));
ok(S.world.owned[k2] || S.marches.some(m => !m.atk), 'won it, or the rest walk back');
// 3. a march that is too weak gets pushed back and loses crew
const hard = [...W.values()].find(t => marchable(key(t.q, t.r)) && foePower(t) > 30) || [...W.values()].find(t => marchable(key(t.q, t.r)));
S.crew = { hooper: 3 };
const kh = key(hard.q, hard.r);
marchOn(HOME, kh, { hooper: 3 });
notes = tick(S.marches.find(m => m.atk).eta + 10);
ok(!S.world.owned[kh] && notes.some(n => /pushed back/.test(n)), 'weak march loses: ' + notes.join(' | '));
// 4. surround multiplier is in the attack numbers
const sr = atkPower({ hooper: 10 }, HOME, k2); ok(sr.power >= sr.base, 'multiplier never lowers');
// 5. possum buildings: possum land shows some, and taking the hex keeps it
const n = npc(); let pk = null;
for (const t of W.values()) { const k = key(t.q, t.r); if (!S.world.owned[k] && t.type !== 'lair' && t.type !== 'home' && t.land !== 'lake') { n.rival[k] = 2; if (possumAt(k)) { pk = k; break; } } }
ok(pk, 'a possum building exists'); const pb = possumAt(pk);
const plain = { ...W.get(pk) }; ok(foePower(plain) > 0, 'possum strength');
claimHex(pk); ok(S.pb[pk] === pb && possumAt(pk) === pb, 'you keep the ' + pb);
if (pb === 'heap') ok(bonus().income.planks > 0, 'heap pays');
// 6. the black hole: only when every claimable hex is yours, and only once
ok(!S.hole, 'no hole yet');
for (const t of W.values()) if (t.land !== 'lake') S.world.owned[key(t.q, t.r)] = now0;
ok(cleared() === claimable(), 'all claimed');
notes = tick(Date.now()); ok(S.hole && notes.some(x => /black hole/.test(x)), 'hole opens');
const when = S.hole; tick(Date.now() + 1000); ok(S.hole === when, 'opens once');
ok(W.get(holeHex()).type === 'lair', 'hole at the Emperor lair');
// 7. jump in: a map about 3x the size, champion rivals on it, first map parked and still paying
const homeLand = Object.keys(S.world.owned).length, crew0 = { ...S.crew };
ok(enterVoid('twobeard') && inVoid(), 'in the Void');
const V = getWorld(); console.log(`Void: radius ${VOID_R} (${V.size} hexes, first map ${W.size}) = ${voidSize()}x`);
ok(V.size > W.size * 2.8 && V.size < W.size * 3.3, '3x size');
ok(Object.keys(S.world.owned).length === 1 && S.world.owned[HOME], 'start with just the black hole');
ok(bonus().land >= homeLand - 1, 'first map still counts');
const vn = npc(), sides = new Set(Object.values(vn.rival));
console.log('Void sides:', [...sides].map(i => RIVALS[i].short).join(', '));
ok(sides.has(0) && sides.has(2) && !sides.has(1), 'raccoons and possums, no gnomes');
ok(!sides.has(3 + 1) && [3, 5, 6, 7, 8].every(i => sides.has(i)), 'other champions, not yours');
ok(S.voidChamp === 'twobeard', 'champion saved');
// champions grow over time
const before = Object.values(vn.rival).filter(i => i >= 3).length;
let t = Date.now();
for (let i = 0; i < 400; i++) { t += 30e3; tick(t); }
const after = Object.values(vn.rival).filter(i => i >= 3).length;
console.log(`champion land ${before} -> ${after} after ~3h of game time`);
ok(after > before, 'champions take land');
// your march in the Void is faster with Twobeard
S.crew = crew0.hooper ? crew0 : { hooper: 20 };
const vk = NB.map(([q, r]) => key(q, r)).find(k => marchable(k));
marchOn(HOME, vk, { hooper: 5 }); const m = S.marches.find(x => x.atk); ok(m && (m.eta - m.t0) < 8000 * .75, 'Twobeard speeds marches');
// 8. back to the Sprawl, and the save survives a reload
ok(leaveVoid() && !inVoid() && Object.keys(S.world.owned).length === homeLand, 'first map back as it was');
ok(S.maps.void && S.maps.void.world.R === VOID_R, 'Void parked');
ok(!enterVoid('dacius') || S.voidChamp === 'twobeard', 'champion is picked once');
leaveVoid(); persist();
const saved = JSON.parse(store['dr2-save-v1']); ok(saved.hole && saved.maps.void && saved.voidChamp === 'twobeard', 'saved');
// 9. an old save without the new fields still loads
delete saved.pb; delete saved.hole; delete saved.maps; delete saved.mapOn; delete saved.voidChamp; delete saved.parked; store['dr2-save-v1'] = JSON.stringify(saved);
const s2 = await import('../js/save.js?old'); ok(s2.S.pb && s2.S.hole === 0 && s2.S.mapOn === 'home', 'old save filled in');
console.log(process.exitCode ? 'problems' : 'all good');
