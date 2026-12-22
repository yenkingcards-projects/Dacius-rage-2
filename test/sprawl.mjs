// The Sprawl's troop marches, possum buildings and the black hole, with no screen. Run: node test/sprawl.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, tick, getWorld, armyPower, armyRoom, HOME, inVoid, bonus, persist, garrisonCap, overBy, eatRate, capOf, collectReady, collectAll, unread } = await import('../js/save.js');
const { npc, RIVALS, possumAt } = await import('../js/npc.js');
const { foePower, atkPower, marchable, marchOn, autoOK, autoWins, winAt, claimHex, claimable, cleared, enterVoid, leaveVoid, holeHex, voidSize } = await import('../js/conquer.js');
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
// troops only take a level on their own after 4 wins by hand at that level or tougher
ok(!autoOK(first) && !marchOn(HOME, k1, { hooper: 30 }) && !S.marches.length, 'locked until won by hand');
for (let i = 0; i < 3; i++) winAt(first.L); ok(!autoOK(first), '3 wins is not enough');
winAt(15); ok(autoOK(first) && autoWins(first.L) === 4, 'a tougher win counts too');
for (let i = 0; i < 3; i++) winAt(15);
ok(marchOn(HOME, k1, { hooper: 30, sniper: 10 }), 'march starts');
ok(!S.crew.hooper && S.marches.length === 1 && S.marches[0].atk, 'crew left the Yard');
let notes = tick(S.marches[0].eta + 10);
ok(S.world.owned[k1], 'hex taken: ' + notes.join(' | '));
const r1 = S.reports[0]; ok(r1 && r1.kind === 'win' && r1.k === k1 && r1.sent.hooper === 30 && r1.mine > r1.enemy && r1.loot, 'win report: ' + JSON.stringify(r1));
console.log('report:', JSON.stringify(r1));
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
ok(!S.world.owned[kh] && S.reports[0].kind === 'loss' && S.reports[0].k === kh, 'weak march loses: ' + JSON.stringify(S.reports[0]));
// 4. surround multiplier is in the attack numbers
const sr = atkPower({ hooper: 10 }, HOME, k2); ok(sr.power >= sr.base, 'multiplier never lowers');
// 5. possum buildings: possum land shows some, and taking the hex keeps it
const n = npc(); let pk = null;
for (const t of W.values()) { const k = key(t.q, t.r); if (!S.world.owned[k] && t.type !== 'lair' && t.type !== 'home' && t.land !== 'lake') { n.rival[k] = 2; if (possumAt(k)) { pk = k; break; } } }
ok(pk, 'a possum building exists'); const pb = possumAt(pk);
const plain = { ...W.get(pk) }; ok(foePower(plain) > 0, 'possum strength');
claimHex(pk); ok(S.pb[pk] === pb && possumAt(pk) === pb, 'you keep the ' + pb);
if (pb === 'heap') ok(bonus().income.planks > 0, 'heap pays');
// 5b. overflow: send more than a hex holds and the extra spreads to your nearby land, a little each minute
const [fq, fr] = k1.split(',').map(Number);
for (const [q, r] of NB) { const k = key(fq + q, fr + r), t = W.get(k); if (t && t.land !== 'lake' && t.type !== 'lair' && t.type !== 'home') claimHex(k); }
const capA = garrisonCap(k1); S.garrison[k1] = { hooper: capA + 40 };
let tt = Date.now(); S.spillAt = 0;
const over0 = overBy(k1); tick(tt);
for (let i = 0; i < 10; i++) { tt += 60e3; tick(tt); }
const over10 = overBy(k1);
for (let i = 0; i < 60; i++) { tt += 60e3; tick(tt); }
const over70 = overBy(k1), spreadTo = Object.keys(S.garrison).filter(k => k !== k1 && S.garrison[k].hooper).length;
console.log(`overflow: ${over0} over · after 10 min ${over10} · after 70 min ${over70}, spread to ${spreadTo} hexes`);
ok(over10 > 0 && over10 < over0, 'spreads slowly'); ok(over70 === 0, 'gone within about an hour');
// 5c. a march from two hexes next door leaves together and fights as one
const tgt = [...W.values()].find(t => { const k = key(t.q, t.r); if (!marchable(k)) return false; return NB.filter(([q, r]) => S.world.owned[key(t.q + q, t.r + r)] && key(t.q + q, t.r + r) !== HOME).length >= 2; });
const srcs = NB.map(([q, r]) => key(tgt.q + q, tgt.r + r)).filter(k => S.world.owned[k] && k !== HOME).slice(0, 2);
for (const k of srcs) S.garrison[k] = { hooper: 20 };
const nm = S.marches.length;
ok(marchOn({ [srcs[0]]: { hooper: 20 }, [srcs[1]]: { hooper: 20 } }, key(tgt.q, tgt.r)), 'group march');
const grp = S.marches.slice(nm); ok(grp.length === 2 && grp[0].grp && grp[0].grp === grp[1].grp && grp[0].eta === grp[1].eta, 'they leave together and arrive together');
const nr = S.repN; notes = tick(grp[0].eta + 10); ok(S.repN === nr + 1 && S.reports[0].from === 2 && S.reports[0].sent.hooper === 40, 'one fight, one report: ' + JSON.stringify(S.reports[0]));
// 5d. the army eats Snacks every hour
const s0 = Math.min(5000, capOf()); S.res.snacks = s0; S.eatAt = tt; const eat = eatRate(), land = (bonus().income.snacks || 0) * 3600;
tick(tt + 3600e3); const want = Math.min(capOf(), s0 + land) - eat;
// a full BBQ Pit's extra snacks feed the army first (S.fedBy), so a full store can stay full
const fedBy = S.fedBy || 0, want2 = Math.min(capOf(), want + fedBy);
console.log(`army eats ${Math.round(eat)} Snacks an hour; full grills fed ${Math.round(fedBy)}; snacks ${Math.round(S.res.snacks)} (expected about ${Math.round(want2)})`);
ok(eat > 0 && fedBy <= eat + 1 && Math.abs(S.res.snacks - want2) < eat * .2 + 5, 'upkeep paid');
// a big army out on the land eats more than the grills make, so the store drains
{ const k0 = srcs[0], had = S.garrison[k0]; S.garrison[k0] = { hooper: 4000 }; const t1 = tt + 3600e3; S.res.snacks = 1000; S.eatAt = t1; const e2 = eatRate(); tick(t1 + 3600e3);
  console.log(`big army eats ${Math.round(e2)} an hour; grills fed ${Math.round(S.fedBy || 0)}; snacks 1000 -> ${Math.round(S.res.snacks)}`);
  ok(e2 > (S.fedBy || 0) && S.res.snacks < 1000, 'a big army drains snacks'); S.garrison[k0] = had; }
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
// 10. Collect all: ready after an hour, or after 5 hexes taken
{
  const { S } = s2, p = S.yard.filter(e => ['lumber', 'scrap', 'bbq'].includes(e.t)); S.tut = 99;
  for (const e of p) { delete e.fresh; e.buf = 50; }
  S.res.planks = S.res.bolts = S.res.snacks = 0; S.collectAt = Date.now(); S.takes = 0;
  const sv = await import('../js/save.js?old');
  ok(!sv.collectReady(), 'not ready right after collecting');
  S.takes = 5; ok(sv.collectReady(), 'ready after 5 hexes');
  S.takes = 0; S.collectAt = Date.now() - 3601e3; ok(sv.collectReady(), 'ready after an hour');
  const got = sv.collectAll(); ok(got.planks > 0 && p.every(e => e.buf < 1) && !sv.collectReady() && S.takes === 0, 'collects everything: ' + JSON.stringify(got));
  console.log('collect all:', JSON.stringify(got));
  S.reports = []; sv.report({ kind: 'win', where: 'duck camp' }); sv.report({ kind: 'lost', where: 'hex', foe: 'Ducks' });
  ok(sv.unread() === 2 && S.reports[0].kind === 'lost' && S.reports.length === 2, 'reports kept newest first');
  for (let i = 0; i < 40; i++) sv.report({ kind: 'held', where: 'hex', foe: 'Ducks' }); ok(S.reports.length === 30, 'only 30 kept');
}
console.log(process.exitCode ? 'problems' : 'all good');
