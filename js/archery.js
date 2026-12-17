// Plunger archery: rules only, no DOM. Seen through your own eyes from behind a bush.
// World: x to the right, y up, z away from you, in metres. Hold to lean out and draw, let go to shoot.
// Arrows take time to fly and they drop, so lead a moving target. Seeded, fixed step, like the other sims.
//   cart   ambush supply carts: knock loot off before they roll away, and hide when a guard winds up to throw
//   range  tournament: 8 arrows, ring scores, beat your rivals
import { rng } from './rng.js';

export const DT = 1 / 60, EYE = 1.5, G = 6, DRAW = .75, SIGHT = 20, ARROWS = 14, SHOTS = 8, HEARTS = 3;
export const RIVAL_NAMES = ['Lady Featherstone', 'Quentin Quill', 'Sir Wobblebill', 'Old Marksmallard', 'Penny Plume', 'Duke of Puddles'];
const speedOf = d => 22 + 26 * Math.min(1, d);
export const ringScore = k => k < .16 ? 10 : k < .36 ? 8 : k < .58 ? 6 : k < .8 ? 4 : 2; // k: 0 middle, 1 edge
// How tall an order each tournament round is: points needed out of 80, board distance and size, how far it slides.
export const roundOf = L => ({ need: Math.min(56, 35 + L * 2), z: Math.min(25, 14 + L * .6), r: Math.max(.85, 1.2 - L * .025), slide: L < 3 ? 0 : Math.min(2, .6 + L * .1), wind: L < 4 ? 0 : Math.min(2.4, .5 + L * .12) });

