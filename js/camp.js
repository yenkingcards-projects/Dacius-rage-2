// Builds AI duck bases. makeCamp(level, kind, seed) -> layout [{ t, lv, x, y, loot }].
// kind: camp | outpost | stronghold | lair. The same seed always gives the same base.
import { GRID, B } from './data.js';
import { rng } from './rng.js';

const N = GRID, C = N / 2;

export function makeCamp(L, kind = 'camp', seed = 1, res = 'planks') {
  const r = rng(seed), occ = new Int8Array(N * N), out = [];
  const lv = Math.max(1, Math.min(6, 1 + Math.floor((L - 1) / 2)));
  const free = (x, y, s, pad) => {
    if (x < 2 || y < 2 || x + s > N - 2 || y + s > N - 2) return false;
    for (let j = y - pad; j < y + s + pad; j++) for (let i = x - pad; i < x + s + pad; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (occ[j * N + i]) return false;
    }
    return true;
  };
  const put = (t, l, x, y) => {
    const s = B[t].size;
    for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) occ[j * N + i] = 1;
    const e = { t, lv: Math.min(l, B[t].max), x, y };
    out.push(e); return e;
  };
  const ring = (t, l, r0, r1) => {
    const s = B[t].size;
    for (let k = 0; k < 120; k++) {
      const a = r() * Math.PI * 2, d = r0 + r() * (r1 - r0);
      const x = Math.round(C + Math.cos(a) * d - s / 2), y = Math.round(C + Math.sin(a) * d - s / 2);
      if (free(x, y, s, 1)) return put(t, l, x, y);
    }
    return null;
  };

  const core = put(kind === 'lair' ? 'throne' : 'hall', kind === 'lair' ? Math.min(6, 1 + Math.floor(L / 3)) : lv, C - 2, C - 2);
  const defLv = Math.min(6, lv + (kind === 'stronghold' ? 1 : 0));
  const add = { gerald: Math.min(6, 1 + Math.floor(L / 2)), clap: Math.floor(L / 3), laser: Math.floor((L - 2) / 3), paint: Math.floor((L - 1) / 4), flak: Math.floor((L - 5) / 4) };
  if (kind === 'stronghold') { add.gerald += 1; add.clap += 1; }
  if (kind === 'lair') { add.gerald += 1; add.laser += 1; }
  for (const t in add) for (let i = 0; i < Math.max(0, add[t]); i++) ring(t, defLv, 3.5, 7);

  const prod = ['lumber', 'scrap', 'bbq'], stores = [];
  const nRes = 2 + Math.min(4, Math.floor(L / 3));
  for (let i = 0; i < nRes; i++) { const e = ring(prod[i % 3], lv, 6.5, 9.5); if (e) stores.push(e); }
  if (kind === 'outpost') for (let i = 0; i < 3; i++) { const e = ring({ planks: 'lumber', bolts: 'scrap', snacks: 'bbq' }[res], lv, 6, 9.5); if (e) stores.push(e); }
  if (L >= 4) { const e = ring('shed', lv, 6, 9.5); if (e) stores.push(e); }

  // Fences: a ring around the core from level 3, a bigger one from level 7.
  const fenceLv = Math.min(6, Math.max(1, lv - 1));
  // gap: leave every nth fence out, so early camps have ways in.
  const box = (x0, y0, x1, y1, gap = 0) => {
    let n = 0;
    const f = (x, y) => { n++; if (!gap || n % gap) fence(x, y); };
    for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) f(x, y);
    for (let y = y0 + 1; y < y1; y++) for (const x of [x0, x1]) f(x, y);
  };
  const fence = (x, y) => { if (x >= 1 && y >= 1 && x < N - 1 && y < N - 1 && !occ[y * N + x]) put('fence', fenceLv, x, y); };
  if (L >= 3) box(C - 4, C - 4, C + 3, C + 3, L === 3 ? 4 : L === 4 ? 7 : 0);
  if (L >= 7) box(C - 8, C - 8, C + 7, C + 7, L < 9 ? 6 : 0);

  // Loot: a quarter in the core, the rest spread over resource buildings.
  const mul = kind === 'lair' ? 3 : kind === 'outpost' ? 1.5 : 1;
  const total = Math.round(110 * Math.pow(L, 1.35) * mul);
  const pot = { planks: total, bolts: Math.round(total * .8), snacks: total };
  core.loot = {}; for (const k in pot) core.loot[k] = Math.round(pot[k] * (stores.length ? .25 : 1));
  for (const e of stores) { e.loot = {}; for (const k in pot) e.loot[k] = Math.round(pot[k] * .75 / stores.length); }
  return out;
}

export function lootTotal(layout) {
  const o = { planks: 0, bolts: 0, snacks: 0 };
  for (const e of layout) if (e.loot) for (const k in e.loot) o[k] += e.loot[k];
  return o;
}
