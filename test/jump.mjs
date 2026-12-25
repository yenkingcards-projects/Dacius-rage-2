// The "to level 10" jump: it costs the sum of every level, stops at the first locked level, and goes only as far
// as you can pay. Run: node test/jump.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, tick, jumpPlan, upJump, startUpgrade, researchJump, startResearch, postJump, skipPost, barrJump, buildBarracks, postLv, barrLv, unitLv, hallLv, JUMP_TO } = await import('../js/save.js');
const { B, cost, researchCost, skipCost, BARR, SKIP_NEED } = await import('../js/data.js');
let bad = 0; const ok = (c, m) => { if (!c) { console.log('FAIL', m); bad++; } else console.log('ok  ', m); };
const rich = () => { for (const k in S.res) S.res[k] = 1e12; };
const sum = (f, a, b) => { const o = {}; for (let n = a; n <= b; n++) for (const [k, v] of Object.entries(f(n))) o[k] = (o[k] || 0) + v; return o; };
const same = (a, b) => Object.keys({ ...a, ...b }).every(k => (a[k] || 0) === (b[k] || 0));
S.tut = 99;
// 1. a plan: the sum of each level, no plan for a single level
const step = n => ({ c: { gold: n }, t: n });
ok(jumpPlan(9, 15, step) === null, 'no jump at level 9');
ok(jumpPlan(3, 4, step) === null, 'no jump when only one level is left');
for (const k in S.res) S.res[k] = 0; S.res.gold = 1e9;
let p = jumpPlan(1, 15, step); ok(p && p.to === 10 && p.c.gold === 54 && p.allT === 54, 'level 1 to 10 sums every level: ' + JSON.stringify(p && p.c));
p = jumpPlan(1, 3, step); ok(p && p.to === 3 && p.top === 3, 'a max below 10 jumps to the max');
p = jumpPlan(1, 15, n => n > 6 ? 'locked' : step(n)); ok(p && p.top === 6 && p.lock === 'locked', 'it stops at the first locked level');
// 2. the Hall and a building
const hall = S.yard.find(e => e.t === 'hall'); rich();
const h0 = hall.lv, hp = upJump(hall);
ok(hp && hp.to === 10 && same(hp.c, sum(n => cost('hall', n), h0 + 1, 10)), `Hall ${h0} to 10 costs every level summed`);
const before = { ...S.res }; ok(startUpgrade(hall, 10), 'Hall jump starts'); ok(hall.up && hall.up.to === 10, 'one build, to level 10');
ok(Object.keys(hp.c).every(k => before[k] - S.res[k] === hp.c[k]), 'it charged exactly the total');
hall.up.end = 0; tick(); ok(hall.lv === 10, 'the Hall is level 10 when it finishes');
const shed = S.yard.find(e => e.t !== 'hall' && B[e.t].max >= 10 && !B[e.t].kind?.startsWith('deco')) || S.yard.find(e => e.t !== 'hall');
shed.lv = 1; delete shed.up; delete shed.fresh; rich();
const sp = upJump(shed); ok(sp && sp.to === 10, `${B[shed.t].name} 1 to 10 once the Hall is 10`);
// 3. not enough for all of it: as far as you can pay
for (const k in S.res) S.res[k] = 0; const part = sum(n => cost(shed.t, n), 2, 5); Object.assign(S.res, part);
const pp = upJump(shed); ok(pp && pp.to === 5 && pp.top === 10, 'short on resources: it goes to 5 and shows 10');
ok(!startUpgrade(shed, 10), 'asking for 10 without the money fails'); ok(startUpgrade(shed, 5), 'asking for 5 works');
// 4. a builder is still needed
shed.up.end = 0; tick(); rich(); S.yard.forEach(e => { if (e !== shed && e.t !== 'hall') e.up = { to: e.lv + 1, end: Date.now() + 1e9, total: 1 }; }); hall.up = { to: 11, end: Date.now() + 1e9, total: 1 };
ok(!startUpgrade(shed, 10), 'no free builder, no jump'); S.yard.forEach(e => delete e.up);
// 5. crew research
const g = S.yard.find(e => e.t === 'garage'); if (g) g.lv = 10; else S.yard.push({ id: 9999, t: 'garage', lv: 10, x: 1, y: 1 });
rich(); const u = 'sniper', rp = researchJump(u);
ok(rp && rp.to === 10 && same(rp.c, sum(n => researchCost(u, n), unitLv(u) + 1, 10)), 'crew jump sums every level: to ' + (rp && rp.to));
ok(startResearch(u, rp.to) && S.research.to === 10, 'research jump starts'); S.research.end = 0; tick(); ok(unitLv(u) === 10, 'crew reach level 10');
// 6. outposts: only proven levels, every one paid
const k = '3,0'; S.world.owned[k] = 1; S.posts[k] = 1; S.tdWins = {}; for (let L = 2; L <= 7; L++) S.tdWins[L] = SKIP_NEED;
rich(); const op = postJump(k); ok(op && op.to === 7 && op.top === 7, 'outpost jump stops at the last proven level: ' + (op && op.to));
ok(same(op.c, sum(skipCost, 2, 7)), 'outpost jump pays each level');
ok(skipPost(k, 7) && postLv(k) === 7, 'outpost goes to 7 at once');
S.tdWins[2] = 0; S.posts[k] = 1; ok(postJump(k) === null, 'no jump past a level you have not proven');
// 7. barracks: to 3, as far as the outpost allows
S.posts[k] = 6; delete S.barr[k]; rich(); const bp = barrJump(k); ok(bp && bp.to === 3, 'barracks jump to 3');
ok(buildBarracks(k, 3) && S.barr[k].up.to === 3, 'barracks build to 3'); S.barr[k].up.end = 0; tick(); ok(barrLv(k) === 3, 'barracks reach 3');
S.posts[k] = 4; delete S.barr[k]; const bq = barrJump(k); ok(bq === null || bq.top === 2, 'outpost level 4 allows barracks 2 only');
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
