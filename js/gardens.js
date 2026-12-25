// Fallen Gardens overlay. Regions and their beacons are derived from the existing Void map,
// not from any new random generation, so old worlds, ownership and lair coordinates stay valid.
export const GARDENS = [
  { id: 'lantern', name: 'Lantern Garden', col: '#f4b94a', fx: { build: .05 }, desc: 'Builds finish 5% quicker.' },
  { id: 'clover', name: 'Clover Garden', col: '#91df94', fx: { planks: .1 }, desc: 'Lumber Yards make 10% more Planks.' },
  { id: 'copper', name: 'Copper Garden', col: '#ef9767', fx: { bolts: .1 }, desc: 'Scrap Shops make 10% more Bolts.' },
  { id: 'hearth', name: 'Hearth Garden', col: '#ee777a', fx: { snacks: .1 }, desc: 'BBQ Pits make 10% more Snacks.' },
  { id: 'bell', name: 'Bell Garden', col: '#80c9ee', fx: { train: .05 }, desc: 'Crew train 5% quicker.' },
  { id: 'library', name: 'Library Garden', col: '#c1a6ff', fx: { research: .05 }, desc: 'Garage research is 5% quicker.' },
  { id: 'sunrise', name: 'Sunrise Garden', col: '#ffcf60', fx: { prod: .05 }, desc: 'Everything your Yard makes goes up 5%.' },
  { id: 'oak', name: 'Oak Garden', col: '#68c2a3', fx: { cap: .08 }, desc: 'Stores hold 8% more.' },
  { id: 'comet', name: 'Comet Garden', col: '#75d8ff', fx: { march: .05 }, desc: 'Marches finish 5% quicker.' },
  { id: 'rose', name: 'Rose Garden', col: '#ff94ad', fx: { crew: .06 }, desc: 'Crew gain 6% health and damage.' },
  { id: 'crown', name: 'Crown Garden', col: '#ffe8a8', fx: { champ: .06 }, desc: 'Champions gain 6% health and damage.' },
  { id: 'iron', name: 'Iron Garden', col: '#aab4e8', fx: { dmg: .06 }, desc: 'Turrets deal 6% more damage.' },
];
export const GARDEN_SHARE = .5;
const coords = t => t.q + ',' + t.r;
const regionOf = (t, R) => {
  // Six wedges, each with a near and far garden. Centered on the six axial directions.
  const a = Math.atan2(Math.sqrt(3) * (t.r + t.q / 2), 1.5 * t.q);
  return Math.floor(((a + Math.PI / 6 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 3)) + (t.d > Math.floor(R / 2) ? 6 : 0);
};
const memo = new WeakMap();
export function gardenRegions(tiles, R) {
  if (memo.has(tiles)) return memo.get(tiles);
  const list = GARDENS.map(g => ({ ...g, keys: [], beacon: null }));
  const radius = R || Math.max(...[...tiles.values()].map(t => t.d));
  for (const t of tiles.values()) {
    if (t.type === 'home' || t.land === 'lake') continue;
    list[regionOf(t, radius)].keys.push(coords(t));
  }
  const byTile = {}, byBeacon = {};
  list.forEach((g, i) => {
    // An ordinary stronghold or camp serves as the beacon. Avoid lairs and resources.
    const r = i < 6 ? Math.max(2, Math.round(radius * .3)) : Math.round(radius * .78);
    const a = (i % 6) * Math.PI / 3;
    const score = t => {
      const x = 1.5 * t.q, y = Math.sqrt(3) * (t.r + t.q / 2);
      return Math.hypot(x - Math.cos(a) * r * 1.5, y - Math.sin(a) * r * 1.5) - (t.type === 'stronghold' ? .8 : 0);
    };
    const opts = g.keys.map(k => tiles.get(k)).filter(t => t.type === 'stronghold' || t.type === 'camp');
    const winner = opts.sort((a, b) => score(a) - score(b) || a.q - b.q || a.r - b.r)[0];
    // The radius-18 Void always has many ordinary tiles per wedge. A fallback keeps small test maps usable.
    g.beacon = winner ? coords(winner) : g.keys.find(k => tiles.get(k).type !== 'lair') || null;
    g.need = Math.ceil(g.keys.length * GARDEN_SHARE);
    for (const k of g.keys) byTile[k] = g;
    if (g.beacon) byBeacon[g.beacon] = g;
  });
  const out = { list, byTile, byBeacon }; memo.set(tiles, out); return out;
}
export function gardenProgress(tiles, owned, restored = {}, R) {
  return gardenRegions(tiles, R).list.map(g => {
    const have = g.keys.reduce((n, k) => n + (owned[k] ? 1 : 0), 0), lit = !!restored[g.id], beaconOwned = !!owned[g.beacon];
    return { ...g, have, lit, beaconOwned, ready: !lit && g.need > 0 && have >= g.need && beaconOwned };
  });
}
// Permanent rewards live in the existing perm bonus system; the collected Garden Seals are the receipt.
// The date is saved separately for each garden, so a lost beacon or map swap cannot pay twice.
export function restoreGardens(state, tiles, owned, now, R) {
  const seals = state.gardens || (state.gardens = {}), notes = [];
  for (const g of gardenProgress(tiles, owned, seals, R)) {
    if (!g.ready) continue;
    seals[g.id] = now || 1; state.perm = state.perm || {};
    for (const [k, v] of Object.entries(g.fx)) state.perm[k] = (state.perm[k] || 0) + v;
    state.gold = (state.gold || 0) + 10;
    notes.push(`${g.name} is lit! Garden Seal, 10 Golden Ducks. ${g.desc}`);
  }
  return notes;
}

// Terrain is deliberately an overlay: original land and all ownership/navigation stay the same.
export const VOID_TERRAIN = {
  drift: { name: 'Drift Island', col: '#688fc7', desc: 'Troops arrive 25% quicker.', march: .75 },
  gravity: { name: 'Gravity Well', col: '#7656aa', desc: 'Troops arrive 40% slower; defending forces are 20% stronger.', march: 1.4, guard: 1.2 },
  crystal: { name: 'Crystal Field', col: '#8d7dc6', desc: 'Pays extra Bolts, and defending forces are 10% stronger.', give: 'bolts', bonus: .10, guard: 1.1 },
  starwood: { name: 'Starwood', col: '#3d9392', desc: 'Pays extra Planks while you hold it.', give: 'planks', bonus: .18 },
  moonfruit: { name: 'Moonfruit Grove', col: '#ac83b1', desc: 'Pays extra Snacks while you hold it.', give: 'snacks', bonus: .18 },
  gate: { name: 'Rift Gate', col: '#c57ecc', desc: 'A shortcut: troops arrive in half the time.', march: .5 },
};
export function voidTerrainFor(land, seed) {
  if (land === 'meadow') return seed % 5 === 0 ? 'gate' : 'drift';
  return { forest: 'starwood', rocky: 'crystal', orchard: 'moonfruit', hill: 'gravity' }[land];
}
export const voidTerrain = t => t && VOID_TERRAIN[t.voidTerrain] || {};
export const terrainMarch = t => voidTerrain(t).march || 1;
export const terrainGuard = t => voidTerrain(t).guard || 1;
