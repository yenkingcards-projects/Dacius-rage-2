// Hold the Line: the tower defense sim. Waves walk a road to your flag; you build on the pads beside it.
// Your garrison blocks the road, up to three champions hold the road or man a turret, and turrets from your
// Yard hit harder here. Boons, posts and final upgrades are data in boons.js. No DOM, fixed step, seeded: the same inputs give the same siege.
import { B, U, DUCKS, HEROES, HERO_STATS, GRID, unitMul, heroMul } from './data.js';
import { rng } from './rng.js';
import { BOONS, PATHS, PAIRS, PAIR_R, SPOTS } from './boons.js';
import { EV } from './events.js';

export const DT = 1 / 30, LEASH = 4, MAXT = 4, FLAG = 10, TEAM = 3, POWER_CD = 25;
// Costs are Rage Coins, earned by bonking ducks. hall: Rage Hall level that unlocks the turret.
// vs: damage against small ducks, big ones (Honk Brutes, Duck Knights, bosses) and flyers. 1 if not set.
export const TOWERS = {
  gerald: { cost: 60, hall: 1, dmg: 1.15, range: 1.1, vs: { small: 1.3, big: .55 }, hint: 'Small ducks' },
  paint:  { cost: 70, hall: 1, dmg: 1.3, range: 1.1, hint: 'Slows them' },
  clap:   { cost: 110, hall: 2, dmg: 1.05, range: 1, vs: { small: 1.2, big: .7 }, hint: 'Crowds' },
  flak:   { cost: 90, hall: 2, dmg: 1.25, range: 1.1, vs: { air: 1.4 }, hint: 'Flyers only' },
  laser:  { cost: 130, hall: 3, dmg: 1.35, range: 1.35, vs: { small: .75, big: 1.7 }, hint: 'Big ducks' },
  arc:    { name: 'Arc Coil', cost: 145, hall: 4, dmg: 1, range: 1, tdOnly: true, vs: { small: 1.15, big: .7, air: 1.3 }, hint: 'Chain lightning', def: { range: 5.8, rate: .95, dmg: () => 39, chain: 3, air: 1, ground: 1, shot: 'shot' } },
  gravity: { name: 'Gravity Well', cost: 180, hall: 5, dmg: 1, range: 1, tdOnly: true, vs: { small: 1, big: 1.35 }, hint: 'Pulls crowds', def: { range: 6.8, rate: 2.4, dmg: () => 48, splash: 2.4, slow: 1, slowT: 1.2, pull: .8, air: 0, ground: 1, shot: 'honk' } },
};
export const classOf = type => DUCKS[type].fly ? 'air' : DUCKS[type].big ? 'big' : 'small';
export const versus = (t, type) => (TOWERS[t].vs || {})[classOf(type)] || 1;
export const BOON_EVERY = 3; // boon cards come with every third wave
export const HONK_R = 6, HONK_T = 2.6; // boss honk: reach in tiles, seconds of warning
export const TOWER_ORDER = Object.keys(TOWERS);
export const FORT_TOWERS = TOWER_ORDER.filter(t => !TOWERS[t].tdOnly);
export const towerName = t => TOWERS[t].name || B[t].name;
export const upCost = (t, lv) => Math.round(TOWERS[t].cost * (.7 + .45 * lv) / 5) * 5;
const VALUE = { waddler: 1, gunner: 2, drake: 3, tosser: 3, honker: 4, knight: 6, boss: 12 };
export const isBossLevel = L => L % 5 === 0; // every fifth level ends with a big one
// Roads run from the back corner to the front one and stay near the middle (x - y within 9), so the whole
// fight fits a tall phone screen with big pads. Rows that double back are 4 apart: pads fit between them.
const LEGACY_ROADS = [
  [[5, 0], [5, 7], [14, 7], [14, 11], [7, 11], [7, 15], [21, 15], [21, 22]],
  [[3, 0], [3, 9], [16, 9], [16, 13], [9, 13], [9, 17], [20, 17], [20, 22]],
  [[0, 3], [9, 3], [9, 7], [4, 7], [4, 12], [18, 12], [18, 16], [11, 16], [11, 20], [21, 20]],
];

// More silhouettes than just the old serpentine: short fast lanes, a compact double bend,
// a staircase across the board, a long hooked road, and a broad canyon switchback.
const ROADS = [...LEGACY_ROADS,
  [[4,0],[4,5],[10,5],[10,10],[15,10],[15,15],[20,15],[20,22]],
  [[0,5],[11,5],[11,10],[5,10],[5,15],[15,15],[15,20],[22,20]],
  [[7,0],[7,8],[2,8],[2,12],[12,12],[12,7],[17,7],[17,16],[22,16],[22,22]],
  [[2,0],[2,6],[7,6],[7,11],[12,11],[12,16],[17,16],[17,22],[22,22]],
  [[6,0],[6,8],[14,8],[14,4],[19,4],[19,12],[11,12],[11,17],[21,17],[21,22]],
  [[0,4],[9,4],[9,9],[14,9],[14,14],[9,14],[9,19],[22,19]],
];
const BIOMES = [
  { id: 'meadow', name: 'Meadow Pass', edge: '#abc96d', bed: '#79543a', top: '#b98e5c', grass: '#709b53', accent: '#e8daa0' },
  { id: 'marsh', name: 'Willow Marsh', edge: '#75b0a2', bed: '#3c6157', top: '#779a81', grass: '#477e78', accent: '#7ed6d4' },
  { id: 'canyon', name: 'Copper Canyon', edge: '#deb078', bed: '#89503c', top: '#d09a64', grass: '#b7774b', accent: '#f6cd8b' },
  { id: 'ruins', name: 'Sunken Ruins', edge: '#a7b3b6', bed: '#4f5866', top: '#8c999d', grass: '#617279', accent: '#aadee1' },
  { id: 'ashen', name: 'Ashen Crossing', edge: '#aa8f89', bed: '#59454f', top: '#957d79', grass: '#564d5e', accent: '#f2b182' },
  { id: 'rift', name: 'Rift Gardens', edge: '#9185b8', bed: '#4d3966', top: '#8276a6', grass: '#605478', accent: '#be9dff' },
];

