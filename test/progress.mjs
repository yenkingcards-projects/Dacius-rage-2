// Rage Rank, daily jobs and map rings, with no screen. Run: node test/progress.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, tick, getWorld, capOf, fx, persist } = await import('../js/save.js');
const R = await import('../js/rank.js');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } };
S.tut = 99;
// 1. ranks: a fresh save is rank 1, and a busy one starts higher
ok(R.rankOf() === 1 && R.rankDue() === 0, 'fresh save is rank 1: ' + R.rankPts());
for (let r = 1; r < 60; r++) ok(R.needPts(r + 1) - R.needPts(r) === R.stepPts(r), 'steps add up at ' + r);
Object.assign(S.stats, { raids: 40, wins: 25, stars: 100, ducks: 2000, defends: 15, lairs: 2 });
const p = R.rankPts(), r = R.rankOf(p);
console.log(`a mid-game save: ${p} rank points, Rage Rank ${r}; Rank 10/20/50 need ${[10, 20, 50].map(R.needPts).join('/')}`);
ok(r >= 7 && r <= 16, 'mid-game save lands around rank 10');
const g0 = S.gold, prod0 = fx().prod;
let n = 0; for (let k = 2; k <= r; k++) n += R.rankReward(k).gold;
ok(n > 10 && n < 80, 'gold for those ranks is fair: ' + n);
ok(R.rankReward(10).gift && R.rankReward(10).gift[0] === 'suit', 'rank 10 gives a suit');
ok(R.rankReward(5).relic !== null && R.rankReward(6).relic === null, 'relic every 5th rank');
// lasting bonus goes through fx()
S.perm = { prod: .05 }; ok(Math.abs(fx().prod - prod0 - .05) < 1e-9, 'perm adds to fx'); S.perm = {};
// the clock notes a rank up once
let notes = tick(); ok(notes.some(t => /Rage Rank/.test(t)), 'rank up note: ' + notes.join(' | '));
notes = tick(); ok(!notes.some(t => /Rage Rank/.test(t)), 'only once');
// 2. jobs: three a day, the same for everyone that day, and they pay
const ids = R.pickJobs(20000), again = R.pickJobs(20000), other = R.pickJobs(20001);
ok(ids.length === 3 && new Set(ids).size === 3 && ids.join() === again.join(), 'three steady jobs: ' + ids);
let diff = 0; for (let d = 20000; d < 20030; d++) if (R.pickJobs(d).join() !== R.pickJobs(d + 1).join()) diff++;
ok(diff > 25, 'jobs change day to day');
const J = R.jobs(); ok(J.ids.length === 3 && J.ids.every(id => R.JOBS.find(j => j[0] === id)[4]()), 'only jobs you can do: ' + J.ids);
const first = J.ids[0], spec = R.JOBS.find(j => j[0] === first);
ok(R.jobsDue() === 0, 'nothing due at the start of the day');
// do the job: bump its stat
const bump = { raid: ['raids', 2], star: ['stars', 12], bonk: ['ducks', 150], guard: ['defends', 1], ups: ['ups', 2], train: ['trained', 20], land: ['wins', 2], clear: ['cleared', 2], show: ['shows', 1], siege: ['sieges', 1], party: ['parties', 1] }[first];
if (bump) S.stats[bump[0]] = (S.stats[bump[0]] || 0) + bump[1]; else if (first === 'hunt') S.huntN += 3; else S.stats.bow = (S.stats.bow || 0) + 1;
ok(R.jobsDue() === 1, 'job done shows a dot');
const rx = S.rxp, gd = S.gold;
ok(!!R.claimJob(first) && S.rxp === rx + R.JOB_PAY.rxp && S.gold === gd + R.JOB_PAY.gold && R.jobsDue() === 0, 'job pays once');
ok(!R.claimJob(first), 'no second claim');
// a new day pays finished jobs you forgot and picks new ones
S.jobs.ids[1] && (S.jobs.base[S.jobs.ids[1]] = -1e9);
const wn = S.jobs.wn; S.jobs.day = 'old';
const J2 = R.jobs(); ok(J2.day !== 'old' && J2.wn === wn + (J.ids[1] ? 1 : 0), 'rollover pays the forgotten job and keeps the week: ' + J2.wn);
S.jobs.wn = R.WEEK_NEED; ok(R.jobsDue() >= 1 && !!R.claimWeek() && !R.claimWeek(), 'weekly chest opens once');
// 3. rings: own every hex at distance 1 and it pays once
const W = getWorld(), rings = R.ringsOf(W);
ok(rings.get(1).length >= 4, 'ring 1 exists');
const pr = fx().prod, gb = S.gold;
for (const k of rings.get(1)) S.world.owned[k] = Date.now();
notes = tick();
ok(notes.some(t => /Ring 1/.test(t)) && S.rings.home.includes(1), 'ring 1 pays: ' + notes.join(' | '));
ok(Math.abs(fx().prod - pr - R.RING_PROD) < 1e-9 && S.gold > gb, 'ring adds +1% for good');
notes = tick(); ok(!notes.some(t => /Ring/.test(t)), 'ring pays once');
for (let d = 2; d <= 3; d++) for (const k of rings.get(d)) S.world.owned[k] = Date.now();
notes = tick(); ok(notes.some(t => /2 rings/.test(t)), 'two rings at once share one note: ' + notes.join(' | '));
const nr = R.nextRing(); ok(nr && nr.d === 4 && nr.left === nr.of, 'next ring is 4: ' + JSON.stringify(nr));
// 4. story Act 2 and decorations
const { CHAPTERS, mapStat } = await import('../js/story.js');
const { B, ORNS, VOID_LAIRS } = await import('../js/data.js');
ok(CHAPTERS.length >= 17 && CHAPTERS.every(c => c.scene?.length && typeof c.done === 'function'), 'story has Act 2: ' + CHAPTERS.length + ' chapters');
const ms = mapStat('home'); ok(ms.pct >= 0 && ms.pct <= 100, 'map stat works: ' + JSON.stringify(ms));
const keys = Object.keys(B); ok(ORNS.every(t => keys.indexOf(t) > keys.indexOf('lodge') && B[t].orn > 0), 'decorations sit after the old buildings');
ok(VOID_LAIRS.length === 4 && VOID_LAIRS.includes('Overgoose Nox'), 'four Void bosses');
console.log(process.exitCode ? 'problems' : 'all good');
