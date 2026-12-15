// Hold the Line: the tower defense sim. Waves walk a road to your flag; you build on the pads beside it.
// Your garrison blocks the road, your champion stands where you tell them, and turrets from your Yard
// hit harder here. No DOM, fixed step, seeded: the same inputs give the same siege.
import { B, U, DUCKS, HEROES, HERO_STATS, GRID, unitMul, heroMul } from './data.js';
import { rng } from './rng.js';

export const DT = 1 / 30, MAXT = 4, FLAG = 10;
// Costs are Rage Coins, earned by bonking ducks. hall: Rage Hall level that unlocks the turret.
export const TOWERS = {
  gerald: { cost: 60, hall: 1, dmg: 1.15, range: 1.1, hint: 'Fast. Air and ground' },
  paint:  { cost: 70, hall: 1, dmg: 1.3, range: 1.1, hint: 'Slows ducks' },
  clap:   { cost: 110, hall: 2, dmg: 1.05, range: 1, hint: 'Hits a crowd' },
  flak:   { cost: 90, hall: 2, dmg: 1.25, range: 1.1, hint: 'Flyers only. Bursts on flocks' },
  laser:  { cost: 130, hall: 3, dmg: 1.35, range: 1.35, hint: 'Long shot' },
};
export const TOWER_ORDER = Object.keys(TOWERS);
export const upCost = (t, lv) => Math.round(TOWERS[t].cost * (.7 + .45 * lv) / 5) * 5;
const VALUE = { waddler: 1, gunner: 2, drake: 3, tosser: 3, honker: 4, knight: 6, boss: 12 };
export const isBossLevel = L => L % 5 === 0; // every fifth level ends with a big one
// Roads run from the back corner to the front one and stay near the middle (x - y within 9), so the whole
// fight fits a tall phone screen with big pads. Rows that double back are 4 apart: pads fit between them.
const ROADS = [
  [[5, 0], [5, 7], [14, 7], [14, 11], [7, 11], [7, 15], [21, 15], [21, 22]],
  [[3, 0], [3, 9], [16, 9], [16, 13], [9, 13], [9, 17], [20, 17], [20, 22]],
  [[0, 3], [9, 3], [9, 7], [4, 7], [4, 12], [18, 12], [18, 16], [11, 16], [11, 20], [21, 20]],
];

