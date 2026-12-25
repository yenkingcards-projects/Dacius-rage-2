// Earned mission resources stay yours in full. Passive income and collections still obey storage.
// Run: node test/reward-overflow.mjs
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = {
  getItem: k => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const { S, capOf, gain, gainReward, tick, getWorld, bonus, collect, collectAll, afford, pay, persist } = await import('../js/save.js');
const { claimChapterReward, CHAPTERS } = await import('../js/story.js');
const { jobs, claimJob, claimWeek, JOB_PAY, WEEK_PAY, WEEK_NEED } = await import('../js/rank.js');
const { give, crateSize } = await import('../js/holidays.js');
const { RES_KEYS } = await import('../js/data.js');
const cap = capOf();
const set = n => { for (const k of RES_KEYS) S.res[k] = n; };
const cash = n => Object.fromEntries(RES_KEYS.map(k => [k, n]));
// Income from claimed land in all three currencies; prevent ordinary raids/army rations altering the comparison.
const lair = [...getWorld().values()].find(t => t.type === 'lair');
assert.ok(lair);
S.world.owned[lair.q + ',' + lair.r] = Date.now();
for (const t of [...getWorld().values()].filter(t => t.type === 'outpost').slice(0, 3)) S.world.owned[t.q + ',' + t.r] = Date.now();
assert.ok(RES_KEYS.every(k => bonus().income[k] > 0));
S.crew = {}; S.eatAt = 0; S.nextRetake = Date.now() + 864e5;
set(cap);
assert.equal(claimChapterReward(), CHAPTERS[0], 'first story chapter claims through the real payout path');
assert.equal(S.story.ch, 1);
assert.deepEqual(S.res, { planks: cap + 400, bolts: cap + 400, snacks: cap });
assert.equal(claimChapterReward(), null, 'next incomplete chapter cannot be claimed');
const J = jobs(), job = J.ids[0];
J.base[job] = -1e9;
const beforeJob = { ...S.res };
assert.ok(claimJob(job));
for (const k of RES_KEYS) assert.equal(S.res[k], beforeJob[k] + Math.round(cap * JOB_PAY.crate));
assert.equal(claimJob(job), null);
J.wn = WEEK_NEED;
const beforeWeek = { ...S.res };
assert.ok(claimWeek());
for (const k of RES_KEYS) assert.equal(S.res[k], beforeWeek[k] + Math.round(cap * WEEK_PAY.crate));
assert.equal(claimWeek(), null);
const beforeHoliday = { ...S.res }, holiday = { crate: .2 };
give('christmas', holiday);
for (const k of RES_KEYS) assert.equal(S.res[k], beforeHoliday[k] + crateSize(holiday));
// Above storage, even large land income must not decrease the earned reward.
const earned = { ...S.res };
S.lastIncome = Date.now() - 3600e3;
tick();
assert.deepEqual(S.res, earned);
assert.deepEqual(gain(cash(100)), cash(0));
assert.deepEqual(S.res, earned);
// Production buffers are retained rather than collected or lost.
const lumber = S.yard.find(e => e.t === 'lumber');
lumber.buf = 200;
assert.equal(collect(lumber), 0);
assert.equal(lumber.buf, 200);
assert.deepEqual(collectAll(), {});
assert.equal(lumber.buf, 200);
// Spend over-cap stock normally. Passive collection resumes at (and stops at) the cap.
assert.ok(afford({ planks: earned.planks - cap + 50 }));
pay({ planks: earned.planks - cap + 50 });
assert.equal(S.res.planks, cap - 50);
assert.equal(collect(lumber), 50);
assert.equal(lumber.buf, 150);
assert.equal(S.res.planks, cap);
pay({ planks: 50 });
S.lastIncome = Date.now() - 3600e3;
tick();
assert.equal(S.res.planks, cap, 'land income fills to storage limit');
assert.equal(S.res.bolts, earned.bolts);
assert.equal(S.res.snacks, earned.snacks);
assert.deepEqual(gainReward(cash(300)), cash(300));
const saved = { ...S.res };
persist();
assert.deepEqual(JSON.parse(store['dr2-save-v1']).res, saved);
const reloaded = await import('../js/save.js?overflow-reload');
assert.deepEqual(reloaded.S.res, saved);
reloaded.S.lastIncome = Date.now() - 3600e3;
reloaded.tick();
assert.deepEqual(reloaded.S.res, saved, 'surplus survives save/load and an income tick');
// Sanity-check the actual HUD update path with DOM stubs.
const { hud } = await import('../js/ui.js');
const nodes = new Map();
const elem = key => {
  if (!nodes.has(key)) nodes.set(key, {
    style: {}, dataset: { ready: '1' }, classes: {},
    classList: { toggle: (c, on) => { elem(key).classes[c] = on; } },
    setAttribute: (k, v) => { elem(key)[k] = v; },
    querySelector: s => elem(key + ' ' + s)
  });
  return nodes.get(key);
};
globalThis.document = { querySelector: elem };
hud(cap, 1, 20, 0, 1, 4);
for (const k of RES_KEYS) {
  assert.equal(elem('#res-' + k).classes.overflow, true);
  assert.equal(elem('#res-' + k + ' em').textContent, 'OVER');
  assert.match(elem('#res-' + k)['aria-label'], /over capacity/);
}
set(cap);
hud(cap, 1, 20, 0, 1, 4);
for (const k of RES_KEYS) assert.equal(elem('#res-' + k).classes.overflow, false);
console.log('mission, job, weekly, event reward overflow; income, collection, spending, reload and HUD: all good');
