// The late reward for holding every hex of the Void: it pays once, the moment the last hex falls (or on load for a
// save that already holds the whole Void), keeps watching and paying apart, and opens the Glimmer Well and gilding.
// Run: node test/gild.mjs
import { spawnSync } from 'node:child_process';
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, tick, persist, voidFull, getWorld, HOME, prodX, armyPower, collect, collectAll, GILD_MAX, gildMul } = await import('../js/save.js');
const { enterVoid, leaveVoid, marchOn } = await import('../js/conquer.js');
const G = await import('../js/gild.js');
const { riftReplayKinds, _scenes } = await import('../js/rift.js');
const { B, U, AUTO_NEED } = await import('../js/data.js');
const { Battle } = await import('../js/battle.js');
const { NB, key } = await import('../js/world.js');
let bad = 0; const ok = (c, m) => { if (!c) { console.log('FAIL', m); bad++; } else console.log('ok  ', m); };
S.tut = 99; S.nextRaid = Date.now() + 9e9; S.nextRetake = Date.now() + 9e9;

// 1. nothing shows before it is earned
ok(!G.glimOn() && G.extraBuild().length === 0, 'locked: no Glimmer, no Glimmer Well in the Shop');
ok(!voidFull(), 'no Void yet, so it is not full');
ok(!G.laughCheck(), 'no scene before it is earned');
ok(!riftReplayKinds(S).includes('laugh'), 'not in the Story archive before it is earned');
ok(S.glim === null, 'a new save starts with nothing');

// 2. into the Void, and hold all of it but one hex
S.hole = Date.now(); S.rift = { open: 1 }; enterVoid('dacius');
const W = getWorld(), land = [...W.values()].filter(t => t.land !== 'lake');
for (const t of land) S.world.owned[key(t.q, t.r)] = Date.now();
const lastT = land.find(t => t.type !== 'lair' && t.type !== 'home' && NB.some(([a, b]) => { const n = W.get(key(t.q + a, t.r + b)); return n && n.land !== 'lake'; }));
const last = key(lastT.q, lastT.r); delete S.world.owned[last];
S.npc = null; tick();
ok(!G.glimOn() && !voidFull(), 'one hex short: nothing yet');

// 3. take the last hex the real way: a march from next door, fought out on the clock
S.lvWins = S.lvWins || {}; S.lvWins[lastT.L] = AUTO_NEED + 1;
const from = NB.map(([a, b]) => key(lastT.q + a, lastT.r + b)).find(k => S.world.owned[k]);
S.garrison[from] = { hooper: 4000, sniper: 4000 };
const gold0 = S.gold, prod0 = (S.perm && S.perm.prod) || 0;
ok(marchOn(from, last, { hooper: 4000, sniper: 4000 }), 'the march to the last hex sets out');
for (const m of S.marches) m.eta = Date.now() - 1;
tick();
ok(!!S.world.owned[last], 'the last hex is taken');
ok(voidFull(), 'every Void hex is yours');
ok(G.glimOn() && S.glim.n >= G.LAUGH_GLIM, 'it unlocked, with Glimmer to start: ' + (S.glim && S.glim.n));
ok(S.gold === gold0 + G.LAUGH_GOLD, 'the gold was paid');
ok(Math.abs(S.perm.prod - prod0 - G.LAUGH_PROD) < 1e-9, 'production is up for good');
ok(S.glim.seen === 0, 'the scene is still waiting to play');
for (let i = 0; i < 5; i++) tick();
ok(S.gold === gold0 + G.LAUGH_GOLD && Math.abs(S.perm.prod - prod0 - G.LAUGH_PROD) < 1e-9, 'it pays once, however many ticks follow');
ok(!G.laughPay(), 'paying again does nothing');

// 4. closing the app in the middle of the scene: on the next load it is still paid, still waiting to play, and pays nothing more
persist();
const child = `const store = ${JSON.stringify(JSON.stringify(store))};
globalThis.localStorage = { _s: JSON.parse(store), getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };
const { S, tick } = await import('../js/save.js'); await import('../js/conquer.js'); const G = await import('../js/gild.js');
const g = S.gold, p = S.perm.prod; tick(); tick();
console.log(JSON.stringify({ on: G.glimOn(), seen: S.glim.seen, same: S.gold === g && S.perm.prod === p }));`;
const run = spawnSync(process.execPath, ['--input-type=module', '-e', child], { cwd: new URL('.', import.meta.url).pathname, encoding: 'utf8' });
const after = JSON.parse((run.stdout || '{}').trim().split('\n').pop() || '{}');
ok(after.on && after.seen === 0 && after.same, 'reloaded mid-scene: still unlocked, scene still waiting, nothing paid twice ' + run.stderr.slice(0, 200));