// The bosses of the Christmas Lair, one per room. type: the duck underneath. Each winds up its own trick (cry) and
// any champion power next to it stops that. What the tricks do is in trick() below.
export const LAIR = {
  ginger:  { mx: 'crust', name: 'General Gingersnap', type: 'honker', hp: 8, armor: .6, cry: 'ICING!', done: 'Turrets iced!', tip: 'He is baked hard. Any champion power next to him cracks his crust for good. His icing glues up turrets.' },
  nut:     { mx: 'call', name: 'King Crunch', type: 'knight', hp: 5, cry: 'TO ARMS!', done: 'Toy soldiers!', tip: 'He calls four toy soldiers out of nowhere. Stop the call with a champion power.' },
  frost:   { mx: 'freeze', name: 'Big Frost', type: 'honker', hp: 10, cry: 'DEEP BREATH!', done: 'Champions frozen!', tip: 'His breath freezes every champion near him. Step back or stop it. He falls apart into snow ducks.' },
  tree:    { mx: 'heal', name: 'Tannenboom', type: 'knight', hp: 6, cry: 'TREE LIGHTS!', done: 'Ducks healed!', tip: 'His lights heal and shield every duck around him. Save a power for it.' },
  krumpus: { mx: 'steal', name: 'The Krumpus', type: 'knight', hp: 9, spd: 1.25, cry: 'NAUGHTY LIST!', done: 'Coins stolen!', tip: 'He steals a quarter of your coins and rushes ahead. Hurt him enough and he calls his friends.' },
};
export const LAIR_ORDER = Object.keys(LAIR);
// The other months' lairs: five bosses each from events.js, each doing one of the five tricks above (mx).
const MECH = {
  crust:  { type: 'honker', hp: 8, armor: .6, done: 'Turrets jammed!', tip: n => `${n} is wrapped in a hard shell. Any champion power next to it cracks the shell for good. Its trick jams turrets close by.` },
  call:   { type: 'knight', hp: 5, done: 'Helpers!', tip: n => `${n} calls four helpers out of nowhere. Stop the call with a champion power.` },
  freeze: { type: 'honker', hp: 10, done: 'Champions frozen!', tip: n => `${n} freezes every champion close by. Step back or stop it. It falls apart into little ducks.` },
  heal:   { type: 'knight', hp: 6, done: 'Ducks healed!', tip: n => `${n} heals and shields every duck around it. Save a power for it.` },
  steal:  { type: 'knight', hp: 9, spd: 1.25, done: 'Coins stolen!', tip: n => `${n} steals a quarter of your coins and rushes ahead. Hurt it enough and it calls friends.` },
};
for (const [ev, e] of Object.entries(EV)) for (const [id, name, mx, cry] of e.bosses) { const M = MECH[mx]; LAIR[id] = { ...M, mx, ev, name, cry, tip: M.tip(name) }; }
// The five rooms of an event's lair, in order.
export const lairOrder = ev => EV[ev] ? EV[ev].bosses.map(b => b[0]) : LAIR_ORDER;

export function makeRoad(seed, version = 2) {
  const r = rng(seed); r(); r();
  const choices = version === 1 ? LEGACY_ROADS : ROADS, flip = r() < .5, layout = Math.floor(r() * choices.length), pts = choices[layout].map(([x, y]) => flip ? [y, x] : [x, y]);
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const biome = BIOMES[Math.floor(rng(seed ^ 0x6a09e667)() * BIOMES.length)];
  const road = { pts, len, total: len[len.length - 1], layout, biome, tiles: [], pads: [], decor: [] };
  const on = new Uint8Array(GRID * GRID);
  for (let d = 0; d <= road.total; d += .5) { const [x, y] = at(road, d); for (let j = -1; j < 1; j++) for (let i = -1; i < 1; i++) { const a = Math.floor(x + i + .01), b = Math.floor(y + j + .01); if (a >= 0 && b >= 0 && a < GRID && b < GRID) on[b * GRID + a] = 1; } }
  for (let n = 0; n < on.length; n++) if (on[n]) road.tiles.push([n % GRID, n / GRID | 0]);
  // pads: 2x2 spots touching the road, taking turns on each side
  let side = 1;
  for (let d = 2; d < road.total - 1; d += 1) {
    const [x, y, dx, dy] = at(road, d);
    for (const s of [side, -side]) {
      const px = Math.round(x - dy * 2 * s) - 1, py = Math.round(y + dx * 2 * s) - 1;
      if (px < 1 || py < 1 || px > GRID - 3 || py > GRID - 3 || road.pads.some(p => Math.abs(p.x - px) < 3 && Math.abs(p.y - py) < 3)) continue;
      let ok = true; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (on[(py + j) * GRID + px + i]) ok = false;
      if (ok) { road.pads.push({ x: px, y: py }); side = -s; break; }
    }
  }
  // a few pads are worth fighting over
  const free = road.pads.map((_, i) => i);
  for (const s of ['hill', 'amp', 'hill', 'amp']) if (free.length > 4) road.pads[free.splice(Math.floor(r() * free.length), 1)[0]].spot = s;
  // Pick scenery on clear ground using a separate seed. No road/pad is ever blocked.
  const scenic = rng(seed ^ 0x1f83d9ab);
  for (let n = 0; n < 170 && road.decor.length < 25; n++) {
    const x = 1 + (scenic() * (GRID - 3) | 0), y = 1 + (scenic() * (GRID - 3) | 0);
    if (on[y * GRID + x] || road.pads.some(p => Math.abs(x - p.x - .5) < 2 && Math.abs(y - p.y - .5) < 2) ||
        nearestOnRoad(road, x + .5, y + .5)[1] < 2 || road.decor.some(p => Math.hypot(p.x - x, p.y - y) < 2)) continue;
    road.decor.push({ x, y, s: .65 + scenic() * .5, v: scenic() });
  }
  return road;
}
// Point and direction at distance d along the road.
export function at(road, d) {
  const { pts, len } = road; let i = 1; while (i < pts.length - 1 && len[i] < d) i++;
  const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = len[i] - len[i - 1], k = (d - len[i - 1]) / L;
  return [ax + (bx - ax) * k, ay + (by - ay) * k, (bx - ax) / L, (by - ay) / L];
}
export function nearestOnRoad(road, x, y) {
  let best = 0, bd = 1e9; for (let d = 1; d < road.total; d += .25) { const [a, b] = at(road, d), q = Math.hypot(a - x, b - y); if (q < bd) { bd = q; best = d; } }
  return [best, bd];
}
// How many tiles of road are within range of a 2x2 pad.
export function coverage(road, p, range) { let n = 0; for (let d = .25; d < road.total; d += .5) { const [x, y] = at(road, d); if (Math.hypot(x - p.x - 1, y - p.y - 1) <= range) n += .5; } return Math.round(n); }
export const waveCount = level => Math.min(10, 5 + Math.floor(level / 3));
// room: in a lair, 0 to 4. Rooms are short: four waves (five in the last), and the room's boss leads the last one.
export const roomWaves = room => room >= 4 ? 5 : 4;
// Every modern wave announces its tactic; squads arrive in recognizably different formations.
// The opening two levels and event rooms maintain the existing friendlier balance.
const WAVE_TYPES = {
  patrol: { name: 'Scout patrol', tip: 'A small mixed force', gap: .92, pack: 0 },
  rush: { name: 'Feather rush', tip: 'Fast packed waddlers. Crowd control shines.', gap: .54, pack: 6 },
  armor: { name: 'Armored vanguard', tip: 'Heavy brutes lead; long range and armor breakers help.', gap: 1.1, pack: 3 },
  flock: { name: 'Dive bombing flock', tip: 'Drones fly over the garrison. Bring anti-air!', gap: .67, pack: 4 },
  guns: { name: 'Breadline barrage', tip: 'Ranged ducks punish crew. Keep champions on towers.', gap: .82, pack: 3 },
  pincer: { name: 'Rolling convoy', tip: 'Heavy escorts, rushing ducklings and drones alternate.', gap: .68, pack: 5 },
  boss: { name: 'Honk siege', tip: 'Boss with an escort. Interrupt the honk with champion powers.', gap: .75, pack: 4 },
  final: { name: 'Last stand', tip: 'A combined force, in tight squads.', gap: .62, pack: 5 },
};
export function waveProfile(level, n, seed, room = null) {
  const last = n === (room === null ? waveCount(level) : roomWaves(room)) - 1;
  const open = level < 3 || room !== null;
  let id = open ? 'patrol' : last ? isBossLevel(level) ? 'boss' : 'final' : n === 0 ? 'patrol' : null;
  if (!id) {
    const pool = ['rush', 'armor', 'guns', ...(level + n >= 5 ? ['flock'] : []), ...(level + n >= 7 ? ['pincer'] : [])];
    // Rotating instead of random so the same profile can't repeat in every wave.
    const start = Math.floor(rng(seed ^ 0x243f6a88)() * pool.length);
    id = pool[(start + n - 1) % pool.length];
  }
  return { ...WAVE_TYPES[id], id, legacy: open };
}
export function makeWave(level, n, seed, room = null, ev = null) {
  const r = rng(seed * 31 + n * 977 + 5), kinds = ['waddler']; r(); r();
  if (n >= 1) kinds.push('gunner'); if (level + n >= 4) kinds.push('honker'); if (level + n >= 5) kinds.push('drake'); if (level + n >= 7) kinds.push('tosser'); if (level + n >= 10) kinds.push('knight');
  const last = n === (room === null ? waveCount(level) : roomWaves(room)) - 1, main = kinds[Math.floor(r() * kinds.length)], out = [], profile = waveProfile(level, n, seed, room);
  let pow = (5 + level * 1.15) * (1 + .36 * n) * (last ? 1.25 : 1);
  if (profile.legacy) while (pow > 0) { const t = r() < .55 ? main : kinds[Math.floor(r() * kinds.length)]; out.push(t); pow -= VALUE[t]; }
  else {
    pow *= 1.06 + Math.min(.18, level * .007) + (last ? .06 : 0);
    const heavy = kinds.includes('knight') ? 'knight' : 'honker', gun = kinds.includes('tosser') ? 'tosser' : 'gunner';
    const plans = {
      patrol: ['waddler', 'waddler', 'gunner'],
      rush: ['waddler', 'waddler', 'waddler', 'waddler', 'gunner'],
      armor: [heavy, 'waddler', 'gunner', heavy, gun],
      flock: ['drake', 'drake', 'drake', 'waddler', 'drake', 'gunner'],
      guns: ['waddler', gun, 'gunner', gun, 'gunner'],
      pincer: [heavy, 'waddler', 'waddler', 'drake', 'drake', gun],
      boss: [heavy, 'waddler', 'drake', gun, 'waddler'],
      final: [heavy, 'waddler', 'waddler', 'drake', gun, 'gunner'],
    };
    const formation = plans[profile.id].filter(t => kinds.includes(t));
    for (let i = 0; pow > 0; i++) {
      const t = formation[i % formation.length] || kinds[0]; out.push(t); pow -= VALUE[t];
    }
  }
  if (last && room !== null) out.splice(Math.floor(out.length / 3), 0, 'x:' + lairOrder(ev)[room]);
  else if (last && isBossLevel(level)) out.splice(Math.floor(out.length / 3), 0, 'boss');
  return out;
}

