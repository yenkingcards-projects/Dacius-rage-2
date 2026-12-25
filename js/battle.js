// The battle sim, shared by raids (your crew vs a duck base), duck raids (ducks vs your Yard) and
// field fights (your crew vs a duck war party on open ground).
// Fixed time step, seeded random, no DOM: the same inputs always give the same fight.
// Positions are in tiles. Buildings: { x, y } is the top-left tile, s is the size.
// Speed notes: units live in a grid of 1-tile buckets rebuilt each step, so "who is near me" only
// looks at nearby cells; building lists are cached until something falls; paths are Dijkstra
// fields on typed arrays, cached per target until a building falls; nothing is allocated per step.
import { GRID, B, U, DUCKS, HEROES, HERO_STATS, RAID_TIME, POWER_CD, unitMul, heroMul, boostsFor } from './data.js';
import { rng } from './rng.js';

export const DT = 1 / 30;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DL = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];
const MAXU = 512;

export function rectDist(px, py, b) {
  const dx = Math.max(b.x - px, 0, px - (b.x + b.s)), dy = Math.max(b.y - py, 0, py - (b.y + b.s));
  return Math.sqrt(dx * dx + dy * dy);
}
const isRes = b => b.kind === 'prod' || b.kind === 'store' || b.kind === 'core';

export class Battle {
  // o: { layout, army: { type: n }, hero, lawn, levels: { type: lv }, mode: 'raid'|'defend'|'field', seed,
  //      waves, guards, duckMul, limit, gear: relic sums for the defending Yard, heroX: champion gear and relics }
  constructor(o) {
    this.r = rng(o.seed || 1);
    const N = this.N = o.size || GRID, NN = N * N;
    this.mode = o.mode || 'raid';
    this.t = 0; this.limit = o.limit || RAID_TIME;
    this.bs = (o.layout || []).filter(e => B[e.t].kind !== 'deco').map((e, i) => {
      const d = B[e.t], gm = o.gild ? o.gild(e.t) : 1, hp = Math.round(d.hp(e.lv) * gm); // gm: gilding, your own Yard only
      return { i, t: e.t, lv: e.lv, x: e.x, y: e.y, s: d.size, hp, max: hp, kind: d.kind,
        def: d.def && !(e.t === 'hall' && this.mode !== 'defend') ? { ...d.def, dmg: d.def.dmg(e.lv) * gm } : null, cd: 0, shots: 0, mend: 0, stun: 0, off: 0, loot: e.loot || null, dead: false, aim: null, flash: 0 };
    });
    this.gear = this.mode === 'defend' ? o.gear || null : null; this.heroX = o.heroX || 1;
    this.boosters = this.bs.filter(b => b.kind === 'boost').length;
    for (const b of this.bs) if (b.def) b.base = { ...b.def };
    this.tune();
    this.grid = new Int16Array(NN).fill(-1);
    for (const b of this.bs) for (let j = 0; j < b.s; j++) for (let i = 0; i < b.s; i++) this.grid[(b.y + j) * N + b.x + i] = b.i;
    this.counted = this.bs.filter(b => b.kind !== 'wall');
    this.down = 0;
    this.core = this.bs.find(b => b.t === 'hall' || b.t === 'throne');
    this.mask = new Uint8Array(NN);
    if (this.mode === 'field') { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (i + j < N + 4) this.mask[j * N + i] = 1; }
    for (const b of this.bs) for (let j = b.y - 1; j <= b.y + b.s; j++) for (let i = b.x - 1; i <= b.x + b.s; i++)
      if (i >= 0 && j >= 0 && i < N && j < N) this.mask[j * N + i] = 1;
    this.units = []; this.army = { ...(o.army || {}) };
    this.heroId = o.hero || null; this.heroLeft = this.heroId ? 1 : 0; this.heroUnit = null;
    this.gildU = o.gildU || null;
    this.lawn = o.lawn || 1; this.duckMul = o.duckMul || 1; this.levels = o.levels || {}; this.heroLv = o.heroLv || 1; this.crewMul = o.crewMul || 1; // crewMul: land you have surrounded is easier to take
    this.waves = (o.waves || []).slice().sort((a, b) => a.at - b.at);
    this.ducksTotal = this.waves.length;
    this.ver = 0; this.listVer = -1; this.fields = new Map(); this.fieldVer = 0;
    this.live = []; this.liveDef = []; this.liveRes = []; this.walls = [];
    this.fx = []; this.loot = { planks: 0, bolts: 0, snacks: 0 };
    this.over = false; this.stars = 0; this.pct = 0; this.kills = 0; this.lost = {}; this.lostHouse = 0; this.sentHouse = 0;
    this.powerCd = 0; this.buff = 0; this.focus = null; this.used = {};
    this.alive = { crew: 0, duck: 0 };
    this.sounds = []; this.ev = [];
    // unit buckets
    this.head = new Int32Array(NN); this.next = new Int32Array(MAXU);
    // Dijkstra scratch, shared by every field build
    this.hk = new Float32Array(NN * 8); this.hv = new Int32Array(NN * 8);
    for (const g of o.guards || []) { const u = this.mk(g.type, g.x, g.y, 'duck'); u.post = [g.x, g.y]; u.aggro = 4.2; this.add(u); this.ducksTotal++; }
  }

