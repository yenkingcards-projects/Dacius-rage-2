import { Battle, duckWaves } from '../js/battle.js';
import { makeCamp } from '../js/camp.js';
const run = (L, kind, army, hero='dacius', lawn=1) => {
  const layout = makeCamp(L, kind, 1234 + L);
  const b = new Battle({ layout, army: { ...army }, hero, lawn, seed: 7 });
  // deploy everything at left edge middle, then hero, use power at 5s
  let y = 2;
  for (const k in army) for (let i = 0; i < army[k]; i++) { b.deploy(k, .5, 3 + (i % 18)); }
  b.deploy('hero', .5, 12);
  let steps = 0, t0 = Date.now();
  while (!b.over && steps < 30 * 200) { b.step(); steps++; if (steps === 150) b.power(); }
  return { L, kind, n: layout.length, stars: b.stars, pct: Math.round(b.pct * 100), t: b.t.toFixed(1), lost: b.lost, loot: Object.fromEntries(Object.entries(b.loot).map(([k, v]) => [k, Math.round(v)])), ms: Date.now() - t0 };
};
const start = { hooper: 8, sniper: 4 };
for (const L of [1, 2, 3, 5]) console.log(JSON.stringify(run(L, 'camp', start)));
console.log(JSON.stringify(run(6, 'camp', { hooper: 20, sniper: 10, bruiser: 6 }, 'twobeard', 3)));
console.log(JSON.stringify(run(10, 'stronghold', { hooper: 30, sniper: 15, bruiser: 10, monarch: 8, gearbot: 8 }, 'barnold', 5)));
console.log(JSON.stringify(run(12, 'lair', { hooper: 30, sniper: 15, bruiser: 10, monarch: 8, gearbot: 8 }, 'bbear', 6)));
// determinism
const a = run(5, 'camp', { hooper: 12, sniper: 6 }), c = run(5, 'camp', { hooper: 12, sniper: 6 });
console.log('deterministic', JSON.stringify(a.loot) === JSON.stringify(c.loot) && a.t === c.t);
// defend
const yard = makeCamp(3, 'camp', 99);
const d = new Battle({ layout: yard, mode: 'defend', waves: duckWaves(3, 5, 42), seed: 3 });
let s = 0; while (!d.over && s < 30 * 200) { d.step(); s++; }
console.log('defend', d.stars, Math.round(d.pct * 100), d.kills, d.t.toFixed(1));
