// Can you always afford the next level? Checks that every upgrade fits in the storage you can own at that
// Hall level, and that the building footprints fit the Yard. Run: node test/economy.mjs
import { B, BUILD_ORDER, GRID, cost, buildTime, UNIT_ORDER, UNIT_MAX, researchCost } from '../js/data.js';
const cap = h => 800 + 700 * h + B.shed.limit[h - 1] * B.shed.cap(h);
let bad = 0;
for (let h = 1; h <= 10; h++) {
  const area = BUILD_ORDER.concat('hall').reduce((a, t) => a + (B[t].limit[h - 1] || 0) * B[t].size ** 2, 0);
  const top = (list, lv) => list.filter(t => lv <= B[t].max).map(t => [t, Math.max(...Object.values(cost(t, lv)))]).sort((a, b) => b[1] - a[1])[0];
  // next Hall: paid with sheds at level h. Everything else goes to level h.
  const hall = h < 10 ? Math.max(...Object.values(cost('hall', h + 1))) : 0, other = top(BUILD_ORDER.filter(t => B[t].limit[h - 1]), h);
  let rate = 0; for (const t of ['lumber']) rate += B[t].limit[h - 1] * B[t].rate(h);
  console.log(`Hall ${h}: storage ${cap(h)} · next Hall ${hall} (${h < 10 ? buildTime('hall', h + 1) : 0}s, ${(hall / rate / 60).toFixed(0)} min of Planks) · dearest other ${other.join(' ')} · ${area}/${(GRID - 2) ** 2} tiles`);
  if (hall > cap(h) || other[1] > cap(h)) { bad++; console.log('  TOO DEAR'); }
  if (area > (GRID - 2) ** 2 * .85) { bad++; console.log('  TOO CROWDED'); }
}
for (const t of BUILD_ORDER.concat('hall')) { if (B[t].max !== 10) { bad++; console.log(t, 'max', B[t].max); } if (B[t].limit.length !== 10) { bad++; console.log(t, 'limits'); } for (let l = 2; l <= 10; l++) for (const k in cost(t, l)) if (cost(t, l)[k] <= cost(t, l - 1)[k]) { bad++; console.log(t, l, 'price does not rise'); } }
const r = Math.max(...UNIT_ORDER.flatMap(u => Object.values(researchCost(u, UNIT_MAX)))); if (r > cap(10)) { bad++; console.log('research too dear', r); }
console.log(bad ? bad + ' problems' : 'all good'); process.exit(bad ? 1 : 0);