  // Turret numbers with boosters and relics worked in. Runs again when something falls, so knocking over an
  // Amp Stack weakens the turrets around it.
  tune() {
    const G = this.gear;
    if (!this.boosters && !G) return;
    for (const b of this.bs) {
      if (b.dead || b.kind === 'wall') continue;
      const k = boostsFor(this.bs, b); b.mend = this.mode === 'defend' ? k.mend : 0;
      if (b.base) { b.def.dmg = b.base.dmg * (1 + k.dmg) * (1 + (G ? G.dmg : 0)); b.def.rate = b.base.rate / (1 + k.rate) / (1 + (G ? G.rate : 0)); b.def.range = b.base.range * (1 + (G ? G.range : 0)); b.def.burn = G ? G.burn : 0; b.def.chill = G ? G.chill : 0; }
    }
  }
  add(u) { if (this.units.length >= this.next.length) { const next = new Int32Array(this.next.length * 2); next.set(this.next); this.next = next; } if (this.mode === 'field') { u.hunt = true; u.aggro = 99; } this.units.push(u); this.alive[u.side]++; }

  canDeploy(x, y) {
    const N = this.N;
    if (this.mode === 'defend' || this.over) return false;
    const i = Math.floor(x), j = Math.floor(y);
    return i >= 0 && j >= 0 && i < N && j < N && !this.mask[j * N + i];
  }
  left() { let n = this.heroLeft; for (const k in this.army) n += this.army[k]; return n; }

  deploy(type, x, y) {
    if (!this.canDeploy(x, y)) return false;
    if (type === 'hero') {
      if (!this.heroLeft) return false;
      this.heroLeft = 0; this.heroUnit = this.mk('hero', x, y, 'crew'); this.add(this.heroUnit);
    } else {
      if (!(this.army[type] > 0)) return false;
      this.army[type]--; this.used[type] = (this.used[type] || 0) + 1; this.sentHouse += U[type].house; this.add(this.mk(type, x, y, 'crew'));
    }
    this.sounds.push('drop');
    return true;
  }

  mk(type, x, y, side) {
    const r = this.r;
    let d, m = 1;
    if (type === 'hero') { const h = HEROES[this.heroId]; d = { ...HERO_STATS, range: h.range }; m = (1 + .08 * (this.lawn - 1)) * heroMul(this.heroLv) * this.crewMul * this.heroX; }
    else if (side === 'crew') { d = U[type]; m = (1 + .06 * (this.lawn - 1)) * unitMul(this.levels[type]) * this.crewMul * (this.gildU ? this.gildU(type) : 1); }
    else { d = DUCKS[type]; m = this.duckMul; }
    return { type, side, x, y, hp: d.hp * m, max: d.hp * m, dmg: d.dmg * m, heal: (d.heal || 0) * m, rate: d.rate, range: d.range, spd: d.spd,
      fly: !!d.fly, wall: d.wall || 1, pref: d.pref || null, boom: d.boom || 0, splash: d.splash || 0, resX: d.resX || 1, armor: d.armor || 0,
      cd: 0, tgt: null, foe: null, slow: 0, stun: 0, burn: 0, burnD: 0, shield: 0, post: null, aggro: 0, hunt: false,
      ox: (r() - .5) * .5, oy: (r() - .5) * .5, dead: false, hero: type === 'hero', face: 1, walk: 0, hit: 0, look: 0 };
  }

