// The Sprawl: a hex world map (axial q, r; flat-top hexes). Tiles come from the world seed, so only
// what you own is saved. You can raid a hex next to land you hold; 2+ stars claims it.
import { WORLD_R, LAIRS, VOID_LAIRS, RES_KEYS, POST_PAY, POST_PROD, SURROUND } from './data.js';
// R: the map's radius. The first Sprawl is WORLD_R; the Void past the black hole is bigger and tougher.
import { rng, hash } from './rng.js';
import { voidTerrainFor, voidTerrain } from './gardens.js';

export const key = (q, r) => q + ',' + r;
export const unkey = k => k.split(',').map(Number);
export const hexDist = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
export const NB = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

export function makeWorld(seed, R = WORLD_R) {
  const tiles = new Map(), r0 = rng(seed), big = R > WORLD_R, ring = d => Math.min(R, Math.round(d * R / WORLD_R));
  // Lairs: three lieutenants on rings 4, 7 and 9, the Emperor on the edge.
  const lairs = new Map();
  [[ring(4), 0], [ring(7), 1], [ring(9), 2], [R, 3]].forEach(([d, n]) => {
    const side = Math.floor(r0() * 6), step = Math.floor(r0() * d);
    let q = NB[4][0] * d, r = NB[4][1] * d;
    // walk around the ring to a seeded spot
    for (let s = 0, i = 0; i < 6; i++) for (let k = 0; k < d; k++, s++) { if (s === side * d + step) lairs.set(key(q, r), n); q += NB[i][0]; r += NB[i][1]; }
  });
  for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) {
    const d = hexDist(q, r);
    if (d > R) continue;
    const rr = rng(hash(seed, q, r)), v = rr(), v2 = rr(), v3 = rr();
    let type = 'camp', res = null, name = null;
    if (d === 0) type = 'home';
    else if (lairs.has(key(q, r))) { type = 'lair'; name = (big ? VOID_LAIRS : LAIRS)[lairs.get(key(q, r))]; }
    else if (d >= 2 && v < .17) { type = 'outpost'; res = RES_KEYS[Math.floor(v2 * 3)]; }
    else if (d >= 2 && v < .26) type = 'stronghold';
    let L = Math.max(1, Math.min(14, Math.round((big ? 3 + d * 11 / R : d * 1.25) + (v2 - .5) * 1.6)));
    if (type === 'lair') L = Math.min(15, Math.round(big ? 5 + d * .6 : d * 1.3 + 2));
    if (type === 'stronghold') L = Math.min(15, L + 1);
    // Terrain, like Map Room 2: each hex has ground that changes what it gives you.
    let land = v3 < .3 ? 'meadow' : v3 < .5 ? 'forest' : v3 < .66 ? 'rocky' : v3 < .8 ? 'orchard' : v3 < .93 ? 'hill' : 'lake';
    if (type !== 'camp' || d < 3) { if (land === 'lake') land = 'meadow'; }
    if (type === 'home') land = 'meadow';
    const tileSeed = hash(seed, q, r, 77), vt = big && type !== 'home' && type !== 'lair' ? d === 1 ? 'drift' : voidTerrainFor(land, tileSeed) : null;
    tiles.set(key(q, r), { q, r, d, type, res, L, name, land, seed: tileSeed, ...(vt ? { voidTerrain: vt } : {}) });
  }
  return tiles;
}

