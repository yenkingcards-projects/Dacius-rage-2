// Balance and speed check for v0.3: realistic armies per stage vs camps with guards, plus a big-army benchmark.
// Run: node test/balance.mjs
import { Battle, campGuards, partyWaves } from '../js/battle.js';
import { makeCamp } from '../js/camp.js';

const deployRing = (b, army, hero) => {
  // spread crew around two sides, like a player would
  let i = 0;
  for (const k in army) for (let n = 0; n < army[k]; n++, i++) { const s = i % 2, p = 2 + (i * 1.7) % 20; s ? b.deploy(k, .5, p) : b.deploy(k, p, .5); }
  b.deploy('hero', .5, .5);
};
const raid = (L, kind, army, lv, hero = 'dacius', lawn = 1, seed = 1) => {
  const layout = makeCamp(L, kind, 1000 + L * 7 + seed);
  const levels = Object.fromEntries(Object.keys(army).map(k => [k, lv]));
  const b = new Battle({ layout, army: { ...army }, hero, lawn, levels, seed, guards: campGuards(L, layout, 55 + seed), duckMul: 1 + .12 * (L - 1) + (kind === 'lair' ? .02 * L : 0) });
  deployRing(b, army, hero);
  let s = 0; const t0 = performance.now();
  while (!b.over && s < 30 * 200) { b.step(); s++; if (s === 120) b.power(); }
  return { stars: b.stars, pct: Math.round(b.pct * 100), ms: performance.now() - t0, steps: s };
};
const STAGES = [
  { L: 3, hall: 2, lv: 1, lawn: 2, army: { hooper: 12, sniper: 6, gearbot: 4 } },
  { L: 5, hall: 3, lv: 2, lawn: 3, army: { hooper: 16, sniper: 8, gearbot: 6, bruiser: 4, medic: 2 } },
  { L: 8, hall: 4, lv: 3, lawn: 4, army: { hooper: 18, sniper: 10, gearbot: 6, bruiser: 6, medic: 3, monarch: 6, balloon: 4 } },
  { L: 11, hall: 5, lv: 4, lawn: 5, army: { hooper: 20, sniper: 12, gearbot: 6, bruiser: 6, medic: 4, monarch: 8, balloon: 6, tank: 4 } },
  { L: 14, kind: 'lair', hall: 6, lv: 5, lawn: 6, army: { hooper: 20, sniper: 12, gearbot: 6, bruiser: 8, medic: 4, monarch: 8, balloon: 8, tank: 5, kite: 6 } },
];
for (const st0 of STAGES) for (const dL of [0, 2, 3]) { const st = { ...st0, L: st0.L + dL };
  const rs = [1, 2, 3, 4, 5].map(seed => raid(st.L, st.kind || 'camp', st.army, st.lv, 'dacius', st.lawn, seed));
  const avg = k => (rs.reduce((a, r) => a + r[k], 0) / rs.length);
  console.log(`L${st.L} ${st.kind || 'camp'} lv${st.lv}: stars ${rs.map(r => r.stars).join(',')} avg pct ${avg('pct').toFixed(0)}% · ${avg('ms').toFixed(0)} ms/battle`);
}
for (const [L, st] of [[7, STAGES[2]], [7, STAGES[1]], [11, STAGES[2]], [14, STAGES[3]], [15, STAGES[4]]]) { const rs = [1, 2, 3].map(sd => raid(L, 'lair', st.army, st.lv, 'dacius', st.lawn, sd)); console.log(`lair L${L} vs lv${st.lv} army: stars ${rs.map(r => r.stars).join(',')} pct ${rs.map(r => r.pct).join(',')}`); }
// field battles: party power at a few stages vs that stage's army
for (const [pow, st] of [[26, STAGES[0]], [45, STAGES[1]], [62, STAGES[2]], [85, STAGES[3]]]) {
  const levels = Object.fromEntries(Object.keys(st.army).map(k => [k, st.lv]));
  const b = new Battle({ layout: [], army: { ...st.army }, hero: 'twobeard', lawn: st.lawn, levels, mode: 'field', waves: partyWaves(pow, 9), duckMul: 1 + .1 * (st.hall - 1), seed: 4, limit: 120 });
  let i = 0; for (const k in st.army) for (let n = 0; n < st.army[k]; n++, i++) b.deploy(k, 18 + (i % 5), 14 + (i % 9));
  b.deploy('hero', 20, 20);
  let s = 0; while (!b.over && s < 30 * 130) { b.step(); s++; }
  console.log(`field power ${pow}: stars ${b.stars}, ${Math.round(b.pct * 100)}% bonked, lost ${b.lostHouse}/${b.sentHouse} housing`);
}
// benchmark: 300 crew vs a big base with guards
{
  const layout = makeCamp(14, 'lair', 77), army = { hooper: 120, sniper: 60, bruiser: 30, balloon: 30, tank: 20, kite: 20, medic: 20 };
  const b = new Battle({ layout, army, hero: 'barnold', lawn: 6, levels: {}, seed: 2, guards: campGuards(14, layout, 3), duckMul: 2 });
  deployRing(b, army, 'barnold');
  const t0 = performance.now(); let s = 0, peak = 0;
  while (!b.over && s < 30 * 60) { b.step(); s++; peak = Math.max(peak, b.units.length); }
  const ms = performance.now() - t0;
  console.log(`benchmark: ${peak} units, ${s} steps in ${ms.toFixed(0)} ms = ${(ms / s).toFixed(3)} ms per step (a frame has 16 ms)`);
}