export class Siege {
  // o: { level, seed, hall, yard: { turret: level }, team: [{ id, lv, x }], lawn, garrison, levels, plan, gear }
  // holiday: deal that event's boons too. room: a lair room (0 to 4); boons and lives can be carried in from the room before.
  // forts: turrets that live on this outpost, [{ i: pad, t, lv }]. They are there from the start and can't be sold.
  // gear: relic sums plus your best Amp Stack and Data Center. x: a champion's own gear and relics.
  constructor(o) {
    Object.assign(this, { level: 1, seed: 1, hall: 1, yard: {}, levels: {}, lawn: 1, team: [{ id: 'dacius', lv: 1 }], plan: null, auto: false, holiday: null, room: null, forts: [], roadVersion: 2 }, o);
    const carry = o.boons || {}; this.hb = { q: [] };
    this.gear = { dmg: 0, rate: 0, range: 0, burn: 0, chill: 0, crew: 0, coins: 0, flag: 0, snow: 0, pop: 0, ring: 0, ...this.gear };
    this.r = rng(this.seed + 7); this.road = makeRoad(this.seed, this.roadVersion); this.t = 0;
    this.pads = this.road.pads.map((p, i) => ({ ...p, i, b: null }));
    this.coins = 160 + this.hall * 10 + this.level * 12 + this.gear.coins; this.lives = this.maxLives = FLAG + this.gear.flag; this.wave = 0; this.waves = this.room === null ? waveCount(this.level) : roomWaves(this.room);
    this.queue = []; this.gap = 0; this.rest = 0; this.started = false; this.rushPending = 0; this.rushSpawning = false;
    this.ducks = []; this.crew = []; this.fx = []; this.sounds = []; this.ev = []; this.kills = 0; this.lost = {}; this.over = false; this.win = false;
    this.mul = (1 + .085 * (this.level - 1) + .017 * Math.max(0, this.level - 5) ** 1.5) * (this.room !== null ? 1 : this.level < 3 ? .88 : 1 + .6 * Math.min(1, (this.level - 2) / 6)); this.buff = 0; // a lair has its own ramp
    this.boons = {}; this.offer = null; this.rerolls = 1; this.log = []; this.planAt = 0;
    let all = 0; for (let n = 0; n < this.waves; n++) for (const t of this.mk(n)) all += VALUE[t] || VALUE.boss;
    this.rage = 0; this.rageMax = Math.max(14, Math.round(all * .24 / (1 + this.gear.ring))); // about three ALL INs a siege
    const spot = this.road.total * .62; let i = 0;
    for (const k in this.garrison || {}) for (let n = 0; n < this.garrison[k]; n++, i++) if (i < 24) this.crew.push(this.mkCrew(k, spot + (i % 8) * .9 - 3, (i % 3 - 1) * .55));
    this.heroes = this.team.slice(0, TEAM).map((c, n) => this.mkCrew('hero', this.road.total * (.75 - n * .1), 0, c));
    this.crew.push(...this.heroes);
    for (const b of BOONS) for (let k = 0; k < (carry[b.id] || 0); k++) { this.boons[b.id] = k + 1; if (b.now && (b.id === 'buff' || b.holiday)) b.now(this); }
    this.leaks = {}; for (const f of this.forts) if (this.pads[f.i] && FORT_TOWERS.includes(f.t)) this.put(f.i, f.t, f.lv).fort = true; this.refresh();
    if (o.lives) this.lives = Math.min(this.maxLives, o.lives);
    this.hook();
  }
  mk(n) { return makeWave(this.level, n, this.seed, this.room, this.holiday); }
  // Holiday boons you hold, sorted by what they react to.
  hook() { const l = BOONS.filter(b => b.holiday && this.has(b.id)); this.hooks = {}; for (const k of ['tick', 'wave', 'cast', 'kill', 'leak', 'shot', 'mul']) this.hooks[k] = l.filter(b => b[k]); }
  fire(k, ...a) { for (const b of this.hooks[k]) b[k](this, this.has(b.id), ...a); }
  has(id) { return this.boons[id] || 0; }
  champ(id) { return this.heroes.find(h => h.hid === id); }
  mkCrew(type, d, off, champ) {
    const hero = type === 'hero', u = hero ? { ...HERO_STATS, range: Math.max(1, HEROES[champ.id].range) } : U[type];
    const m = hero ? (1 + .08 * (this.lawn - 1)) * heroMul(champ.lv) * (champ.x || 1) : (1 + .06 * (this.lawn - 1)) * unitMul(this.levels[type]) * 1.6 * (1 + this.gear.crew); // dug in
    const [x, y, dx, dy] = at(this.road, d), px = x - dy * off, py = y + dx * off;
    return { type, side: 'crew', hero, hid: hero ? champ.id : '', lv: hero ? champ.lv : 1, x: px, y: py, hx: px, hy: py, bd: d, off, rest: 0, hp: u.hp * m, max: u.hp * m, dmg: u.dmg * m, heal: (u.heal || 0) * m, rate: u.rate, range: u.range, splash: u.splash || 0, spd: u.spd, fly: !!u.fly, cd: 0, ox: this.r() - .5, walk: 0, hit: 0, dead: false, down: 0, shield: 0, pcd: 0, post: null, to: null, dealt: 0 };
  }
  // ---- turrets ----
  // The pairs a turret on this pad is part of: [{ ...pair, pad }]
  pairs(b) {
    const out = []; for (const p of this.pads) if (p.b && p.i !== b.pad && Math.hypot(p.x - b.x, p.y - b.y) <= PAIR_R) for (const c of PAIRS) if ((c.a === b.t && c.b === p.b.t) || (c.b === b.t && c.a === p.b.t)) if (!out.some(o => o.name === c.name)) out.push({ ...c, pad: p.i });
    return out;
  }
  // What a turret would be like on an empty pad, before you pay for it.
  probe(i, t) { const p = this.pads[i], b = { t, tl: 1, x: p.x, y: p.y, pad: i, path: '', man: null }, def = this.towerDef(b); return { def, cover: coverage(this.road, p, def.range), pairs: this.pairs(b) }; }
  towerDef(b) {
    const T = TOWERS[b.t], D = T.def || B[b.t].def, up = 1 + .08 * ((this.yard[b.t] || 1) - 1), P = b.path, who = b.man && b.man.hid;
    const d = { ...D, dmg: D.dmg(1) * T.dmg * (1 + .75 * (b.tl - 1)) * up * (1 + .2 * this.has('dmg')) * (1 + .45 * this.has('t_' + b.t)) * (1 + this.gear.dmg), range: D.range * T.range * (1 + this.gear.range) * (1 + .08 * (b.tl - 1)) * (1 + .12 * this.has('range')), rate: D.rate / (1 + .15 * this.has('fast')) / (1 + this.gear.rate) };
    if (P === 'squad') d.rate /= 2; if (P === 'golden') d.dmg *= 1.5; if (P === 'puddle') d.splash = 1.7; if (P === 'arena') { d.range *= 1.4; d.splash *= 1.4; }
    if (P === 'storm') { d.chain = 5; d.range *= 1.15; } if (P === 'surge') { d.dmg *= 1.5; d.chain = 2; d.shred = .35; }
    if (P === 'eventhorizon') { d.splash *= 1.45; d.pull *= 1.65; } if (P === 'singularity') { d.dmg *= 1.7; d.slowT *= 1.45; }
    if (P === 'finale') { d.splash *= 1.6; d.dmg *= 1.3; } if (P === 'ground') d.ground = 1;
    if (who === 'dacius') d.rate /= 1.6; if (who === 'wheresscuba') d.range *= 1.4; if (who === 'barnold') d.dmg *= 1.8;
    if (who && this.has('coach')) d.dmg *= 1.6;
    if (this.pads.some(p => p.b && p.b !== b && p.b.man && p.b.man.hid === 'bbear' && Math.hypot(p.x - b.x, p.y - b.y) < 6)) d.rate /= 1.3;
    const spot = SPOTS[this.pads[b.pad].spot], add = x => { if (x.dmg) d.dmg *= x.dmg; if (x.rate) d.rate /= x.rate; if (x.range) d.range *= x.range; if (x.splash && d.splash) d.splash *= x.splash; };
    if (spot) add(spot); for (const c of this.pairs(b)) if (c.to === b.t) add(c);
    return d;
  }
  refresh() { for (const p of this.pads) if (p.b) p.b.def = this.towerDef(p.b); }
  price(n) { return this.has('cheap') ? Math.round(n * .8 / 5) * 5 : n; }
  build(i, t) {
    const p = this.pads[i], T = TOWERS[t];
    if (!T || !p || p.b || this.hall < T.hall || this.coins < this.price(T.cost)) return false;
    const c = this.price(T.cost); this.coins -= c; this.put(i, t, 1).spent = c;
    this.refresh(); this.log.push(['b', i, t]); this.sounds.push('build'); return true;
  }
  put(i, t, tl) { const p = this.pads[i]; return p.b = { t, tl, lv: [0, 1, 3, 5, 6][tl], x: p.x, y: p.y, s: 2, spent: 0, cd: 0, aim: null, flash: .2, pad: i, path: '', mode: 'first', man: null, jam: 0, shots: 0, dealt: 0, fort: false }; }
  upPrice(i) { const b = this.pads[i].b; return this.price(upCost(b.t, b.tl)); }
  // Levels 2 to MAXT, then one last upgrade where you choose a path.
  upgrade(i, path) {
    const b = this.pads[i] && this.pads[i].b; if (!b || b.path || (b.tl >= MAXT && !PATHS[b.t].some(p => p.id === path))) return false;
    const c = this.upPrice(i); if (this.coins < c) return false;
    this.coins -= c; b.spent += c; if (b.tl >= MAXT) { b.path = path; this.log.push(['p', i, path]); } else { b.tl++; this.log.push(['u', i]); }
    b.lv = [0, 1, 3, 5, 6][b.tl]; b.flash = .2; this.refresh(); this.sounds.push('build'); return true;
  }
  // Full price back until the first wave, so you can try things out.
  refund(i) { return Math.round(this.pads[i].b.spent * (this.started ? .7 : 1)); }
  sell(i) { const p = this.pads[i]; if (!p || !p.b || p.b.fort) return false; for (const h of this.heroes) if (h.post === i || h.to === i) this.unpost(h); this.coins += this.refund(i); p.b = null; this.log = this.log.filter(e => e[0] === 'm' ? e[2] !== i : e[1] !== i); this.refresh(); this.sounds.push('coins'); return true; }
  // ---- champions ----
  moveHero(h, x, y) { const [d, off] = nearestOnRoad(this.road, x, y); if (off > 2.2) return false; this.leave(h); const [hx, hy] = at(this.road, d); h.hx = hx; h.hy = hy; this.log = this.log.filter(e => e[0] !== 'm' || e[1] !== h.hid); return true; }
  leave(h) { h.to = null; if (h.post !== null) { const b = this.pads[h.post].b; if (b && b.man === h) b.man = null; h.post = null; this.refresh(); } }
  unpost(h) { return this.moveHero(h, ...at(this.road, nearestOnRoad(this.road, h.x, h.y)[0])); }
  post(h, i) { // send a champion to man a turret; they swap places with whoever is there
    const b = this.pads[i] && this.pads[i].b; if (!b || !h || h.dead || h.post === i || h.to === i) return false;
    for (const o of this.heroes) if (o !== h && (o.post === i || o.to === i)) this.unpost(o);
    this.leave(h); h.to = i; h.hx = b.x + 1; h.hy = b.y + 1; this.log = this.log.filter(e => e[0] !== 'm' || e[1] !== h.hid); this.log.push(['m', h.hid, i]); return true;
  }
  power(h) {
    if (!h || h.dead || h.stun > 0 || h.pcd > 0 || this.over || this.offer) return false;
    h.pcd = POWER_CD * .7 ** this.has('quick'); if (this.has('tag')) for (const o of this.heroes) if (o !== h) o.pcd -= 6;
    this.cast(h); return true;
  }
  // Every champion gets back up and uses their power for free, and the turrets go wild.
  allIn() {
    if (this.over || this.offer || this.rage < this.rageMax) return false;
    this.rage = 0; for (const h of this.heroes) { if (h.dead) this.wake(h); this.cast(h); } this.buff = Math.max(this.buff, 7); this.ev.push({ k: 'allin' }); return true;
  }
  wake(h) { h.dead = false; h.hp = h.max; h.hit = 0; h.down = 0; }
  cast(h) {
    const id = h.hid, k = HEROES[id].power, up = this.has('x_' + id), R = k === 'sweep' && up ? 11 : 5.5, m = (1 + .1 * (this.lawn - 1)) * heroMul(h.lv);
    this.fire('cast', h); this.sounds.push('power'); this.fx.push({ k: 'ring', x: h.x, y: h.y, r: R, ttl: .6, max: .6, c: HEROES[id].color });
    const near = this.ducks.filter(u => !u.dead && Math.hypot(u.x - h.x, u.y - h.y) < R);
    // any power stops a boss that is winding up its honk, and cracks a gingerbread crust
    for (const u of k === 'hack' ? this.ducks : near) if (u.mx === 'crust' && u.armor > 0 && !u.dead) { u.armor = 0; this.ev.push({ k: 'say', x: u.x, y: u.y, txt: 'CRUMBLED!', c: '#ffd04a' }); this.fx.push({ k: 'splat', x: u.x, y: u.y, r: 2, ttl: .5, max: .5, c: '#c8783a' }); }
    for (const u of k === 'hack' ? this.ducks : near) if (u.boss && u.tele > 0 && !u.dead) { u.tele = 0; u.honk = 10; u.stun = 3; u.weak = 5; this.ev.push({ k: 'stop', x: u.x, y: u.y }); }
    if (k === 'rage') this.buff = Math.max(this.buff, up ? 16 : 8);
    else if (k === 'clap') for (const u of near) { u.stun = Math.max(u.stun, 4); if (up) { if (!u.boss) u.d = Math.max(0, u.d - 2.5); this.place(u); this.hurt(u, 170 * m, h); } }
    else if (k === 'hack') for (const u of this.ducks) { u.slow = Math.max(u.slow, 7); if (up) u.mark = 7; }
    else if (k === 'sweep') for (const u of near) this.hurt(u, 260 * m * (up ? 1.25 : 1), h);
    else if (k === 'heal') { if (up) { this.lives = Math.min(this.maxLives, this.lives + 1); for (const o of this.heroes) if (o.dead) this.wake(o); } for (const u of this.crew) if (!u.dead) { u.hp = u.max; u.shield = 5; } }
    else if (k === 'pals') for (let i = 0, d = nearestOnRoad(this.road, h.x, h.y)[0]; i < (up ? 8 : 4); i++) { const p = this.mkCrew('hooper', Math.max(1, Math.min(this.road.total, d - 1 + i * .5)), i % 2 - .5); p.pal = 1; p.hp = p.max *= (1 + .25 * (h.lv - 1) * .2) * (up ? 1.6 : 1); this.crew.push(p); }
  }
  // ---- boons ----
  deal() {
    const ok = BOONS.filter(b => (!b.holiday || b.holiday === this.holiday) && this.has(b.id) < b.max && (!b.hero || this.champ(b.hero)) && (!b.tower || this.hall >= TOWERS[b.tower].hall) && (!b.team || this.heroes.length >= b.team) && (!b.when || b.when(this)));
    const out = [], take = list => { let n = 0; for (const b of list) n += 4.5 - b.rar; n *= this.r(); for (const b of list) if ((n -= 4.5 - b.rar) <= 0) { out.push(b); ok.splice(ok.indexOf(b), 1); return; } };
    const mine = ok.filter(b => b.hero || b.team || ['buff', 'quick', 'coach'].includes(b.id)); if (mine.length) take(mine); // one is always about your champions
    const fest = ok.filter(b => b.holiday); if (fest.length) take(fest); // and one is festive, while an event is on
    while (out.length < 3 && ok.length) take(ok);
    return out.map(b => b.id);
  }
  reroll() { if (!this.offer || !this.rerolls) return false; this.rerolls--; this.offer = this.deal(); return true; }
  pick(id) { if (!this.offer || !this.offer.includes(id)) return false; this.offer = null; this.boons[id] = this.has(id) + 1; const b = BOONS.find(b => b.id === id); if (b.now) b.now(this); this.hook(); this.refresh(); this.sounds.push('star'); return true; }
  // ---- waves ----
  early() { return this.started && this.wave < this.waves && this.rest > 0 ? Math.round(this.rest * 2) : 0; }
  // A player can tap Rush repeatedly while ducks are still spawning. Accelerate the current
  // formation, queue the next wave(s), and preserve every enemy, boss, and boon choice.
  rush() {
    if (this.over || this.offer) return false;
    if (!this.queue.length) return this.call();
    this.rushSpawning = true; this.gap = Math.min(this.gap, .10);
    this.rushPending = Math.min(this.waves - this.wave, this.rushPending + 1);
    return true;
  }
  call() { // start the next wave now; calling early pays a little
    if (this.over || this.offer || this.queue.length || this.wave >= this.waves) return false;
    this.coins += this.early();
    if (this.rushPending > 0) this.rushPending--;
    this.rushSpawning = this.rushPending > 0;
    this.started = true; this.queue = this.mk(this.wave); this.profile = this.nextProfile(); this.waveSpawned = 0; this.wave++; this.fire('wave'); this.gap = 0; this.rest = 0; this.sounds.push('alarm'); this.ev.push({ k: 'wave', n: this.wave, name: this.profile.legacy ? '' : this.profile.name });
    if (this.wave === 3 || this.wave === 6 || this.wave === 9) this.queue.splice(Math.floor(this.queue.length * .4), 0, 'gold');
    if (this.has('help')) for (let i = 0; i < 3; i++) { const p = this.mkCrew('hooper', this.road.total * .62 + i, (i % 3 - 1) * .5); p.pal = 1; this.crew.push(p); }
    if (this.wave % BOON_EVERY === 0) this.offer = this.deal();
    return true;
  }
  // Repeat a saved build order as coins come in.
  follow() {
    while (this.plan && this.planAt < this.plan.length) {
      const [k, a, c] = this.plan[this.planAt], b = k === 'm' ? this.pads[c] && this.pads[c].b : this.pads[a] && this.pads[a].b;
      if (k === 'b' && !b && TOWERS[c] && this.hall >= TOWERS[c].hall) { if (!this.build(a, c)) return; }
      else if (k === 'u' && b && b.tl < MAXT) { if (!this.upgrade(a)) return; }
      else if (k === 'p' && b && b.tl >= MAXT && !b.path) { if (!this.upgrade(a, c)) return; }
      else if (k === 'm' && b && this.champ(a)) this.post(this.champ(a), c);
      this.planAt++;
    }
    this.plan = null;
  }
  pilot() { // AUTO: waves roll on and powers fire when they are worth it
    const live = this.ducks.filter(u => !u.dead);
    if (this.started && !live.length && !this.queue.length) this.call();
    if (this.rage >= this.rageMax && live.length >= 6) this.allIn();
    for (const h of this.heroes) if (!h.dead && h.pcd <= 0) {
      const k = HEROES[h.hid].power, near = live.filter(u => Math.hypot(u.x - h.x, u.y - h.y) < 5.5), boss = live.some(u => u.boss), tele = (k === 'hack' ? live : near).some(u => u.tele > 0);
      if (boss && !tele && live.some(u => u.boss && u.honk < 6)) continue; // save it for the honk
      if (tele || (k === 'heal' ? this.crew.some(u => !u.dead && u.hp < u.max * .45) : k === 'hack' || k === 'rage' || k === 'pals' ? live.length >= 5 : near.length >= 3)) this.power(h);
    }
  }
  step() {
    if (this.over || this.offer) return;
    this.t += DT; if (this.buff > 0) this.buff -= DT; this.n = (this.n || 0) + 1;
    if (this.n % 4 === 0) { this.fire('tick'); for (const [u, n] of this.hb.q.splice(0)) this.hurt(u, n * this.mul); }
    if (this.n % 8 === 0) { if (this.plan) this.follow(); if (this.auto) this.pilot(); if (this.offer) return; }
    // waves
    if (this.queue.length) { this.gap -= DT; if (this.gap <= 0) { this.spawn(this.queue.shift(), this.profile); this.waveSpawned++; const gap = this.spawnGap(); this.gap = this.rushSpawning ? Math.min(.10, gap) : gap; if (!this.queue.length) { this.rest = this.rushPending > 0 ? 0 : 14; this.rushSpawning = false; } } }
    else if (this.started && this.wave < this.waves) { this.rest -= DT * (this.ducks.length ? 1 : 2); if (this.rest <= 0) { this.rest = 0; this.call(); } }
    for (const p of this.pads) if (p.b) this.tower(p.b);
    for (const u of this.ducks) this.duck(u);
    for (const u of this.crew) this.guard(u);
    this.ducks = this.ducks.filter(u => !u.dead || u.hit > 0); this.crew = this.crew.filter(u => !u.dead || u.hit > 0 || u.hero);
    for (const f of this.fx) f.ttl -= DT; this.fx = this.fx.filter(f => f.ttl > 0);
    if (this.lives <= 0) { this.over = true; this.sounds.push('lose'); }
    else if (this.wave >= this.waves && !this.queue.length && !this.offer && !this.ducks.some(u => !u.dead)) { this.over = true; this.win = true; this.sounds.push('win'); }
  }
  nextProfile() { return waveProfile(this.level, Math.min(this.wave, this.waves - 1), this.seed, this.room); }
  spawnGap() {
    const p = this.profile, base = Math.max(.35, .95 - this.wave * .05) * (.7 + this.r() * .6);
    return !p || p.legacy ? base : base * p.gap * (p.pack && this.waveSpawned % p.pack === 0 ? 3.1 : 1);
  }
  // What is in the next wave: { type: count }
  next() { const o = {}; if (this.wave < this.waves) for (const t of this.mk(this.wave)) o[t] = (o[t] || 0) + 1; return o; }
  get stars() { return !this.win ? 0 : this.lives >= this.maxLives ? 3 : this.lives >= this.maxLives * .5 ? 2 : 1; }
  spawn(kind, profile = null) {
    const xb = kind.startsWith('x:') ? kind.slice(2) : '', X = LAIR[xb], gold = kind === 'gold', boss = !!X || kind === 'boss', type = gold ? 'waddler' : X ? X.type : boss ? this.level >= 10 ? 'knight' : 'honker' : kind, hpm = this.mul * (gold ? 4 : X ? X.hp : boss ? type === 'knight' ? 5 : 8 : 1);
    const d = DUCKS[type], off = (this.r() - .5) * 1.1;
    this.ducks.push({ type, side: 'duck', d: 0, off, x: 0, y: 0, boss, xb, mx: X ? X.mx : '', gold, hp: d.hp * hpm, max: d.hp * hpm, dmg: (boss ? 2 : 1) * d.dmg * (1 + .1 * (this.level - 1)), rate: d.rate, range: d.range, spd: d.spd * (X && X.spd || 1) * (boss ? .45 : gold ? .95 : .62), fly: !!d.fly, armor: X ? X.armor || .3 : d.armor || 0, shield: 0, half: false, cd: 0, slow: 0, glue: 0, mark: 0, weak: 0, burn: 0, burnD: 0, stun: 0, honk: 7, tele: 0, foe: null, ox: this.r() - .5, walk: 0, hit: 0, dead: false });
    const u = this.ducks[this.ducks.length - 1];
    if (profile && !profile.legacy && !boss && !gold) {
      if (profile.id === 'rush' && type === 'waddler') { u.spd *= 1.23; u.formation = 'rush'; }
      if (profile.id === 'armor' && d.big) { u.hp = u.max *= 1.13; u.formation = 'armor'; }
      if (profile.id === 'flock' && d.fly) { u.spd *= 1.13; u.formation = 'flock'; }
    }
    this.place(u); if (gold) this.ev.push({ k: 'gold' });
  }
  // A duck that joins in the middle of the road, next to whoever called it.
  join(kind, d, k = 1) { this.spawn(kind); const u = this.ducks[this.ducks.length - 1]; u.d = Math.max(0, Math.min(this.road.total - 3, d)); u.hp = u.max *= k; this.place(u); return u; }
  // A lair boss finishes winding up.
  trick(u) {
    const X = LAIR[u.xb], near = (o, r = HONK_R) => Math.hypot(o.x - u.x, o.y - u.y) < r;
    this.fx.push({ k: 'honk', x2: u.x, y2: u.y, r: HONK_R, ttl: .5, max: .5 }); this.sounds.push('honk'); this.ev.push({ k: 'honk', x: u.x, y: u.y, txt: X.done });
    if (u.mx === 'crust') { for (const p of this.pads) if (p.b && Math.hypot(p.x + 1 - u.x, p.y + 1 - u.y) < HONK_R) p.b.jam = 6; }
    else if (u.mx === 'call') for (let i = 0; i < 4; i++) this.join('waddler', u.d + 1.5 - i, 1.6).toy = 1;
    else if (u.mx === 'freeze') { for (const c of this.crew) if (!c.dead && c.post === null && near(c)) { c.stun = 5; c.hp -= c.max * .1; if (c.hp < 1) c.hp = 1; } }
    else if (u.mx === 'heal') { for (const o of this.ducks) if (!o.dead && near(o)) { o.hp = Math.min(o.max, o.hp + o.max * (o === u ? .06 : .5)); o.shield = o === u ? 1.5 : 4; } }
    else if (u.mx === 'steal') { const n = Math.floor(this.coins * .25); this.coins -= n; u.d = Math.min(this.road.total - 4, u.d + 3); this.place(u); if (n) this.ev.push({ k: 'say', x: u.x, y: u.y, txt: `-${n} coins`, c: '#ffb0a0' }); }
  }
  place(u) { const [x, y, dx, dy] = at(this.road, u.d); u.x = x - dy * u.off; u.y = y + dx * u.off; }
  // Tap the Golden Duck to bonk it yourself.
  poke(x, y) { let f = null, bd = 2; for (const u of this.ducks) if (u.gold && !u.dead) { const q = Math.hypot(u.x - x, u.y - y); if (q < bd) { bd = q; f = u; } } if (!f) return false; this.coins += 5; this.hurt(f, f.max * .15); this.fx.push({ k: 'spark', x: f.x, y: f.y, ttl: .2, max: .2 }); this.sounds.push('pop'); return true; }
  duck(u) {
    if (u.dead) { u.hit -= DT; return; }
    if (u.hit > 0) u.hit -= DT; if (u.cd > 0) u.cd -= DT; if (u.slow > 0) u.slow -= DT; if (u.glue > 0) u.glue -= DT; if (u.mark > 0) u.mark -= DT; if (u.weak > 0) u.weak -= DT; if (u.shield > 0) u.shield -= DT;
    if (u.mx === 'steal' && !u.half && u.hp < u.max * .5) { u.half = true; for (let i = 0; i < 3; i++) this.join('drake', u.d - 1 - i * .7); this.ev.push({ k: 'say', x: u.x, y: u.y, txt: 'Get them!', c: '#ff8a6a' }); this.sounds.push('alarm'); }
    if (u.burn > 0) { u.burn -= DT; u.hp -= u.burnD * DT; if (u.hp <= 0) { u.hp = .01; return this.hurt(u, 99); } }
    if (u.stun > 0) { u.stun -= DT; return; }
    if (u.boss) { // a big honk jams the turrets around it, unless a champion power stops it
      if (u.tele > 0) {
        if ((u.tele -= DT) > 0) return;
        if (u.xb) { u.honk = 9; this.trick(u); return; }
        u.honk = 10; this.fx.push({ k: 'honk', x2: u.x, y2: u.y, r: HONK_R, ttl: .5, max: .5 }); this.sounds.push('honk'); this.ev.push({ k: 'honk', x: u.x, y: u.y });
        for (const p of this.pads) if (p.b && Math.hypot(p.x + 1 - u.x, p.y + 1 - u.y) < HONK_R) p.b.jam = 5;
      } else if ((u.honk -= DT) <= 0 && (u.xb && u.mx !== 'crust' || this.pads.some(p => p.b && Math.hypot(p.x + 1 - u.x, p.y + 1 - u.y) < HONK_R - 1))) { u.tele = HONK_T; this.sounds.push('alarm'); this.ev.push({ k: 'tele', x: u.x, y: u.y, txt: u.xb ? LAIR[u.xb].cry : '' }); return; }
    }
    if (!u.fly && !u.gold) {
      let f = null, bd = Math.max(1.1, u.range);
      for (const c of this.crew) if (!c.dead && !c.fly && c.post === null) { const q = Math.hypot(c.x - u.x, c.y - u.y); if (q < bd) { bd = q; f = c; } }
      if (f) {
        if (u.cd <= 0) { u.cd = u.rate; if (u.range > 1.5) this.fx.push({ k: 'shot', x1: u.x, y1: u.y, h1: 14, x2: f.x, y2: f.y, ttl: .12, max: .12, c: '#ffb070' }); this.hurt(f, u.dmg); }
        return;
      }
    }
    const v = u.spd * (u.glue > 0 ? .28 : u.slow > 0 ? .5 : 1) * DT; u.d += v; u.walk += v * 7; this.place(u);
    if (u.d >= this.road.total) { u.dead = true; u.hit = 0; if (u.gold) return; this.leaks[u.boss ? 'boss' : u.type] = (this.leaks[u.boss ? 'boss' : u.type] || 0) + 1; this.lives -= u.boss ? 6 : DUCKS[u.type].big ? 2 : 1; this.lives = Math.max(0, this.lives); this.fire('leak', u); this.sounds.push('honk'); this.ev.push({ k: 'leak', x: u.x, y: u.y }); }
  }
  guard(u) {
    if (u.pcd > 0) u.pcd -= DT;
    if (u.dead) { if (u.hit > 0) u.hit -= DT; if (u.hero && (u.down -= DT) <= 0) this.wake(u); return; }
    if (u.hit > 0) u.hit -= DT; if (u.cd > 0) u.cd -= DT; if (u.shield > 0) u.shield -= DT;
    if (u.stun > 0) { u.stun -= DT; return; } // frozen by Big Frost
    if (u.post !== null) { u.hp = Math.min(u.max, u.hp + u.max * .04 * DT); return; } // up on a turret: safe, and catching their breath
    if (u.to !== null) {
      if (Math.hypot(u.hx - u.x, u.hy - u.y) > .15) return this.go(u, u.hx, u.hy);
      const b = this.pads[u.to]?.b; if (!b || (b.man && b.man !== u)) { this.unpost(u); return; } u.post = u.to; u.to = null; b.man = u; b.flash = .2; this.refresh(); this.sounds.push('rally'); this.ev.push({ k: 'post', x: u.x, y: u.y, id: u.hid }); return;
    }
    // crew think for themselves: meet the duck closest to your flag, fall back when hurt, keep shooters behind the line
    if (!u.hero) {
      if (this.n % 6 === 0) this.think(u);
      if (u.rest) { u.hp = Math.min(u.max, u.hp + u.max * .03 * DT); if (Math.hypot(u.hx - u.x, u.hy - u.y) > .1) return this.go(u, u.hx, u.hy); }
    }
    if (u.heal) { if (u.cd <= 0) for (const c of this.crew) if (!c.dead && c.hp < c.max && Math.hypot(c.x - u.x, c.y - u.y) < u.range) { c.hp = Math.min(c.max, c.hp + u.heal); u.cd = u.rate; } if (u.cd === u.rate) this.fx.push({ k: 'heal', x: u.x, y: u.y, r: u.range, ttl: .5, max: .5 }); }
    else {
      let f = null, bd = u.rest ? u.range + .2 : Math.max(2.2, u.range + .4), moving = u.hero && Math.hypot(u.hx - u.x, u.hy - u.y) > 1.5, best = -1e9;
      // the duck nearest your flag first; shooters also like finishing off hurt ones
      if (!moving) for (const c of this.ducks) if (!c.dead && (!c.fly || u.fly || u.range > 1.5 || u.hero)) { const q = Math.hypot(c.x - u.hx, c.y - u.hy); if (q < bd) { const w = u.hero ? -q : c.d - q * .3 + (u.range > 1.5 ? (1 - c.hp / c.max) * 1.5 : 0) + (c.boss ? 1 : 0); if (w > best) { best = w; f = c; } } }
      if (f) {
        const q = Math.hypot(f.x - u.x, f.y - u.y);
        // a shooter with a duck in its face steps back toward the flag before it shoots again
        if (!u.hero && u.range > 1.5 && !f.fly && q < .8 && u.cd > 0) { const [rd] = nearestOnRoad(this.road, u.x, u.y), [bx, by, ddx, ddy] = at(this.road, Math.min(this.road.total - .5, rd + 1.4)); return this.go(u, bx - ddy * u.off * 1.6, by + ddx * u.off * 1.6); }
        if (q > u.range + .2) return this.go(u, f.x, f.y);
        if (u.cd <= 0) {
          u.cd = u.rate; const dmg = u.dmg * (this.buff > 0 ? 2 : 1), lob = u.splash && u.range > 1.5;
          if (u.range > 1.5) this.fx.push({ k: lob ? 'lob' : 'shot', x1: u.x, y1: u.y, h1: 14, x2: f.x, y2: f.y, ttl: lob ? .35 : .12, max: lob ? .35 : .12, c: '#fff3a0' }); else this.fx.push({ k: 'spark', x: f.x, y: f.y, ttl: .15, max: .15 });
          if (u.splash) { for (const c of this.ducks) if (!c.dead && Math.hypot(c.x - f.x, c.y - f.y) < u.splash) this.hurt(c, dmg, u); } else this.hurt(f, dmg, u);
        }
        return;
      }
    }
    if (Math.hypot(u.hx - u.x, u.hy - u.y) > .1) this.go(u, u.hx, u.hy);
  }
  // Where a crew member wants to stand. Home is their spot on the road; they range up to LEASH tiles from it
  // to meet ducks, medics follow whoever is most hurt, and anyone under 30% health falls back until they are 75% again.
  think(u) {
    const R = this.road, L = LEASH, base = u.bd, melee = !u.heal && u.range <= 1.5;
    if (!u.pal) { if (!u.rest && u.hp < u.max * .3) { u.rest = 1; if (this.t - (this.fbAt || -9) > 3) { this.fbAt = this.t; this.ev.push({ k: 'say', x: u.x, y: u.y, txt: 'Fall back!', c: '#b0ffb0' }); } } else if (u.rest && u.hp >= u.max * .75) u.rest = 0; }
    let hd = base, side = u.off;
    if (u.rest) { hd = base + 2.5; side = u.off + (u.off < 0 ? -.9 : .9); }
    else if (u.heal) {
      let w = null, low = .92; for (const c of this.crew) if (c !== u && !c.dead && c.post === null && c.hp / c.max < low && Math.hypot(c.x - u.x, c.y - u.y) < 7) { low = c.hp / c.max; w = c; }
      if (w) hd = nearestOnRoad(R, w.x, w.y)[0] + .9;
    } else {
      let t = null; for (const c of this.ducks) if (!c.dead && !c.gold && (!c.fly || u.fly || u.range > 1.5) && c.d > base - L - 1.5 && c.d < base + L && (!t || c.d > t.d)) t = c;
      if (t) hd = t.d + (melee ? 0 : 1.5);
    }
    hd = Math.max(.5, Math.min(R.total - .5, Math.max(base - L, Math.min(base + L + (u.rest ? 3 : 0), hd))));
    const [x, y, dx, dy] = at(R, hd); u.hx = x - dy * side; u.hy = y + dx * side;
  }
  go(u, x, y) { const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy), v = u.spd * (u.hero ? 1.9 : 1) * DT; const k = Math.min(1, v / Math.max(d, .001)); u.x += dx * k; u.y += dy * k; u.walk += v * 6; }
  tower(b) {
    if (b.flash > 0) b.flash -= DT; if (b.jam > 0) { b.jam -= DT; return; } if ((b.cd -= DT) > 0) return;
    const D = b.def, cx = b.x + 1, cy = b.y + 1, can = u => !u.dead && (u.fly ? D.air : D.ground); let f = null, far = -1;
    // shoot whoever is closest to the flag, or the toughest one; paint prefers ducks that aren't slowed yet
    for (const u of this.ducks) if (can(u) && Math.hypot(u.x - cx, u.y - cy) <= D.range) { const v = (b.mode === 'strong' ? u.hp * 10 : 0) + u.d + (D.slow && u.slow <= .3 ? 1e6 : 0); if (v > far) { far = v; f = u; } }
    if (!f) { b.cd = 0; return; }
    b.cd = D.rate / (this.buff > 0 ? 1.5 : 1); b.aim = Math.atan2(f.y - cy, f.x - cx); b.shots++;
    const tt = D.shot === 'bullet' ? .06 : D.shot === 'rocket' ? .5 : .25, show = u => this.fx.push({ k: D.shot, x1: cx, y1: cy, b, x2: u.x, y2: u.y, ttl: tt, max: tt, r: D.splash || 0, c: b.t === 'arc' ? '#8cddff' : undefined }); show(f);
    let hits = [f];
    if (D.splash) hits = this.ducks.filter(u => can(u) && Math.hypot(u.x - f.x, u.y - f.y) < D.splash);
    else if (D.chain) {
      let from = f;
      for (let i = 1; i < D.chain; i++) {
        const next = this.ducks.filter(u => can(u) && !hits.includes(u) && Math.hypot(u.x - from.x, u.y - from.y) <= 3.4).sort((a, c) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(c.x - from.x, c.y - from.y))[0];
        if (!next) break;
        hits.push(next); this.fx.push({ k: 'shot', x1: from.x, y1: from.y, h1: 12, x2: next.x, y2: next.y, ttl: .18, max: .18, c: '#8cddff' }); from = next;
      }
    }
    else if (b.path === 'prism') for (const u of this.ducks.filter(u => u !== f && can(u) && Math.hypot(u.x - f.x, u.y - f.y) < 4).slice(0, 2)) { hits.push(u); show(u); }
    const ice = this.gear.chill && b.shots % 8 === 0 ? this.gear.chill : 0;
    const ball = this.gear.snow && b.shots % 6 === 0, mul = this.hooks.mul.reduce((m, h) => m * h.mul(this, this.has(h.id), b), 1) * (ball ? 1 + this.gear.snow : 1);
    if (ball) { f.slow = Math.max(f.slow, 1.5); this.fx.push({ k: 'splat', x: f.x, y: f.y, r: .8, ttl: .3, max: .3, c: '#ffffff' }); }
    if (this.hooks.shot.length) this.fire('shot', b, f);
    const daze = b.man && b.man.hid === 'twobeard' && b.shots % 4 === 0;
    for (const u of hits) {
      const big = DUCKS[u.type].big;
      if (D.slow) { u.slow = Math.max(u.slow, D.slowT); if (b.path === 'glue') u.glue = D.slowT; }
      if (D.stun && !big) u.stun = Math.max(u.stun, D.stun * .6); if (daze && !u.boss) u.stun = Math.max(u.stun, .9);
      if (ice) u.stun = Math.max(u.stun, u.boss ? ice * .3 : ice);
      if (this.gear.burn) { u.burnD = Math.max(u.burn > 0 ? u.burnD : 0, D.dmg * this.gear.burn / 2); u.burn = 2; }
      if (b.path === 'bass' && !big) { u.d = Math.max(0, u.d - .7); this.place(u); }
      if (D.pull && !u.boss) { u.d = Math.max(0, u.d - D.pull * (big ? .4 : 1)); this.place(u); }
      this.hurt(u, D.dmg * mul * (D.chain && u !== f ? .68 : 1) * versus(b.t, u.type) * (big && b.path === 'big' ? 2.2 : 1), b);
    }
    if (D.shot !== 'bullet' || this.r() < .2) this.sounds.push(b.t === 'arc' ? 'beam' : D.shot);
  }
  hurt(u, d, src) { // src: the turret or crew member that did it
    if (u.dead) return; const man = src && src.man, who = man || (src && src.hero ? src : null);
    const n = d * (u.shield > 0 ? .3 : 1) * (1 - (man && man.hid === 'wheresscuba' ? 0 : Math.max(0, (u.armor || 0) - (src && src.def && src.def.shred || 0)))) * (u.weak > 0 ? 2 : 1) * (u.mark > 0 ? 1.5 : 1) * (u.slow > 0 && this.has('sticky') ? 1.3 : 1);
    if (src && src.pad !== undefined) src.dealt += Math.min(n, u.hp);
    if (who) who.dealt += Math.min(n, u.hp); u.hp -= n; u.hit = .12;
    if (u.hp > 0) return;
    u.dead = true; u.hit = .4;
    this.fx.push({ k: 'poof', x: u.x, y: u.y, ttl: .4, max: .4, c: u.side === 'duck' ? '#fff' : '#ffd0a0' }); this.sounds.push(u.side === 'duck' ? 'quack' : 'oof');
    if (u.side === 'duck') {
      this.kills++; const v = u.gold ? 0 : VALUE[u.type]; this.rage = Math.min(this.rageMax, this.rage + (u.boss ? VALUE.boss : v));
      let c = u.gold ? 60 + this.level * 8 : u.boss ? 60 : 4 + v * 3;
      c *= (1 + .3 * this.has('bounty')) * (src && src.hero ? 1.5 : man && man.hid === 'thrillhouse' ? 2 : 1); // a champion's own bonk pays half again
      if (u.mx === 'freeze') for (let i = 0; i < 4; i++) this.join('waddler', u.d - i * .6).snow = 1;
      if (this.gear.pop) for (const o of this.ducks) if (!o.dead && !o.gold && Math.hypot(o.x - u.x, o.y - u.y) < 1.6) this.hb.q.push([o, Math.min(u.max, 900 * this.mul) * this.gear.pop / this.mul]);
      this.fire('kill', u);
      c = Math.round(c) + (src && src.path === 'golden' ? 6 : 0); this.coins += c; this.ev.push({ k: 'coin', x: u.x, y: u.y, n: c, gold: u.gold });
    } else if (u.hero) { u.down = 15; this.ev.push({ k: 'down', x: u.x, y: u.y, id: u.hid }); } else if (!u.pal) this.lost[u.type] = (this.lost[u.type] || 0) + 1;
  }
}