export function makeRoad(seed) {
  const r = rng(seed); r(); r();
  const flip = r() < .5, pts = ROADS[Math.floor(r() * ROADS.length)].map(([x, y]) => flip ? [y, x] : [x, y]);
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const road = { pts, len, total: len[len.length - 1], tiles: [], pads: [] };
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
export const waveCount = level => Math.min(10, 5 + Math.floor(level / 3));
export function makeWave(level, n, seed) {
  const r = rng(seed * 31 + n * 977 + 5), kinds = ['waddler']; r(); r();
  if (n >= 1) kinds.push('gunner'); if (level + n >= 4) kinds.push('honker'); if (level + n >= 5) kinds.push('drake'); if (level + n >= 7) kinds.push('tosser'); if (level + n >= 10) kinds.push('knight');
  const last = n === waveCount(level) - 1, main = kinds[Math.floor(r() * kinds.length)], out = [];
  let pow = (5 + level * 1.15) * (1 + .36 * n) * (last ? 1.25 : 1);
  while (pow > 0) { const t = r() < .55 ? main : kinds[Math.floor(r() * kinds.length)]; out.push(t); pow -= VALUE[t]; }
  if (last && isBossLevel(level)) out.splice(Math.floor(out.length / 2), 0, 'boss');
  return out;
}

export class Siege {
  // o: { level, seed, hall, yard: { turret: level }, hero, heroLv, lawn, garrison, levels }
  constructor(o) {
    Object.assign(this, { level: 1, seed: 1, hall: 1, yard: {}, levels: {}, lawn: 1, heroLv: 1 }, o);
    this.r = rng(this.seed + 7); this.road = makeRoad(this.seed); this.t = 0;
    this.pads = this.road.pads.map((p, i) => ({ ...p, i, b: null }));
    this.coins = 160 + this.hall * 10 + this.level * 12; this.lives = FLAG; this.wave = 0; this.waves = waveCount(this.level);
    this.queue = []; this.gap = 0; this.rest = 0; this.started = false;
    this.ducks = []; this.crew = []; this.fx = []; this.sounds = []; this.ev = []; this.kills = 0; this.lost = {}; this.over = false; this.win = false;
    this.mul = 1 + .085 * (this.level - 1); this.cd = 0; this.buff = 0;
    const spot = this.road.total * .62; let i = 0;
    for (const k in this.garrison || {}) for (let n = 0; n < this.garrison[k]; n++, i++) if (i < 24) this.crew.push(this.mkCrew(k, spot + (i % 8) * .9 - 3, (i % 3 - 1) * .55));
    this.hero = this.mkCrew('hero', this.road.total * .75, 0); this.crew.push(this.hero);
  }
  mkCrew(type, d, off) {
    const hero = type === 'hero', u = hero ? { ...HERO_STATS, range: Math.max(1, HEROES[this.heroId].range) } : U[type];
    const m = hero ? (1 + .08 * (this.lawn - 1)) * heroMul(this.heroLv) : (1 + .06 * (this.lawn - 1)) * unitMul(this.levels[type]) * 1.6; // dug in
    const [x, y, dx, dy] = at(this.road, d), px = x - dy * off, py = y + dx * off;
    return { type, side: 'crew', hero, x: px, y: py, hx: px, hy: py, hp: u.hp * m, max: u.hp * m, dmg: u.dmg * m, heal: (u.heal || 0) * m, rate: u.rate, range: u.range, splash: u.splash || 0, spd: u.spd, fly: !!u.fly, cd: 0, ox: this.r() - .5, walk: 0, hit: 0, dead: false, down: 0, shield: 0 };
  }
  towerDef(b) { const D = B[b.t].def, T = TOWERS[b.t], up = 1 + .08 * ((this.yard[b.t] || 1) - 1); return { ...D, dmg: D.dmg(1) * T.dmg * (1 + .75 * (b.tl - 1)) * up, range: D.range * T.range * (1 + .08 * (b.tl - 1)) }; }
  build(i, t) {
    const p = this.pads[i], T = TOWERS[t];
    if (!p || p.b || this.hall < T.hall || this.coins < T.cost) return false;
    this.coins -= T.cost; p.b = { t, tl: 1, lv: 1, x: p.x, y: p.y, s: 2, spent: T.cost, cd: 0, aim: null, flash: 0, pad: i }; p.b.def = this.towerDef(p.b); this.sounds.push('build'); return true;
  }
  upgrade(i) { const b = this.pads[i] && this.pads[i].b; if (!b || b.tl >= MAXT) return false; const c = upCost(b.t, b.tl); if (this.coins < c) return false; this.coins -= c; b.spent += c; b.tl++; b.lv = [0, 1, 3, 5, 6][b.tl]; b.def = this.towerDef(b); b.flash = .2; this.sounds.push('build'); return true; }
  sell(i) { const p = this.pads[i]; if (!p || !p.b) return false; this.coins += Math.round(p.b.spent * .7); p.b = null; this.sounds.push('coins'); return true; }
  moveHero(x, y) { const [d, off] = nearestOnRoad(this.road, x, y); if (off > 2.2) return false; const [hx, hy] = at(this.road, d); this.hero.hx = hx; this.hero.hy = hy; return true; }
  call() { // start the next wave now; calling early pays a little
    if (this.over || this.queue.length || this.wave >= this.waves) return false;
    if (this.started && this.rest > 0) this.coins += Math.round(this.rest * 2);
    this.started = true; this.queue = makeWave(this.level, this.wave, this.seed); this.wave++; this.gap = 0; this.rest = 0; this.sounds.push('alarm'); this.ev.push({ k: 'wave', n: this.wave }); return true;
  }
  power() {
    const h = this.hero; if (h.dead || this.cd > 0 || this.over) return false;
    this.cd = 25; this.sounds.push('power'); this.fx.push({ k: 'ring', x: h.x, y: h.y, r: 5, ttl: .6, max: .6, c: HEROES[this.heroId].color });
    const k = HEROES[this.heroId].power, near = this.ducks.filter(u => !u.dead && Math.hypot(u.x - h.x, u.y - h.y) < 5.5);
    if (k === 'rage') this.buff = 8;
    else if (k === 'clap') for (const u of near) u.stun = 4;
    else if (k === 'hack') for (const u of this.ducks) u.slow = Math.max(u.slow, 7);
    else if (k === 'sweep') for (const u of near) this.hurt(u, 260 * this.mulHero());
    else if (k === 'heal') for (const u of this.crew) { if (!u.dead) { u.hp = u.max; u.shield = 5; } }
    else if (k === 'pals') for (let i = 0; i < 4; i++) { const p = this.mkCrew('hooper', Math.max(1, nearestOnRoad(this.road, h.x, h.y)[0] - 1 + i * .6), (i % 2 - .5)); p.pal = 1; this.crew.push(p); }
    return true;
  }
  mulHero() { return (1 + .1 * (this.lawn - 1)) * heroMul(this.heroLv); }
  step() {
    if (this.over) return;
    this.t += DT; if (this.cd > 0) this.cd -= DT; if (this.buff > 0) this.buff -= DT;
    // waves
    if (this.queue.length) { this.gap -= DT; if (this.gap <= 0) { this.spawn(this.queue.shift()); this.gap = Math.max(.35, .95 - this.wave * .05) * (.7 + this.r() * .6); if (!this.queue.length) this.rest = 14; } }
    else if (this.started && this.wave < this.waves) { this.rest -= DT * (this.ducks.length ? 1 : 2); if (this.rest <= 0) this.call(); }
    for (const p of this.pads) if (p.b) this.tower(p.b);
    for (const u of this.ducks) this.duck(u);
    for (const u of this.crew) this.guard(u);
    this.ducks = this.ducks.filter(u => !u.dead || u.hit > 0); this.crew = this.crew.filter(u => !u.dead || u.hit > 0 || u.hero);
    for (const f of this.fx) f.ttl -= DT; this.fx = this.fx.filter(f => f.ttl > 0);
    if (this.lives <= 0) { this.over = true; this.sounds.push('lose'); }
    else if (this.wave >= this.waves && !this.queue.length && !this.ducks.some(u => !u.dead)) { this.over = true; this.win = true; this.sounds.push('win'); }
  }
  // What is in the next wave: { type: count }
  next() { const o = {}; if (this.wave < this.waves) for (const t of makeWave(this.level, this.wave, this.seed)) o[t] = (o[t] || 0) + 1; return o; }
  get stars() { return !this.win ? 0 : this.lives >= FLAG ? 3 : this.lives >= FLAG * .5 ? 2 : 1; }
  spawn(kind) {
    const boss = kind === 'boss', type = boss ? this.level >= 10 ? 'knight' : 'honker' : kind, hpm = this.mul * (boss ? type === 'knight' ? 5 : 8 : 1);
    const d = DUCKS[type], off = (this.r() - .5) * 1.1;
    this.ducks.push({ type, side: 'duck', d: 0, off, x: 0, y: 0, boss, hp: d.hp * hpm, max: d.hp * hpm, dmg: (boss ? 2 : 1) * d.dmg * (1 + .1 * (this.level - 1)), rate: d.rate, range: d.range, spd: d.spd * (boss ? .45 : .62), fly: !!d.fly, armor: d.armor || 0, cd: 0, slow: 0, stun: 0, foe: null, ox: this.r() - .5, walk: 0, hit: 0, dead: false });
    this.place(this.ducks[this.ducks.length - 1]);
  }
  place(u) { const [x, y, dx, dy] = at(this.road, u.d); u.x = x - dy * u.off; u.y = y + dx * u.off; }
  duck(u) {
    if (u.dead) { u.hit -= DT; return; }
    if (u.hit > 0) u.hit -= DT; if (u.cd > 0) u.cd -= DT; if (u.slow > 0) u.slow -= DT;
    if (u.stun > 0) { u.stun -= DT; return; }
    if (!u.fly) {
      let f = null, bd = Math.max(1.1, u.range);
      for (const c of this.crew) if (!c.dead && !c.fly) { const q = Math.hypot(c.x - u.x, c.y - u.y); if (q < bd) { bd = q; f = c; } }
      if (f) {
        if (u.cd <= 0) { u.cd = u.rate; if (u.range > 1.5) this.fx.push({ k: 'shot', x1: u.x, y1: u.y, h1: 14, x2: f.x, y2: f.y, ttl: .12, max: .12, c: '#ffb070' }); this.hurt(f, u.dmg); }
        return;
      }
    }
    const v = u.spd * (u.slow > 0 ? .5 : 1) * DT; u.d += v; u.walk += v * 7; this.place(u);
    if (u.d >= this.road.total) { u.dead = true; u.hit = 0; this.lives -= u.boss ? 6 : DUCKS[u.type].big ? 2 : 1; this.lives = Math.max(0, this.lives); this.sounds.push('honk'); this.ev.push({ k: 'leak', x: u.x, y: u.y }); }
  }
  guard(u) {
    if (u.dead) { if (u.hit > 0) u.hit -= DT; if (u.hero && (u.down -= DT) <= 0) { u.dead = false; u.hp = u.max; u.hit = 0; } return; }
    if (u.hit > 0) u.hit -= DT; if (u.cd > 0) u.cd -= DT; if (u.shield > 0) u.shield -= DT;
    if (u.heal) { if (u.cd <= 0) for (const c of this.crew) if (!c.dead && c.hp < c.max && Math.hypot(c.x - u.x, c.y - u.y) < u.range) { c.hp = Math.min(c.max, c.hp + u.heal); u.cd = u.rate; } if (u.cd === u.rate) this.fx.push({ k: 'heal', x: u.x, y: u.y, r: u.range, ttl: .5, max: .5 }); }
    else {
      let f = null, bd = Math.max(2.2, u.range + .4), moving = u.hero && Math.hypot(u.hx - u.x, u.hy - u.y) > 1.5;
      if (!moving) for (const c of this.ducks) if (!c.dead && (!c.fly || u.fly || u.range > 1.5 || u.hero)) { const q = Math.hypot(c.x - u.hx, c.y - u.hy); if (q < bd) { bd = q; f = c; } }
      if (f) {
        const q = Math.hypot(f.x - u.x, f.y - u.y);
        if (q > u.range + .2) return this.go(u, f.x, f.y);
        if (u.cd <= 0) {
          u.cd = u.rate; const dmg = u.dmg * (this.buff > 0 ? 2 : 1), lob = u.splash && u.range > 1.5;
          if (u.range > 1.5) this.fx.push({ k: lob ? 'lob' : 'shot', x1: u.x, y1: u.y, h1: 14, x2: f.x, y2: f.y, ttl: lob ? .35 : .12, max: lob ? .35 : .12, c: '#fff3a0' }); else this.fx.push({ k: 'spark', x: f.x, y: f.y, ttl: .15, max: .15 });
          if (u.splash) { for (const c of this.ducks) if (!c.dead && Math.hypot(c.x - f.x, c.y - f.y) < u.splash) this.hurt(c, dmg); } else this.hurt(f, dmg);
        }
        return;
      }
    }
    if (Math.hypot(u.hx - u.x, u.hy - u.y) > .1) this.go(u, u.hx, u.hy);
  }
  go(u, x, y) { const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy), v = u.spd * (u.hero ? 1.6 : 1) * DT; const k = Math.min(1, v / Math.max(d, .001)); u.x += dx * k; u.y += dy * k; u.walk += v * 6; }
  tower(b) {
    if (b.flash > 0) b.flash -= DT; if ((b.cd -= DT) > 0) return;
    const D = b.def, cx = b.x + 1, cy = b.y + 1; let f = null, far = -1;
    // shoot whoever is closest to the flag; paint prefers ducks that aren't slowed yet
    for (const u of this.ducks) if (!u.dead && (u.fly ? D.air : D.ground) && Math.hypot(u.x - cx, u.y - cy) <= D.range) { const v = u.d + (D.slow && u.slow <= .3 ? 100 : 0); if (v > far) { far = v; f = u; } }
    if (!f) { b.cd = 0; return; }
    b.cd = D.rate; b.aim = Math.atan2(f.y - cy, f.x - cx);
    const tt = D.shot === 'bullet' ? .06 : D.shot === 'rocket' ? .5 : .25; this.fx.push({ k: D.shot, x1: cx, y1: cy, b, x2: f.x, y2: f.y, ttl: tt, max: tt, r: D.splash || 0 });
    const dmg = D.dmg * (this.buff > 0 ? 1.5 : 1);
    for (const u of D.splash ? this.ducks.filter(u => !u.dead && (u.fly ? D.air : D.ground) && Math.hypot(u.x - f.x, u.y - f.y) < D.splash) : [f]) { if (D.slow) u.slow = D.slowT; if (D.stun && !DUCKS[u.type].big) u.stun = Math.max(u.stun, D.stun * .6); this.hurt(u, dmg); }
    if (D.shot !== 'bullet' || this.r() < .2) this.sounds.push(D.shot);
  }
  hurt(u, d) {
    if (u.dead) return;
    u.hp -= d * (u.shield > 0 ? .3 : 1) * (1 - (u.armor || 0)); u.hit = .12;
    if (u.hp > 0) return;
    u.dead = true; u.hit = .4;
    this.fx.push({ k: 'poof', x: u.x, y: u.y, ttl: .4, max: .4, c: u.side === 'duck' ? '#fff' : '#ffd0a0' }); this.sounds.push(u.side === 'duck' ? 'quack' : 'oof');
    if (u.side === 'duck') { this.kills++; const c = u.boss ? 60 : 4 + VALUE[u.type] * 3; this.coins += c; this.ev.push({ k: 'coin', x: u.x, y: u.y, n: c }); }
    else if (u.hero) u.down = 15; else if (!u.pal) this.lost[u.type] = (this.lost[u.type] || 0) + 1;
  }
}