export class Archery {
  // o: { mode, level, seed, quiver }
  constructor(o) {
    Object.assign(this, { mode: 'cart', level: 1, quiver: 0 }, o);
    this.r = rng(this.seed * 7 + this.level * 131 + (this.mode === 'cart' ? 1 : 2)); this.r();
    this.t = 0; this.over = false; this.win = false; this.ev = []; this.sounds = []; this.arrows = []; this.fx = [];
    this.out = false; this.draw = 0; this.ax = 0; this.ay = EYE; this.wind = 0; this.combo = 0; this.hitN = 0; this.shots = 0;
    this.targets = []; this.guards = []; this.bread = []; this.carts = []; this.hearts = HEARTS; this.end = 0;
    if (this.mode === 'cart') this.setupCart(); else this.setupRange();
  }
  setupCart() {
    const L = this.level, r = this.r;
    this.left = ARROWS + this.quiver + Math.min(6, Math.floor(L / 2)); this.max = this.left;
    this.units = 0; this.total = 0; this.gold = 0; this.nextThrow = 2.5;
    const n = Math.min(5, 3 + Math.floor(L / 4)), v = Math.min(1.9, 1 + L * .05), dir = r() < .5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const c = { i, dir, v, x: -dir * (8 + i * 8.5), z: 12.5, box: i % 2 === 1 || i === n - 1, col: i % 3 };
      this.carts.push(c);
      const add = (kind, dx, y, rad, hp, val) => { this.targets.push({ kind, c, dx, x: c.x + dx, y, z: c.z - .6, r: rad, hp, val, dead: false }); this.total += val; };
      add('sack', -1.25, 1.75, .4, 1, 1); add('sack', -.35, 1.85, .4, 1, 1); if (c.box) add('box', .85, 1.8, .46, 2, 3); else add('sack', .6, 1.78, .4, 1, 1);
      if (i >= 1) add('lantern', 1.75, 2.35, .24, 1, 2); // small and worth it
    }
    const guards = Math.min(6, 2 + Math.floor(L / 2));
    for (let i = 0; i < guards; i++) {
      const c = this.carts[(i + (guards < n ? 1 : 0)) % n], front = i % 2 === 0;
      this.guards.push({ kind: 'guard', type: ['waddler', 'gunner', 'honker', 'knight'][Math.min(3, Math.floor(r() * (1 + L / 3)))], c, dx: (front ? 2.9 : -2.9) * dir, x: 0, y: .75, z: front ? 11.2 : 13.6, r: .62, hp: 1, dead: false, wait: 2 + r() * 4, tele: 0 });
    }
    this.goose = { kind: 'goose', x: -dir * 12, y: 4.6, z: 15, r: .6, hp: 1, dead: true, at: 8 + r() * 12, dir, v: 4.2, done: false };
    this.length = (8.5 * (n - 1) + 17) / v;
    this.move(0);
  }
  setupRange() {
    const R = this.round = roundOf(this.level), r = this.r;
    this.left = SHOTS; this.max = SHOTS; this.score = 0; this.hits = [];
    this.wind = R.wind ? (r() < .5 ? -1 : 1) * R.wind * (.6 + r() * .4) : 0;
    this.board = { kind: 'board', x: 0, y: 1.9, z: R.z, r: R.r, dead: false, ph: r() * 7, w: .7 + r() * .4, up: this.level >= 7 ? Math.min(.4, this.level * .025) : 0 };
    this.targets.push(this.board);
    // three rivals: the best of them scored exactly what you have to beat
    const names = [...RIVAL_NAMES]; this.rivals = [0, 1, 2].map(i => ({ name: names.splice(Math.floor(r() * names.length), 1)[0], score: R.need - i * (4 + 2 * Math.floor(r() * 3)) }));
    this.move(0);
  }
  // ---- you ----
  aim(x, y) { this.ax = Math.max(-9, Math.min(9, x)); this.ay = Math.max(-1, Math.min(11, y)); } // where you point, on a plane SIGHT metres away
  hold() { if (this.over || !this.left) return false; this.out = true; this.draw = 0; return true; }
  // Duck back behind the bush without shooting.
  hide() { this.out = false; this.draw = 0; }
  // Where an arrow let go right now would cross a plane z metres away.
  path(z, draw = this.draw) {
    const v = speedOf(draw), t = z / v, tf = SIGHT / speedOf(1), lift = .5 * G * tf * tf; // a full draw lands on the sight at SIGHT
    return [this.ax * z / SIGHT + .5 * this.wind * t * t, EYE + (this.ay + lift - EYE) * z / SIGHT - .5 * G * t * t, t];
  }
  loose() {
    if (!this.out) return false;
    const d = Math.min(1, this.draw); this.out = false; this.draw = 0;
    if (d < .25 || this.over || !this.left) return false; // a quick tap just peeks
    const v = speedOf(d), tf = SIGHT / speedOf(1), lift = .5 * G * tf * tf, vz = v;
    this.arrows.push({ x: 0, y: EYE, z: 0, px: 0, py: EYE, pz: 0, vx: this.ax / SIGHT * v, vy: (this.ay + lift - EYE) / SIGHT * v, vz, ttl: 3, stuck: null });
    this.left--; this.shots++; this.sounds.push('whoosh'); return true;
  }

  // ---- the world ----
  move(dt) {
    if (this.mode === 'range') { const b = this.board, R = this.round; b.x = R.slide * Math.sin(this.t * b.w + b.ph); b.y = 1.9 + b.up * Math.sin(this.t * b.w * 1.7); return; }
    for (const c of this.carts) c.x += c.dir * c.v * dt;
    for (const t of this.targets) if (t.c) t.x = t.c.x + t.dx;
    for (const g of this.guards) g.x = g.c.x + g.dx;
    const o = this.goose; if (!o.done && o.dead && this.t > o.at) { o.dead = false; this.ev.push({ k: 'goose' }); this.sounds.push('honk'); }
    if (!o.dead) { o.x += o.dir * o.v * dt; o.y = 4.6 + Math.sin(this.t * 3) * .5; if (Math.abs(o.x) > 13) { o.dead = true; o.done = true; } }
  }
  step() {
    if (this.over) return;
    this.t += DT; if (this.out) this.draw = Math.min(1, this.draw + DT / DRAW);
    this.move(DT);
    if (this.mode === 'cart') this.ducks();
    for (const a of this.arrows) this.fly(a);
    this.arrows = this.arrows.filter(a => a.ttl > 0);
    for (const f of this.fx) f.ttl -= DT; this.fx = this.fx.filter(f => f.ttl > 0);
    const flying = this.arrows.some(a => !a.stuck);
    const gone = this.mode === 'cart' && (this.carts.every(c => c.x * c.dir > 8.5) || this.targets.every(t => t.dead));
    if (this.hearts <= 0 || gone || (!this.left && !flying)) { if ((this.end += DT) > .9) this.finish(); }
  }
  // Guards wind up, then throw. Being seen leaning out makes them quicker. Hide before the bread lands.
  ducks() {
    if (this.nextThrow > 0) this.nextThrow -= DT;
    for (const g of this.guards) {
      if (g.dead || Math.abs(g.x) > 4.1) { g.tele = 0; continue; }
      if (g.tele > 0) { g.tele -= DT; if (g.tele <= 0) { this.bread.push({ x: g.x, y: 1.4, z: g.z, x0: g.x, z0: g.z, t: 0, max: .75 }); this.sounds.push('drop'); g.wait = 3 + this.r() * 3.5; } continue; }
      g.wait -= DT * (this.out ? 1.2 : .6);
      if (g.wait <= 0 && this.nextThrow <= 0) { g.tele = Math.max(.75, 1.25 - this.level * .02); this.nextThrow = Math.max(.9, 2.2 - this.level * .07); this.sounds.push('quack'); }
    }
    for (const b of this.bread) {
      b.t += DT; const p = b.t / b.max; b.x = b.x0 * (1 - p); b.z = b.z0 * (1 - p) + .6 * p; b.y = 1.4 + Math.sin(p * Math.PI) * 1.2;
      if (p >= 1) { b.done = true; if (this.out) { this.hearts--; this.out = false; this.draw = 0; this.combo = 0; this.ev.push({ k: 'ouch' }); this.sounds.push('oof'); } else { this.ev.push({ k: 'safe' }); this.sounds.push('pop'); } }
    }
    this.bread = this.bread.filter(b => !b.done);
  }
  fly(a) {
    a.ttl -= DT; if (a.stuck) { if (a.stuck.t) { a.x = a.stuck.t.x + a.stuck.dx; a.y = a.stuck.t.y + a.stuck.dy; } else if (a.stuck.c) a.x = a.stuck.c.x + a.stuck.dx; return; }
    a.px = a.x; a.py = a.y; a.pz = a.z;
    a.vx += this.wind * DT; a.vy -= G * DT; a.x += a.vx * DT; a.y += a.vy * DT; a.z += a.vz * DT;
    // everything whose distance we just passed, nearest first
    const all = this.mode === 'cart' ? [...this.guards, ...this.targets, this.goose] : this.targets;
    let best = null;
    for (const t of all) {
      if (t.dead || t.z < a.pz || t.z >= a.z || (best && best.t.z <= t.z)) continue;
      const k = (t.z - a.pz) / (a.z - a.pz), x = a.px + (a.x - a.px) * k, y = a.py + (a.y - a.py) * k, d = Math.hypot(x - t.x, y - t.y);
      if (d <= t.r + (this.mode === 'cart' ? .1 : 0)) best = { t, x, y, d };
    }
    if (best) return this.strike(a, best);
    if (this.mode === 'cart') for (const c of this.carts) if (a.pz <= c.z && a.z > c.z) { // thunk into the side of a cart
      const k = (c.z - a.pz) / (a.z - a.pz), x = a.px + (a.x - a.px) * k, y = a.py + (a.y - a.py) * k;
      if (Math.abs(x - c.x) < 1.9 && y > .4 && y < 1.5) { a.x = x; a.y = y; a.z = c.z; a.stuck = { c, dx: x - c.x }; a.ttl = 2.5; return this.miss(x, y, c.z); }
    }
    if (a.y <= 0 || a.z > 40) { a.y = Math.max(0, a.y); a.stuck = {}; a.ttl = 1.5; this.miss(a.x, a.y, Math.min(a.z, 40)); }
  }
  miss(x, y, z) { this.combo = 0; this.fx.push({ k: 'puff', x, y, z, ttl: .4, max: .4 }); this.sounds.push('thud'); if (this.mode === 'range') { this.hits.push(0); this.ev.push({ k: 'miss' }); } }
  strike(a, h) {
    const t = h.t; this.hitN++; a.x = h.x; a.y = h.y; a.z = t.z;
    if (t.kind === 'board') {
      const n = ringScore(h.d / t.r); this.score += n; this.hits.push(n); a.stuck = { t, dx: h.x - t.x, dy: h.y - t.y }; a.ttl = 99;
      this.ev.push({ k: 'score', n, x: h.x, y: h.y, z: t.z }); this.sounds.push(n >= 10 ? 'star' : 'coin'); return;
    }
    a.ttl = 0; this.combo++; t.hp--; const mul = 1 + .1 * Math.min(5, this.combo - 1);
    this.fx.push({ k: 'burst', x: h.x, y: h.y, z: t.z, ttl: .5, max: .5, c: t.kind === 'guard' ? '#f4d35e' : '#ffd04a' });
    if (t.hp > 0) { this.ev.push({ k: 'crack', x: h.x, y: h.y, z: t.z }); this.sounds.push('crack'); return; }
    t.dead = true;
    if (t.kind === 'guard') { this.ev.push({ k: 'bonk', x: t.x, y: t.y, z: t.z }); this.sounds.push('quack'); }
    else if (t.kind === 'goose') { t.done = true; this.gold++; this.ev.push({ k: 'golden', x: t.x, y: t.y, z: t.z }); this.sounds.push('star'); }
    else { this.units += t.val * mul; this.ev.push({ k: 'loot', n: t.val, mul, x: t.x, y: t.y, z: t.z }); this.sounds.push('coins'); }
  }
  // Share of the loot you knocked off, 0 to 1 (a long streak can make up for a miss).
  get pct() { return this.mode === 'cart' ? Math.min(1, this.units / this.total) : Math.min(1, this.score / (SHOTS * 10)); }
  get stars() {
    if (this.mode === 'cart') return this.hearts <= 0 ? 0 : this.pct >= .8 ? 3 : this.pct >= .55 ? 2 : this.pct >= .3 ? 1 : 0;
    return this.score > this.round.need + 8 ? 3 : this.score >= this.round.need ? 2 : this.score > this.rivals[1].score ? 1 : 0;
  }
  finish() { this.over = true; this.out = false; this.win = this.mode === 'cart' ? this.stars >= 1 : this.stars >= 2; this.sounds.push(this.win ? 'win' : 'lose'); }
}