export function ownedNb(tiles, owned, q, r) {
  let n = 0, strong = 0;
  for (const [dq, dr] of NB) { const k = key(q + dq, r + dr); if (owned[k]) { n++; if (tiles.get(k) && tiles.get(k).type === 'stronghold') strong++; } }
  return { n, strong };
}
// How surrounded a hex is: { n: your hexes next to it, of: how many could be yours, k: 0 to 6, mul }.
// Ponds and the edge of the map can't be claimed, so they don't count against you.
export function surround(tiles, owned, q, r) {
  let n = 0, of = 0;
  for (const [dq, dr] of NB) { const k = key(q + dq, r + dr), t = tiles.get(k); if (!t || t.land === 'lake') continue; of++; if (owned[k]) n++; }
  const k = of ? Math.min(6, Math.max(n, Math.round(6 * n / of))) : 0;
  return { n, of, k, mul: SURROUND[k] };
}
export const canRaid = (tiles, owned, q, r) => { const t = tiles.get(key(q, r)); return !!t && t.land !== 'lake' && !owned[key(q, r)] && ownedNb(tiles, owned, q, r).n > 0; };
export const TERRAIN = {
  meadow:  { name: 'Meadow', desc: 'Open grass. Nothing special.', col: '#5a8a3a' },
  forest:  { name: 'Forest', desc: 'Pays a few extra Planks while you hold it.', col: '#2f6a32', give: 'planks' },
  rocky:   { name: 'Rocky ground', desc: 'Pays a few extra Bolts while you hold it.', col: '#7a7468', give: 'bolts' },
  orchard: { name: 'Orchard', desc: 'Pays a few extra Snacks while you hold it.', col: '#6a8a2a', give: 'snacks' },
  hill:    { name: 'Hill', desc: 'Easy to defend. War parties have a harder time taking it back.', col: '#8a7a4a' },
  lake:    { name: 'Duck Pond', desc: 'Ducks only. You can\'t claim water. Now and then a very slow bubble comes up.', col: '#2a6aa8' },
};
export function visible(owned, q, r) {
  for (const k in owned) { const [a, b] = unkey(k); if (hexDist(q - a, r - b) <= 2) return true; }
  return false;
}
// Every hex you can see: 2 around your land (far: hexes that see 4 out). Cheap enough for the big map.
export function seenKeys(tiles, owned, far = {}) {
  const out = new Set();
  for (const k in owned) {
    const [a, b] = unkey(k), R = Number(far[k]) > 1 ? Number(far[k]) : far[k] ? 4 : 2;
    for (let dq = -R; dq <= R; dq++) for (let dr = Math.max(-R, -dq - R); dr <= Math.min(R, -dq + R); dr++) { const n = key(a + dq, b + dr); if (tiles.has(n)) out.add(n); }
  }
  return out;
}

// Land bonus to production, and outpost income per second.
export function landBonus(tiles, owned, mapLv, posts = {}, pb = {}) {
  let land = 0, lvs = 0;
  const income = { planks: 0, bolts: 0, snacks: 0 };
  for (const k in owned) {
    const t = tiles.get(k);
    if (!t || t.type === 'home') continue;
    land++;
    // an outpost you have held the line at pays more for every level, and a little of everything
    const pl = posts[k] || 0, pm = 1 + POST_PAY * pl; lvs += pl;
    if (pl) for (const r of RES_KEYS) income[r] += .03 * pl * (1 + .05 * pl);
    if (t.type === 'outpost') income[t.res] += .3 * (1 + t.L * .08) * pm;
    if (t.type === 'lair') for (const r of RES_KEYS) income[r] += .15 * (1 + t.L * .05) * pm;
    const tg = TERRAIN[t.land] && TERRAIN[t.land].give; if (tg) income[tg] += .08 * (1 + t.L * .05) * pm;
    const vt = voidTerrain(t); if (vt.give) income[vt.give] += vt.bonus * (1 + t.L * .05) * pm;
    if (pb[k] === 'heap') for (const r of RES_KEYS) income[r] += .1 * (1 + t.L * .05) * pm;
  }
  return { land, prod: Math.min(.6, land * .02) * (1 + .05 * (mapLv - 1)) + Math.min(.6, lvs * POST_PROD), income };
}

// Ducks try to take back one frontier hex. Strongholds next to it make that much less likely.
export function retakeRoll(tiles, owned, seed, now) {
  const r = rng(seed), list = [];
  for (const k in owned) {
    const t = tiles.get(k);
    if (!t || t.type === 'home' || t.type === 'stronghold' || now - owned[k] < 15 * 60e3) continue;
    let frontier = false;
    for (const [dq, dr] of NB) { const n = key(t.q + dq, t.r + dr); if (tiles.has(n) && !owned[n]) frontier = true; }
    if (frontier) list.push(t);
  }
  if (Object.keys(owned).length < 7 || !list.length) return null;
  const t = list[Math.floor(r() * list.length)], nb = ownedNb(tiles, owned, t.q, t.r);
  const chance = Math.max(.05, .45 - .2 * nb.strong - .04 * nb.n);
  return { tile: t, lost: r() < chance, strong: nb.strong };
}