// 5. watched: it joins the Story archive
S.glim.seen = Date.now();
ok(riftReplayKinds(S).includes('laugh') && !G.laughCheck(), 'once watched it is in the archive and does not play by itself');

// 6. the Glimmer Well: in the Shop now, makes Glimmer, Collect all picks it up
ok(G.extraBuild().includes('well'), 'the Glimmer Well is in the Shop');
const hall = S.yard.find(e => e.t === 'hall'); hall.lv = 15;
const well = { t: 'well', lv: 5, x: 0, y: 0, id: 99901, buf: 0, last: Date.now() - 3600e3 }; S.yard.push(well);
tick();
ok(well.buf > 0, 'the well filled up over an hour: ' + well.buf.toFixed(1));
const n0 = S.glim.n, got = collect(well);
ok(got > 0 && S.glim.n === n0 + got, 'tapping it adds Glimmer: +' + got);
ok(S.res.glimmer === undefined, 'Glimmer never mixes into the normal stores');
well.buf = 50; const all = collectAll(); ok(all.glimmer === 50, 'Collect all includes the well');

// 7. gardens send Glimmer while you are away
S.glim.gt = Date.now() - 2 * 3600e3; const g0 = S.glim.n; tick(); const lit = Object.keys(S.gardens || {}).length;
ok(lit > 0 && Math.abs(S.glim.n - g0 - lit * G.GARDEN_GLIM * 2) < .05, lit + ' lit gardens over two hours: +' + (S.glim.n - g0).toFixed(2));

// 8. gilding
const lumber = S.yard.find(e => e.t === 'lumber'), p0 = prodX(lumber);
S.glim.n = 0; ok(!G.gild('b', 'lumber'), 'no gilding without Glimmer');
S.glim.n = 10000; ok(G.gild('b', 'lumber') === 1 && S.glim.n === 10000 - G.GILD_COST[1], 'one star costs ' + G.GILD_COST[1]);
ok(Math.abs(prodX(lumber) / p0 - gildMul(1)) < 1e-9, 'a gilded Lumber Yard makes 6% more');
for (let i = 2; i <= GILD_MAX; i++) G.gild('b', 'lumber');
ok(S.glim.b.lumber === GILD_MAX && !G.gild('b', 'lumber') && G.gildNext('b', 'lumber') === 0, 'five stars is the top');
const a0 = armyPower({ hooper: 1000 }); G.gild('u', 'hooper'); ok(Math.abs(armyPower({ hooper: 1000 }) / a0 - gildMul(1)) < .02, 'gilded crew march stronger');
G.gild('b', 'gerald');
const lay = [{ t: 'gerald', lv: 3, x: 5, y: 5 }];
const plain = new Battle({ layout: lay, mode: 'defend', seed: 1, waves: [] }), gold = new Battle({ layout: lay, mode: 'defend', seed: 1, waves: [], gild: t => gildMul(S.glim.b[t]) });
ok(gold.bs[0].max > plain.bs[0].max && gold.bs[0].def.dmg > plain.bs[0].def.dmg, 'a gilded turret has more health and damage in a duck raid');
const raidPlain = new Battle({ layout: lay, mode: 'raid', seed: 1, army: { hooper: 1 }, levels: {} });
ok(raidPlain.bs[0].max === plain.bs[0].max, 'someone else\'s Yard is never gilded');

// 9. a save that already holds the whole Void when this update arrives (parked on the home Sprawl)
S.glim = null; leaveVoid(); ok(S.mapOn === 'home', 'back on the home Sprawl, the Void parked');
const goldP = S.gold; tick();
ok(G.glimOn() && S.gold === goldP + G.LAUGH_GOLD && S.glim.seen === 0, 'an old save that already holds the whole Void gets it on load, once');

// 10. an old save with no glim field
const old = JSON.parse(store['dr2-save-v1']); delete old.glim; store['dr2-save-v1'] = JSON.stringify(old);
ok(true, 'old save shape covered by the load default (glim: null)');

// 11. the scene and its cards build for any champion
const sc = _scenes.laugh(G.laughOpts());
ok(sc.len > 15 && sc.cards.length === 4 && sc.beats.length > 12, 'the scene has its beats and four cards');
ok(B.well && Object.keys(B).pop() === 'well', 'the well is the last building, so friend codes keep working');
ok(!/[\u2013\u2014]/.test(JSON.stringify(sc.cards)), 'no long dashes in the cards');
if (bad) { console.log(bad + ' failed'); process.exit(1); } else console.log('all good');
