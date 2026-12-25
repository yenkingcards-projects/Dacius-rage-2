// Can you always afford the next level? Checks that every upgrade fits in the storage you can own at that
// Hall level, and that the building footprints fit the Yard. Run: node test/economy.mjs
import { B, BUILD_ORDER, GRID, cost, buildTime, UNIT_ORDER, UNIT_MAX, VOID_MAX, PRE_VOID_MAX, researchCost } from '../js/data.js';
const cap = h => 800 + 700 * h + B.shed.limit[h - 1] * B.shed.cap(h);
let bad = 0;
for (let h = 1; h <= VOID_MAX; h++) {
  // Minimum expanded Yard available when each Hall tier unlocks.
  const yard = h <= PRE_VOID_MAX ? GRID : h === 11 ? 32 : h <= 13 ? 36 : 40;
  const area = BUILD_ORDER.concat('hall').reduce((a, t) => a + (B[t].limit[h - 1] || 0) * B[t].size ** 2, 0);
  const top = (list, lv) => list.filter(t => lv <= B[t].max).map(t => [t, Math.max(...Object.values(cost(t, lv)))]).sort((a, b) => b[1] - a[1])[0];
  // next Hall: paid with sheds at level h. Everything else goes to level h.
  const hall = h < VOID_MAX ? Math.max(...Object.values(cost('hall', h + 1))) : 0, other = top(BUILD_ORDER.filter(t => B[t].limit[h - 1]), h);
  let rate = 0; for (const t of ['lumber']) rate += B[t].limit[h - 1] * B[t].rate(h);
  console.log(`Hall ${h}: storage ${cap(h)} · next Hall ${hall} (${h < VOID_MAX ? buildTime('hall', h + 1) : 0}s, ${(hall / rate / 60).toFixed(0)} min of Planks) · dearest other ${other.join(' ')} · ${area}/${(yard - 2) ** 2} tiles`);
  if (!Number.isFinite(cap(h)) || !Number.isFinite(hall) || !Number.isFinite(other[1]) || hall > cap(h) || other[1] > cap(h)) { bad++; console.log('  TOO DEAR'); }
  if (area > (yard - 2) ** 2 * .85) { bad++; console.log('  TOO CROWDED'); }
}
for (const t of BUILD_ORDER.concat('hall')) { if (B[t].max !== VOID_MAX) { bad++; console.log(t, 'max', B[t].max); } if (B[t].limit.length !== VOID_MAX) { bad++; console.log(t, 'limits'); } for (let l = 2; l <= VOID_MAX; l++) for (const k in cost(t, l)) if (!Number.isFinite(cost(t, l)[k]) || cost(t, l)[k] <= cost(t, l - 1)[k]) { bad++; console.log(t, l, 'price does not rise'); } }
const r = Math.max(...UNIT_ORDER.flatMap(u => Object.values(researchCost(u, UNIT_MAX)))); if (r > cap(VOID_MAX)) { bad++; console.log('research too dear', r); }
console.log(bad ? bad + ' problems' : 'all good'); process.exit(bad ? 1 : 0);