  power() {
    const h = this.heroUnit;
    if (!h || h.dead || this.powerCd > 0 || this.over) return false;
    this.powerCd = POWER_CD;
    const kind = HEROES[this.heroId].power;
    this.fx.push({ k: 'ring', x: h.x, y: h.y, r: 4, ttl: .6, max: .6, c: HEROES[this.heroId].color });
    this.sounds.push('power');
    if (kind === 'rage') this.buff = 8;
    else if (kind === 'clap') {
      for (const b of this.bs) if (b.def && !b.dead && rectDist(h.x, h.y, b) < 4.5) b.stun = 4;
      for (const u of this.units) if (!u.dead && u.side === 'duck' && Math.hypot(u.x - h.x, u.y - h.y) < 4.5) u.stun = 3;
    }
    else if (kind === 'hack') {
      const defs = this.bs.filter(b => b.def && !b.dead).sort((a, b) => b.def.dmg / b.def.rate - a.def.dmg / a.def.rate);
      for (const b of defs.slice(0, 3)) b.off = 6;
      for (const u of this.units) if (!u.dead && u.side === 'duck' && Math.hypot(u.x - h.x, u.y - h.y) < 5) u.stun = 2.5;
    }
    else if (kind === 'sweep') {
      const dmg = 320 * (1 + .1 * (this.lawn - 1)) * this.crewMul;
      for (const b of this.bs) if (!b.dead && rectDist(h.x, h.y, b) < 3.5) this.hit(b, dmg);
      for (const u of this.units) if (!u.dead && u.side === 'duck' && Math.hypot(u.x - h.x, u.y - h.y) < 3.5) this.hurt(u, dmg * .6, null);
    }
    else if (kind === 'pals') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const u = this.mk('hooper', h.x + Math.cos(a) * .6, h.y + Math.sin(a) * .6, 'crew'); u.pal = 1; this.add(u); } }
    else if (kind === 'heal') { for (const u of this.units) if (u.side === 'crew' && !u.dead) { u.hp = Math.min(u.max, u.hp + u.max * .6); u.shield = 4; } }
    return true;
  }

  setFocus(b) { if (this.mode === 'raid' && b && !b.dead && b.kind !== 'wall') { this.focus = b; this.sounds.push('rally'); } }

  step() {
    if (this.over) return;
    this.t += DT;
    if (this.buff > 0) this.buff -= DT;
    if (this.powerCd > 0) this.powerCd -= DT;
    while (this.waves.length && this.waves[0].at <= this.t) {
      const w = this.waves.shift(), u = this.mk(w.type, w.x, w.y, 'duck');
      if (this.mode === 'field') { u.hunt = true; u.aggro = 99; }
      this.add(u);
    }
    if (this.listVer !== this.ver) this.lists();
    this.bucket();
    for (let i = 0; i < this.bs.length; i++) { const b = this.bs[i]; if (b.flash > 0) b.flash -= DT; if (b.mend && !b.dead && b.hp < b.max) b.hp = Math.min(b.max, b.hp + b.max * b.mend * DT); if (b.def && !b.dead) this.upDef(b); }
    const us = this.units;
    for (let i = 0; i < us.length; i++) { if (us[i].dead) us[i].hit -= DT; else this.upUnit(us[i]); }
    this.spread();
    // bonked units fade for a moment, then leave the field
    { let w = 0; for (let i = 0; i < us.length; i++) { const u = us[i]; if (!u.dead || u.hit > 0) us[w++] = u; } us.length = w; }
    const fx = this.fx; let w = 0;
    for (let i = 0; i < fx.length; i++) { const f = fx[i]; f.ttl -= DT; if (f.ttl > 0) fx[w++] = f; }
    fx.length = w;
    this.check();
  }

  // Cached building lists; rebuilt only after something falls.
  lists() {
    if (this.ver && this.boosters) this.tune();
    this.listVer = this.ver;
    this.live.length = 0; this.liveDef.length = 0; this.liveRes.length = 0; this.walls.length = 0;
    for (const b of this.bs) {
      if (b.dead) continue;
      if (b.kind === 'wall') { this.walls.push(b); continue; }
      this.live.push(b);
      if (b.def) this.liveDef.push(b);
      if (isRes(b)) this.liveRes.push(b);
    }
  }

  // Put every living unit in a 1-tile bucket (linked lists in typed arrays).
  bucket() {
    const N = this.N;
    this.head.fill(-1);
    const us = this.units, n = Math.min(us.length, this.next.length);
    for (let k = 0; k < n; k++) {
      const u = us[k]; if (u.dead) continue;
      const i = Math.max(0, Math.min(N - 1, u.x | 0)), j = Math.max(0, Math.min(N - 1, u.y | 0)), c = j * N + i;
      this.next[k] = this.head[c]; this.head[c] = k;
    }
  }

  // Nearest living unit within rad of (x, y). side: which side to look for. air/ground: what may be hit.
  nearest(x, y, rad, side, air = 1, ground = 1) {
    const N = this.N;
    const i0 = Math.max(0, (x - rad) | 0), i1 = Math.min(N - 1, (x + rad) | 0), j0 = Math.max(0, (y - rad) | 0), j1 = Math.min(N - 1, (y + rad) | 0);
    let best = null, bd = rad * rad;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      for (let k = this.head[j * N + i]; k >= 0; k = this.next[k]) {
        const u = this.units[k];
        if (u.dead || u.side !== side || (u.fly ? !air : !ground)) continue;
        const dx = u.x - x, dy = u.y - y, d = dx * dx + dy * dy;
        if (d <= bd) { bd = d; best = u; }
      }
    }
    return best;
  }
  // Call f on every living unit of a side within rad.
  around(x, y, rad, side, f, air = 1, ground = 1) {
    const N = this.N;
    const i0 = Math.max(0, (x - rad) | 0), i1 = Math.min(N - 1, (x + rad) | 0), j0 = Math.max(0, (y - rad) | 0), j1 = Math.min(N - 1, (y + rad) | 0), r2 = rad * rad;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      for (let k = this.head[j * N + i]; k >= 0; k = this.next[k]) {
        const u = this.units[k];
        if (u.dead || u.side !== side || (u.fly ? !air : !ground)) continue;
        const dx = u.x - x, dy = u.y - y;
        if (dx * dx + dy * dy <= r2) f(u);
      }
    }
  }

  // Keep walkers from stacking on one spot (only neighbours in the same and next cells).
  spread() {
    const N = this.N;
    const us = this.units, n = Math.min(us.length, this.next.length);
    for (let k = 0; k < n; k++) {
      const a = us[k]; if (a.dead || a.fly) continue;
      const ci = Math.max(0, Math.min(N - 1, a.x | 0)), cj = Math.max(0, Math.min(N - 1, a.y | 0));
      for (let j = Math.max(0, cj - 1); j <= Math.min(N - 1, cj + 1); j++) for (let i = Math.max(0, ci - 1); i <= Math.min(N - 1, ci + 1); i++) {
        for (let m = this.head[j * N + i]; m >= 0; m = this.next[m]) {
          if (m <= k) continue;
          const b = us[m]; if (b.dead || b.fly || b.side !== a.side) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
          if (d2 < .16 && d2 > 1e-6) { const d = Math.sqrt(d2), p = (.4 - d) * .2 / d; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; }
        }
      }
    }
  }

  check() {
    const was = this.stars;
    if (this.mode === 'field') {
      const tot = Math.max(1, this.ducksTotal);
      this.pct = Math.min(1, this.kills / tot);
      this.stars = (this.pct >= .5 ? 1 : 0) + (this.pct >= 1 ? 1 : 0) + (this.pct >= 1 && this.lostHouse * 2 <= Math.max(1, this.sentHouse) ? 1 : 0);
    } else {
      this.pct = this.down / Math.max(1, this.counted.length);
      this.stars = (this.pct >= .5 ? 1 : 0) + (this.core && this.core.dead ? 1 : 0) + (this.pct >= 1 ? 1 : 0);
    }
    if (this.stars > was) { this.ev.push({ k: 'star', n: this.stars }); this.sounds.push('star'); }
    const mineAlive = this.mode === 'defend' ? this.alive.duck > 0 : this.alive.crew > 0;
    const more = this.mode === 'defend' ? this.waves.length > 0 : this.left() > 0;
    if (this.t >= this.limit || this.pct >= 1 || (!mineAlive && !more && (this.mode === 'defend' || this.t > 1))) this.end();
  }
  // Play the rest out at once (the Skip button).
  finish() { for (let n = 0; !this.over && n < 30 * 400; n++) this.step(); this.sounds.length = 0; this.ev.length = 0; }
  end() { if (!this.over) { this.over = true; this.sounds.push(this.stars ? 'win' : 'lose'); } }

  pick(u) {
    if (u.pref === 'wall' && this.walls.length) {
      const c = this.core && !this.core.dead ? this.core : null;
      let best = null, bd = 1e9;
      for (const b of this.walls) {
        if (b.dead) continue;
        const d = rectDist(u.x, u.y, b) + (c ? .6 * rectDist(b.x + .5, b.y + .5, c) : 0);
        if (d < bd) { bd = d; best = b; }
      }
      if (best) return best;
    }
    let list = this.live;
    if (u.pref === 'def' && this.liveDef.length) list = this.liveDef;
    else if (u.pref === 'res' && this.liveRes.length) list = this.liveRes;
    let best = null, bd = 1e9;
    for (let i = 0; i < list.length; i++) { const b = list[i]; if (b.dead) continue; const d = rectDist(u.x, u.y, b); if (d < bd) { bd = d; best = b; } }
    return best;
  }

  // Distance field toward building b. Other buildings block; fences cost extra (less for wall breakers).
  field(b, breaker) {
    const N = this.N, NN = N * N;
    if (this.fieldVer !== this.ver) { this.fields.clear(); this.fieldVer = this.ver; }
    const key = b.i * 2 + (breaker ? 1 : 0);
    let f = this.fields.get(key);
    if (f) return f;
    f = new Float32Array(NN).fill(Infinity);
    const fenceCost = breaker ? 2 : 7, grid = this.grid, bs = this.bs;
    const w = n => { const bi = grid[n]; if (bi < 0) return 1; const o = bs[bi]; if (o.dead || o === b) return 1; return o.kind === 'wall' ? fenceCost : Infinity; };
    const walk = n => { const bi = grid[n]; return bi < 0 || bs[bi].dead || bs[bi] === b; };
    // binary heap on typed arrays
    const hk = this.hk, hv = this.hv; let hn = 0;
    const push = (n, d) => { let k = hn++; while (k) { const p = (k - 1) >> 1; if (hk[p] <= d) break; hk[k] = hk[p]; hv[k] = hv[p]; k = p; } hk[k] = d; hv[k] = n; };
    for (let j = b.y; j < b.y + b.s; j++) for (let i = b.x; i < b.x + b.s; i++) { f[j * N + i] = 0; push(j * N + i, 0); }
    while (hn) {
      const d = hk[0], n = hv[0];
      hn--; if (hn) { const ld = hk[hn], lv = hv[hn]; let k = 0; for (;;) { const l = 2 * k + 1; if (l >= hn) break; const r = l + 1, m = r < hn && hk[r] < hk[l] ? r : l; if (hk[m] >= ld) break; hk[k] = hk[m]; hv[k] = hv[m]; k = m; } hk[k] = ld; hv[k] = lv; }
      if (d > f[n]) continue;
      const cx = n % N, cy = (n / N) | 0, wc = w(n);
      for (let q = 0; q < 8; q++) {
        const x = cx + DX[q], y = cy + DY[q];
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        if (q >= 4 && !(walk(cy * N + x) && walk(y * N + cx))) continue;
        const m = y * N + x, wm = w(m);
        if (wm === Infinity) continue;
        const nd = d + DL[q] * wc;
        if (nd < f[m] && hn < hk.length) { f[m] = nd; push(m, nd); }
      }
    }
    this.fields.set(key, f);
    return f;
  }

  upUnit(u) {
    const N = this.N;
    if (u.hit > 0) u.hit -= DT;
    if (u.shield > 0) u.shield -= DT;
    if (u.slow > 0) u.slow -= DT;
    if (u.cd > 0) u.cd -= DT;
    if (u.burn > 0) { u.burn -= DT; u.hp -= u.burnD * DT; if (u.hp <= 0) { u.hp = .01; return this.hurt(u, 99, null); } }
    if (u.stun > 0) { u.stun -= DT; return; }
    const crew = u.side === 'crew', foeSide = crew ? 'duck' : 'crew';
    const spd = u.spd * (u.slow > 0 ? .5 : 1) * (crew && this.buff > 0 ? 1.5 : 1) * DT;
    if (u.heal) return this.upMedic(u, spd);
    // fighting other units: guards, war parties, and crew that meet them
    if (this.alive[foeSide] > 0 && !u.boom) {
      if (u.foe && (u.foe.dead || (u.look -= DT) <= 0)) u.foe = null;
      if (!u.foe) {
        const rad = u.aggro || (u.range > 1.5 ? u.range + .6 : 1.9);
        u.foe = this.nearest(u.x, u.y, rad, foeSide, u.fly || u.range > 1.5 ? 1 : 0, 1);
        u.look = .4;
      }
      if (u.foe) {
        const f = u.foe, dx = f.x - u.x, dy = f.y - u.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d <= u.range + .25) return this.strike(u, f);
        const k = Math.min(1, spd / Math.max(d, .001)); u.x += dx * k; u.y += dy * k; if (Math.abs(dx) > .01) u.face = dx > 0 ? 1 : -1; u.walk += spd * 6;
        return;
      }
    }
    if (u.post || u.hunt) {
      // guards drift home when nobody is near; hunters stand and wait
      if (u.post) { const dx = u.post[0] - u.x, dy = u.post[1] - u.y, d = Math.hypot(dx, dy); if (d > .3) { const k = Math.min(1, spd * .6 / d); u.x += dx * k; u.y += dy * k; u.walk += spd * 4; } }
      return;
    }
    if (crew && this.focus && !this.focus.dead) u.tgt = this.focus;
    if (!u.tgt || u.tgt.dead) u.tgt = this.pick(u);
    const tg = u.tgt;
    if (!tg) return;
    if (rectDist(u.x, u.y, tg) <= u.range) return this.attack(u, tg);
    let gx, gy;
    if (u.fly) { gx = tg.x + tg.s / 2; gy = tg.y + tg.s / 2; }
    else {
      const f = this.field(tg, u.wall > 1);
      const cx = Math.max(0, Math.min(N - 1, Math.floor(u.x))), cy = Math.max(0, Math.min(N - 1, Math.floor(u.y)));
      let best = -1, bv = f[cy * N + cx];
      for (let q = 0; q < 8; q++) {
        const x = cx + DX[q], y = cy + DY[q];
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        if (q >= 4) { const a = this.grid[cy * N + x], c = this.grid[y * N + cx]; if ((a >= 0 && !this.bs[a].dead) || (c >= 0 && !this.bs[c].dead)) continue; }
        const v = f[y * N + x];
        if (v < bv) { bv = v; best = y * N + x; }
      }
      if (best < 0) { gx = tg.x + tg.s / 2; gy = tg.y + tg.s / 2; }
      else {
        const bi = this.grid[best];
        if (bi >= 0 && !this.bs[bi].dead && this.bs[bi].kind === 'wall') {
          const fe = this.bs[bi];
          // lobbers throw over the fence when the target is in reach
          if (u.range > 1.5 && rectDist(u.x, u.y, tg) <= u.range + .6) return this.attack(u, tg);
          if (rectDist(u.x, u.y, fe) <= Math.max(u.range, .7)) return this.attack(u, fe);
        }
        gx = best % N + .5 + u.ox; gy = ((best / N) | 0) + .5 + u.oy;
      }
    }
    const dx = gx - u.x, dy = gy - u.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > .001) { const k = Math.min(1, spd / d); u.x += dx * k; u.y += dy * k; if (Math.abs(dx) > .01) u.face = dx > 0 ? 1 : -1; }
    u.walk += spd * 6;
  }

  // Snack Medic: stays near the hurt (or the front), heals everyone close.
  upMedic(u, spd) {
    if (!u.tgt || u.tgt.dead || (u.look -= DT) <= 0) {
      u.look = .5; let best = null, bv = 1e9;
      for (const o of this.units) {
        if (o.dead || o.side !== u.side || o.heal) continue;
        const d = Math.hypot(o.x - u.x, o.y - u.y) - (o.hp < o.max ? 4 * (1 - o.hp / o.max) : 0);
        if (d < bv) { bv = d; best = o; }
      }
      u.tgt = best;
    }
    const o = u.tgt;
    if (o) { const dx = o.x - u.x, dy = o.y - u.y, d = Math.hypot(dx, dy); if (d > 1.2) { const k = Math.min(1, spd / d); u.x += dx * k; u.y += dy * k; u.walk += spd * 6; if (Math.abs(dx) > .01) u.face = dx > 0 ? 1 : -1; } }
    if (u.cd > 0) return;
    let any = false;
    this.around(u.x, u.y, u.range, u.side, a => { if (a.hp < a.max && !a.heal) { a.hp = Math.min(a.max, a.hp + u.heal); any = true; } });
    if (any) { u.cd = u.rate; this.fx.push({ k: 'heal', x: u.x, y: u.y, r: u.range, ttl: .5, max: .5 }); }
  }

  // Unit on unit.
  strike(u, f) {
    if (Math.abs(f.x - u.x) > .05) u.face = f.x > u.x ? 1 : -1;
    if (u.cd > 0) return;
    u.cd = u.rate;
    const dmg = u.dmg * (u.side === 'crew' && this.buff > 0 ? 2 : 1);
    const lob = u.splash && u.range > 1.5;
    if (u.range > 1.5) this.fx.push({ k: lob ? 'lob' : 'shot', x1: u.x, y1: u.y, h1: 14, x2: f.x, y2: f.y, ttl: lob ? .35 : .12, max: lob ? .35 : .12, c: u.side === 'crew' ? '#fff3a0' : '#ffb070' });
    else this.fx.push({ k: 'spark', x: f.x, y: f.y, ttl: .15, max: .15 });
    if (u.splash) this.around(f.x, f.y, u.splash, f.side, o => this.hurt(o, dmg, null));
    else this.hurt(f, dmg, null);
  }

  attack(u, b) {
    const cx = b.x + b.s / 2;
    if (Math.abs(cx - u.x) > .05) u.face = cx > u.x ? 1 : -1;
    if (u.cd > 0) return;
    u.cd = u.rate;
    if (u.boom) return this.pop(u);
    const dmg = u.dmg * (u.side === 'crew' && this.buff > 0 ? 2 : 1);
    const px = Math.max(b.x, Math.min(b.x + b.s, u.x)), py = Math.max(b.y, Math.min(b.y + b.s, u.y));
    const lob = u.splash && u.range > 1.5;
    if (u.range > 1.5) this.fx.push({ k: lob ? 'lob' : 'shot', x1: u.x, y1: u.y, h1: 14, x2: px, y2: py, ttl: lob ? .35 : .12, max: lob ? .35 : .12, c: u.side === 'crew' ? '#fff3a0' : '#ffb070' });
    else if (u.splash) this.fx.push({ k: 'splat', x: px, y: py, r: u.splash, ttl: .3, max: .3, c: u.type === 'kite' ? '#e86aa8' : '#6ac8ff' });
    else this.fx.push({ k: 'spark', x: px, y: py, ttl: .15, max: .15 });
    if (u.splash) {
      for (let i = 0; i < this.bs.length; i++) { const o = this.bs[i]; if (!o.dead && rectDist(px, py, o) <= u.splash) this.hit(o, dmg * (o.kind === 'wall' ? u.wall : isRes(o) ? u.resX : 1)); }
    } else this.hit(b, dmg * (b.kind === 'wall' ? u.wall : isRes(b) ? u.resX : 1));
  }

  // Gear Bot: blows up, big damage to fences around it, some to buildings.
  pop(u) {
    for (const b of this.bs) if (!b.dead && rectDist(u.x, u.y, b) <= u.boom) this.hit(b, u.dmg * (b.kind === 'wall' ? u.wall : 1));
    u.hp = 0; u.dead = true; u.hit = .4; this.alive[u.side]--;
    this.lost[u.type] = (this.lost[u.type] || 0) + 1; this.lostHouse += U[u.type] ? U[u.type].house : 0;
    this.fx.push({ k: 'boom', x: u.x, y: u.y, r: u.boom, ttl: .45, max: .45 });
    this.ev.push({ k: 'boom', x: u.x, y: u.y, n: 6 });
    this.sounds.push('boom');
  }

  hit(b, d) {
    if (b.dead) return;
    const done = Math.min(d, b.hp);
    b.hp -= d; b.flash = .1;
    if (b.loot && this.mode === 'raid') for (const k in b.loot) this.loot[k] += b.loot[k] * done / b.max;
    if (b.hp <= 0) {
      b.hp = 0; b.dead = true; this.ver++;
      if (b.kind !== 'wall') this.down++;
      if (this.focus === b) this.focus = null;
      this.fx.push({ k: 'boom', x: b.x + b.s / 2, y: b.y + b.s / 2, r: b.s * .7, ttl: .5, max: .5 });
      this.ev.push({ k: 'down', b });
      this.sounds.push(b.kind === 'wall' ? 'crack' : 'boom');
    }
  }

  upDef(b) {
    if (b.cd > 0) b.cd -= DT;
    if (b.stun > 0) { b.stun -= DT; return; }
    if (b.off > 0) { b.off -= DT; return; }
    if (b.cd > 0) return;
    const side = this.mode === 'defend' ? 'duck' : 'crew';
    if (!this.alive[side]) return;
    const D = b.def, cx = b.x + b.s / 2, cy = b.y + b.s / 2, reach = D.range + b.s * .35;
    const best = this.nearest(cx, cy, reach, side, D.air, D.ground);
    if (!best) return;
    b.aim = Math.atan2(best.y - cy, best.x - cx);
    b.cd = D.rate; const ice = D.chill && ++b.shots % 8 === 0 ? D.chill : 0;
    this.fx.push({ k: D.shot, x1: cx, y1: cy, b, x2: best.x, y2: best.y, ttl: D.shot === 'bullet' ? .06 : D.shot === 'rocket' ? .5 : .25, max: D.shot === 'bullet' ? .06 : D.shot === 'rocket' ? .5 : .25, r: D.splash || 0 });
    if (D.splash) this.around(best.x, best.y, D.splash, side, u => { this.hurt(u, D.dmg, D, b); if (ice) u.stun = Math.max(u.stun, ice); }, D.air, D.ground);
    else { this.hurt(best, D.dmg, D, b); if (ice) best.stun = Math.max(best.stun, ice); }
    if (D.shot !== 'bullet' || this.r() < .2) this.sounds.push(D.shot);
  }

  hurt(u, d, D, src) { // src: the building that fired, so a raid can say which defenses did the work
    if (u.dead) return;
    if (src) src.dealt = (src.dealt || 0) + Math.min(Math.max(0, u.hp), d);
    u.hp -= d * (u.shield > 0 ? .3 : 1) * (1 - u.armor); u.hit = .12;
    if (D && D.stun) u.stun = Math.max(u.stun, D.stun);
    if (D && D.slow) u.slow = Math.max(u.slow, D.slowT);
    if (D && D.burn) { u.burnD = Math.max(u.burn > 0 ? u.burnD : 0, d * D.burn / 2); u.burn = 2; }
    if (u.hp <= 0) {
      u.dead = true; u.hit = .4; this.alive[u.side]--;
      if (u.side === 'duck') { this.kills++; if (src) src.bonks = (src.bonks || 0) + 1; }
      if (!u.hero && !u.pal && u.side === 'crew') { this.lost[u.type] = (this.lost[u.type] || 0) + 1; this.lostHouse += U[u.type].house; }
      this.fx.push({ k: 'poof', x: u.x, y: u.y, ttl: .4, max: .4, c: u.side === 'duck' ? '#fff' : '#ffd0a0' });
      this.sounds.push(u.side === 'duck' ? 'quack' : 'oof');
    }
  }
}

