// The battle sim, shared by raids (your crew vs a duck base) and duck raids (ducks vs your Yard).
// Fixed time step, seeded random, no DOM: the same inputs always give the same fight.
// Positions are in tiles. Buildings: { x, y } is the top-left tile, s is the size.
import { GRID, B, U, DUCKS, HEROES, HERO_STATS, RAID_TIME, POWER_CD } from './data.js';
import { rng } from './rng.js';

const N = GRID;
export const DT = 1 / 30;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

export function rectDist(px, py, b) {
  const dx = Math.max(b.x - px, 0, px - (b.x + b.s)), dy = Math.max(b.y - py, 0, py - (b.y + b.s));
  return Math.hypot(dx, dy);
}

export class Battle {
  // o: { layout, army: { type: n }, hero, lawn, mode: 'raid'|'defend', seed, waves, duckMul, limit }
  constructor(o) {
    this.r = rng(o.seed || 1);
    this.mode = o.mode || 'raid';
    this.t = 0; this.limit = o.limit || RAID_TIME;
    this.bs = o.layout.filter(e => B[e.t].kind !== 'deco').map((e, i) => {
      const d = B[e.t], hp = Math.round(d.hp(e.lv));
      return { i, t: e.t, lv: e.lv, x: e.x, y: e.y, s: d.size, hp, max: hp, kind: d.kind,
        def: d.def && !(e.t === 'hall' && this.mode !== 'defend') ? { ...d.def, dmg: d.def.dmg(e.lv) } : null, cd: 0, stun: 0, off: 0, loot: e.loot || null, dead: false, aim: null, flash: 0 };
    });
    this.grid = new Int16Array(N * N).fill(-1);
    for (const b of this.bs) for (let j = 0; j < b.s; j++) for (let i = 0; i < b.s; i++) this.grid[(b.y + j) * N + b.x + i] = b.i;
    this.counted = this.bs.filter(b => b.kind !== 'wall');
    this.core = this.bs.find(b => b.t === 'hall' || b.t === 'throne');
    this.mask = new Uint8Array(N * N);
    for (const b of this.bs) for (let j = b.y - 1; j <= b.y + b.s; j++) for (let i = b.x - 1; i <= b.x + b.s; i++)
      if (i >= 0 && j >= 0 && i < N && j < N) this.mask[j * N + i] = 1;
    this.units = []; this.army = { ...(o.army || {}) };
    this.heroId = o.hero || null; this.heroLeft = this.heroId ? 1 : 0; this.heroUnit = null;
    this.lawn = o.lawn || 1; this.duckMul = o.duckMul || 1;
    this.waves = (o.waves || []).slice().sort((a, b) => a.at - b.at);
    this.ver = 0; this.fields = new Map(); this.fieldVer = 0;
    this.fx = []; this.loot = { planks: 0, bolts: 0, snacks: 0 };
    this.over = false; this.stars = 0; this.pct = 0; this.kills = 0; this.lost = {};
    this.powerCd = 0; this.buff = 0; this.focus = null; this.used = {};
    this.sounds = []; this.ev = [];
  }

  canDeploy(x, y) {
    if (this.mode !== 'raid' || this.over) return false;
    const i = Math.floor(x), j = Math.floor(y);
    return i >= 0 && j >= 0 && i < N && j < N && !this.mask[j * N + i];
  }
  left() { let n = this.heroLeft; for (const k in this.army) n += this.army[k]; return n; }

  deploy(type, x, y) {
    if (!this.canDeploy(x, y)) return false;
    if (type === 'hero') {
      if (!this.heroLeft) return false;
      this.heroLeft = 0; this.heroUnit = this.mk('hero', x, y, 'crew'); this.units.push(this.heroUnit);
    } else {
      if (!(this.army[type] > 0)) return false;
      this.army[type]--; this.used[type] = (this.used[type] || 0) + 1; this.units.push(this.mk(type, x, y, 'crew'));
    }
    this.sounds.push('drop');
    return true;
  }