// How hard a duck raid on your Yard hits. It follows your Rage Hall level, and land adds to it only up to what
// a Hall of that level would usually hold (it used to grow with every hex, so a big Sprawl or the Void meant
// raids that no Yard could stop).
export const RAID = { base: 2, perHall: 5, land: .6, mul: .12, landMul: .01 };
// the most land that counts at each Hall level: about where a Yard built up for its level still wins 8 or 9 raids in 10
export const RAID_CAP = [8, 15, 45, 70, 80, 88, 92, 96, 105, 130, 150, 170, 195, 220, 232];
export const raidLand = (hallLv, land) => Math.min(Math.max(0, land), RAID_CAP[Math.max(0, Math.min(RAID_CAP.length - 1, hallLv - 1))]);
export function raidOpts(hallLv, land, seed, N = GRID) {
  return { waves: duckWaves(hallLv, land, seed, N), duckMul: 1 + RAID.mul * (hallLv - 1) + RAID.landMul * raidLand(hallLv, land), limit: 120 };
}
// Duck raid waves on your Yard. power grows with your Rage Hall level, and a little with land.
export function duckWaves(hallLv, land, seed, N = GRID) {
  const r = rng(seed), out = [];
  let pow = RAID.base + hallLv * RAID.perHall + RAID.land * raidLand(hallLv, land);
  const kinds = [['waddler', 1]];
  if (hallLv >= 2) kinds.push(['honker', 4], ['gunner', 2]);
  if (hallLv >= 3) kinds.push(['drake', 3]);
  if (hallLv >= 4) kinds.push(['tosser', 3]);
  if (hallLv >= 5) kinds.push(['knight', 6]);
  const sides = 1 + Math.floor(r() * 3), edges = [];
  for (let i = 0; i < sides; i++) edges.push(Math.floor(r() * 4));
  let t = 1.5;
  while (pow > 0) {
    const [type, c] = kinds[Math.floor(r() * kinds.length)];
    const e = edges[Math.floor(r() * edges.length)], p = 2 + r() * (N - 4);
    const x = e === 0 ? .4 : e === 1 ? N - .4 : p, y = e === 2 ? .4 : e === 3 ? N - .4 : (e < 2 ? p : 0);
    out.push({ type, at: t, x, y: e < 2 ? p : y });
    t += .25 + r() * .6; pow -= c;
  }
  return out;
}

// A duck war party marching across open ground (field fights on the Sprawl).
export function partyWaves(power, seed) {
  const r = rng(seed), out = [];
  const kinds = [['waddler', 1], ['gunner', 2]];
  if (power >= 12) kinds.push(['honker', 4]);
  if (power >= 20) kinds.push(['tosser', 3], ['drake', 3]);
  if (power >= 34) kinds.push(['knight', 6]);
  let t = .5, pow = power;
  while (pow > 0) {
    const [type, c] = kinds[Math.floor(r() * kinds.length)];
    const a = r(), x = 1 + a * 9, y = 1 + (1 - a) * 9 + r() * 2;
    out.push({ type, at: t, x, y });
    t += .15 + r() * .3; pow -= c;
  }
  return out;
}

// Guard ducks that wait inside a camp and jump on crew that come close.
export function campGuards(L, layout, seed) {
  if (L < 4) return [];
  const r = rng(seed), core = layout.find(e => e.t === 'hall' || e.t === 'throne'), out = [];
  if (!core) return out;
  const boss = core.t === 'throne';
  const n = Math.min(boss ? 16 : 10, Math.floor((L - 2) / 1.5) + (boss ? Math.floor(L / 3) : 0));
  const kinds = boss ? (L >= 10 ? ['knight', 'tosser', 'honker'] : ['honker', 'tosser', 'gunner']) : ['waddler', 'gunner'];
  if (L >= 6) kinds.push('honker');
  if (L >= 8) kinds.push('tosser');
  if (L >= 10) kinds.push('knight');
  const cs = B[core.t].size;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = cs / 2 + 1.2 + r() * 1.5;
    out.push({ type: kinds[Math.floor(r() * kinds.length)], x: core.x + cs / 2 + Math.cos(a) * d, y: core.y + cs / 2 + Math.sin(a) * d });
  }
  return out;
}