  mk(type, x, y, side) {
    const r = this.r;
    let d, m = 1;
    if (type === 'hero') { const h = HEROES[this.heroId]; d = { ...HERO_STATS, range: h.range }; }
    else if (side === 'crew') { d = U[type]; m = 1 + .12 * (this.lawn - 1); }
    else { d = DUCKS[type]; m = this.duckMul; }
    return { type, side, x, y, hp: d.hp * m, max: d.hp * m, dmg: d.dmg * m, rate: d.rate, range: d.range, spd: d.spd,
      fly: !!d.fly, wall: d.wall || 1, pref: d.pref || null, boom: d.boom || 0, cd: 0, tgt: null, slow: 0, stun: 0, shield: 0,
      ox: (r() - .5) * .5, oy: (r() - .5) * .5, dead: false, hero: type === 'hero', face: 1, walk: 0, hit: 0 };
  }

  power() {
    const h = this.heroUnit;
    if (!h || h.dead || this.powerCd > 0 || this.over) return false;
    this.powerCd = POWER_CD;
    const kind = HEROES[this.heroId].power;
    this.fx.push({ k: 'ring', x: h.x, y: h.y, r: 4, ttl: .6, max: .6, c: HEROES[this.heroId].color });
    this.sounds.push('power');
    if (kind === 'rage') this.buff = 8;
    else if (kind === 'clap') { for (const b of this.bs) if (b.def && !b.dead && rectDist(h.x, h.y, b) < 4.5) b.stun = 4; }
    else if (kind === 'hack') {
      const defs = this.bs.filter(b => b.def && !b.dead).sort((a, b) => b.def.dmg / b.def.rate - a.def.dmg / a.def.rate);
      for (const b of defs.slice(0, 3)) b.off = 6;
    }
    else if (kind === 'sweep') { for (const b of this.bs) if (!b.dead && rectDist(h.x, h.y, b) < 3.5) this.hit(b, 320 * (1 + .1 * (this.lawn - 1))); }
    else if (kind === 'pals') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const u = this.mk('hooper', h.x + Math.cos(a) * .6, h.y + Math.sin(a) * .6, 'crew'); u.pal = 1; this.units.push(u); } }
    else if (kind === 'heal') { for (const u of this.units) if (u.side === 'crew' && !u.dead) { u.hp = Math.min(u.max, u.hp + u.max * .6); u.shield = 4; } }
    return true;
  }

  setFocus(b) { if (this.mode === 'raid' && b && !b.dead && b.kind !== 'wall') { this.focus = b; this.sounds.push('rally'); } }

  step() {
    if (this.over) return;
    this.t += DT;
    if (this.buff > 0) this.buff -= DT;
    if (this.powerCd > 0) this.powerCd -= DT;
    while (this.waves.length && this.waves[0].at <= this.t) { const w = this.waves.shift(); this.units.push(this.mk(w.type, w.x, w.y, 'duck')); }
    for (const b of this.bs) { if (b.flash > 0) b.flash -= DT; if (b.def && !b.dead) this.upDef(b); }
    for (const u of this.units) if (!u.dead) this.upUnit(u);
    this.spread();
    if (this.units.length > 60) this.units = this.units.filter(u => !u.dead || u.hit > 0);
    for (const f of this.fx) f.ttl -= DT;
    this.fx = this.fx.filter(f => f.ttl > 0);
    this.check();
  }

  // Keep walkers from stacking on one spot.
  spread() {
    const us = this.units, n = us.length;
    for (let i = 0; i < n; i++) {
      const a = us[i]; if (a.dead || a.fly) continue;
      for (let j = i + 1; j < n; j++) {
        const b = us[j]; if (b.dead || b.fly || b.side !== a.side) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 < .16 && d2 > 1e-6) { const d = Math.sqrt(d2), p = (.4 - d) * .2 / d; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; }
      }
    }
  }

  check() {
    const dead = this.counted.filter(b => b.dead).length;
    this.pct = dead / Math.max(1, this.counted.length);
    const was = this.stars;
    this.stars = (this.pct >= .5 ? 1 : 0) + (this.core && this.core.dead ? 1 : 0) + (this.pct >= 1 ? 1 : 0);
    if (this.stars > was) { this.ev.push({ k: 'star', n: this.stars }); this.sounds.push('star'); }
    const alive = this.units.some(u => !u.dead && (this.mode === 'raid' ? u.side === 'crew' : u.side === 'duck'));
    const more = this.mode === 'raid' ? this.left() > 0 : this.waves.length > 0;
    if (this.t >= this.limit || this.pct >= 1 || (!alive && !more && (this.mode === 'defend' || this.t > 1))) this.end();
  }
  end() { if (!this.over) { this.over = true; this.sounds.push(this.stars ? 'win' : 'lose'); } }

  pick(u) {
    if (u.pref === 'wall') {
      const c = this.core && !this.core.dead ? this.core : null;
      let best = null, bd = 1e9;
      for (const b of this.bs) {
        if (b.dead || b.kind !== 'wall') continue;
        const d = rectDist(u.x, u.y, b) + (c ? .6 * rectDist(b.x + .5, b.y + .5, c) : 0);
        if (d < bd) { bd = d; best = b; }
      }
      if (best) return best;
    }
    let list = this.bs.filter(b => !b.dead && b.kind !== 'wall');
    if (u.pref === 'def') { const d = list.filter(b => b.def); if (d.length) list = d; }
    let best = null, bd = 1e9;
    for (const b of list) { const d = rectDist(u.x, u.y, b); if (d < bd) { bd = d; best = b; } }
    return best;
  }

  // Distance field toward building b. Other buildings block; fences cost extra (less for wall breakers).
  field(b, breaker) {
    if (this.fieldVer !== this.ver) { this.fields.clear(); this.fieldVer = this.ver; }
    const key = b.i * 2 + (breaker ? 1 : 0);
    let f = this.fields.get(key);
    if (f) return f;
    f = new Float32Array(N * N).fill(Infinity);
    const fenceCost = breaker ? 2 : 7;
    const w = n => {
      const bi = this.grid[n];
      if (bi < 0) return 1;
      const o = this.bs[bi];
      if (o.dead) return 1;
      if (o === b) return 1;
      return o.kind === 'wall' ? fenceCost : Infinity;
    };
    const walk = (i, j) => { const bi = this.grid[j * N + i]; return bi < 0 || this.bs[bi].dead || this.bs[bi] === b; };
    const heap = [];
    const push = (n, d) => { heap.push([d, n]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    for (let j = b.y; j < b.y + b.s; j++) for (let i = b.x; i < b.x + b.s; i++) { f[j * N + i] = 0; push(j * N + i, 0); }
    while (heap.length) {
      const [d, n] = pop();
      if (d > f[n]) continue;
      const cx = n % N, cy = (n / N) | 0, wc = w(n);
      for (const [dx, dy, len] of DIRS) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        if (dx && dy && !(walk(cx + dx, cy) && walk(cx, cy + dy))) continue;
        const m = y * N + x, wm = w(m);
        if (wm === Infinity) continue;
        const nd = d + len * wc;
        if (nd < f[m]) { f[m] = nd; push(m, nd); }
      }
    }
    this.fields.set(key, f);
    return f;
  }

  upUnit(u) {
    if (u.hit > 0) u.hit -= DT;
    if (u.shield > 0) u.shield -= DT;
    if (u.slow > 0) u.slow -= DT;
    if (u.cd > 0) u.cd -= DT;
    if (u.stun > 0) { u.stun -= DT; return; }
    const crew = u.side === 'crew';
    if (crew && this.focus && !this.focus.dead) u.tgt = this.focus;
    if (!u.tgt || u.tgt.dead) u.tgt = this.pick(u);
    const tg = u.tgt;
    if (!tg) return;
    const spd = u.spd * (u.slow > 0 ? .5 : 1) * (crew && this.buff > 0 ? 1.5 : 1) * DT;
    if (rectDist(u.x, u.y, tg) <= u.range) return this.attack(u, tg);
    let gx, gy;
    if (u.fly) { gx = tg.x + tg.s / 2; gy = tg.y + tg.s / 2; }
    else {
      const f = this.field(tg, u.wall > 1);
      const cx = Math.max(0, Math.min(N - 1, Math.floor(u.x))), cy = Math.max(0, Math.min(N - 1, Math.floor(u.y)));
      let best = -1, bv = f[cy * N + cx];
      for (const [dx, dy] of DIRS) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        if (dx && dy) { const a = this.grid[cy * N + x], c = this.grid[y * N + cx]; if ((a >= 0 && !this.bs[a].dead) || (c >= 0 && !this.bs[c].dead)) continue; }
        const v = f[y * N + x];
        if (v < bv) { bv = v; best = y * N + x; }
      }
      if (best < 0) { gx = tg.x + tg.s / 2; gy = tg.y + tg.s / 2; }
      else {
        const bi = this.grid[best];
        if (bi >= 0 && !this.bs[bi].dead && this.bs[bi].kind === 'wall') {
          const fe = this.bs[bi];
          if (rectDist(u.x, u.y, fe) <= Math.max(u.range, .7)) return this.attack(u, fe);
        }
        gx = best % N + .5 + u.ox; gy = ((best / N) | 0) + .5 + u.oy;
      }
    }
    const dx = gx - u.x, dy = gy - u.y, d = Math.hypot(dx, dy);
    if (d > .001) { const k = Math.min(1, spd / d); u.x += dx * k; u.y += dy * k; if (Math.abs(dx) > .01) u.face = dx > 0 ? 1 : -1; }
    u.walk += spd * 6;
  }

  attack(u, b) {
    const cx = b.x + b.s / 2;
    if (Math.abs(cx - u.x) > .05) u.face = cx > u.x ? 1 : -1;
    if (u.cd > 0) return;
    u.cd = u.rate;
    if (u.boom) return this.pop(u);
    const dmg = u.dmg * (u.side === 'crew' && this.buff > 0 ? 2 : 1) * (b.kind === 'wall' ? u.wall : 1);
    const px = Math.max(b.x, Math.min(b.x + b.s, u.x)), py = Math.max(b.y, Math.min(b.y + b.s, u.y));
    if (u.range > 1.5) this.fx.push({ k: 'shot', x1: u.x, y1: u.y, h1: 14, x2: px, y2: py, ttl: .12, max: .12, c: u.side === 'crew' ? '#fff3a0' : '#ffb070' });
    else this.fx.push({ k: 'spark', x: px, y: py, ttl: .15, max: .15 });
    this.hit(b, dmg);
  }

  // Gear Bot: blows up, big damage to fences around it, some to buildings.
  pop(u) {
    for (const b of this.bs) if (!b.dead && rectDist(u.x, u.y, b) <= u.boom) this.hit(b, u.dmg * (b.kind === 'wall' ? u.wall : 1));
    u.hp = 0; u.dead = true; u.hit = .4;
    this.lost[u.type] = (this.lost[u.type] || 0) + 1;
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
    const D = b.def, cx = b.x + b.s / 2, cy = b.y + b.s / 2, reach = D.range + b.s * .35;
    let best = null, bd = 1e9;
    for (const u of this.units) {
      if (u.dead || (u.fly ? !D.air : !D.ground)) continue;
      const d = Math.hypot(u.x - cx, u.y - cy);
      if (d <= reach && d < bd) { bd = d; best = u; }
    }
    b.aim = best ? Math.atan2(best.y - cy, best.x - cx) : b.aim;
    if (!best) return;
    b.cd = D.rate;
    this.fx.push({ k: D.shot, x1: cx, y1: cy, b, x2: best.x, y2: best.y, ttl: D.shot === 'bullet' ? .06 : .25, max: D.shot === 'bullet' ? .06 : .25, r: D.splash || 0 });
    if (D.splash) { for (const u of this.units) if (!u.dead && (u.fly ? D.air : D.ground) && Math.hypot(u.x - best.x, u.y - best.y) <= D.splash) this.hurt(u, D.dmg, D); }
    else this.hurt(best, D.dmg, D);
    if (D.shot !== 'bullet' || this.r() < .2) this.sounds.push(D.shot);
  }

  hurt(u, d, D) {
    u.hp -= d * (u.shield > 0 ? .3 : 1); u.hit = .12;
    if (D && D.stun) u.stun = Math.max(u.stun, D.stun);
    if (D && D.slow) u.slow = Math.max(u.slow, D.slowT);
    if (u.hp <= 0 && !u.dead) {
      u.dead = true; u.hit = .4; this.kills++;
      if (!u.hero && !u.pal) this.lost[u.type] = (this.lost[u.type] || 0) + 1;
      this.fx.push({ k: 'poof', x: u.x, y: u.y, ttl: .4, max: .4, c: u.side === 'duck' ? '#fff' : '#ffd0a0' });
      this.sounds.push(u.side === 'duck' ? 'quack' : 'oof');
    }
  }
}

// Duck raid waves on your Yard. power grows with your Rage Hall level and land.
export function duckWaves(hallLv, land, seed) {
  const r = rng(seed), out = [];
  let pow = 2 + hallLv * 5 + land * .6;
  const kinds = [['waddler', 1, 1]];
  if (hallLv >= 2) kinds.push(['honker', 4, 2], ['gunner', 2, 2]);
  if (hallLv >= 3) kinds.push(['drake', 3, 3]);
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
