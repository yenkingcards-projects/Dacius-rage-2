// All art is drawn in code. Buildings are cartoon 3D blocks seen at an angle (isometric),
// with a thick dark outline, drawn once per (type, level) into a canvas at 2x and cached.
// Moving parts (turret heads, saws, smoke, flags) are drawn live every frame.
import { B, HEROES, DUCKS } from './data.js';
import { lightSprite } from './light.js';
// view.js hands over its word painter here, so world words go above the lighting without a loop between files.
let say = null; export const onSay = f => { say = f; };
// The Rage Hall's flag colour (a Golden Duck shop cosmetic).
export const HALL_FLAG = { c: '#e8402a' };
// Holiday looks, filled in by holidayart.js. suit: what champions wear (null = their own clothes). on: an event is running.
export const HOL = { suit: null, on: false, suits: {}, ducks: {}, fx: null, ev: '', tag: '', snow: false, fall: '', lg: null, yg: null };
// tag is '' at Duckmas and '_' + the event's id the rest of the year, so ducks pick up that month's hats.
const duckLook = u => HOL.ducks[u.xb || (u.toy ? 'toy' + HOL.tag : u.snow ? 'snow' + HOL.tag : HOL.on ? 'hat' + HOL.tag : '')];

export const HWI = 32, HHI = 16;   // half a tile's width and height on screen at zoom 1
const RS = 2;                      // sprite resolution (canvas px per screen px)
const INK = '#20140c';
const cache = new Map();
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

// ---- colour ----
function rgb(c) { c = c.replace('#', ''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
export function shade(c, k) {
  const [r, g, b] = rgb(c), f = k < 0 ? v => v * (1 + k) : v => v + (255 - v) * k;
  return `rgb(${f(r) | 0},${f(g) | 0},${f(b) | 0})`;
}
const tier = lv => lv >= 5 ? 2 : lv >= 3 ? 1 : 0;
const TRIM = ['#8a5a32', '#9aa4b2', '#f0c040'];
// Levels 7 to 15 each have their own gem colour, on corner lamps, fences and the Hall's roof.
const GEM = { 7: '#5ad8ff', 8: '#8a5aff', 9: '#ff5ab0', 10: '#ffd04a', 11: '#7df5b9', 12: '#818bff', 13: '#24ffe9', 14: '#ff8264', 15: '#ddf1ff' };

// ---- an isometric painter around an anchor (the footprint's top corner) ----
function painter(g, ax, ay) {
  const P = (u, v, h = 0) => [ax + (u - v) * HWI, ay + (u + v) * HHI - h];
  const path = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const poly = (pts, fill, line = 'rgba(32,20,12,.6)', lw = 1) => {
    path(pts);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
  };
  const box = (u, v, du, dv, h0, h1, col, o = {}) => {
    const u1 = u + du, v1 = v + dv;
    poly([P(u, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u, v1, h1)], o.left || col);
    poly([P(u1, v, h0), P(u1, v1, h0), P(u1, v1, h1), P(u1, v, h1)], o.right || shade(col, -.3));
    poly([P(u, v, h1), P(u1, v, h1), P(u1, v1, h1), P(u, v1, h1)], o.top || shade(col, .2));
  };
  const flat = (u, v, du, dv, h, col, line) => poly([P(u, v, h), P(u + du, v, h), P(u + du, v + dv, h), P(u, v + dv, h)], col, line);
  // Roof with its ridge along u (runs to the lower right).
  const gableU = (u, v, du, dv, h, rh, col, wall, ov = .15) => {
    u -= ov; v -= ov; du += ov * 2; dv += ov * 2;
    const u1 = u + du, v1 = v + dv, vc = v + dv / 2;
    poly([P(u, v, h), P(u1, v, h), P(u1, vc, h + rh), P(u, vc, h + rh)], shade(col, .18));
    poly([P(u1 - ov, v + ov, h), P(u1 - ov, v1 - ov, h), P(u1 - ov, vc, h + rh - 2)], wall);
    poly([P(u, v1, h), P(u1, v1, h), P(u1, vc, h + rh), P(u, vc, h + rh)], col);
    poly([P(u, vc, h + rh), P(u1, vc, h + rh)], null, shade(col, .45), 2);
  };
  // Roof with its ridge along v (runs to the lower left).
  const gableV = (u, v, du, dv, h, rh, col, wall, ov = .15) => {
    u -= ov; v -= ov; du += ov * 2; dv += ov * 2;
    const u1 = u + du, v1 = v + dv, uc = u + du / 2;
    poly([P(u, v, h), P(u, v1, h), P(uc, v1, h + rh), P(uc, v, h + rh)], shade(col, .2));
    poly([P(u + ov, v1 - ov, h), P(u1 - ov, v1 - ov, h), P(uc, v1 - ov, h + rh - 2)], wall);
    poly([P(u1, v, h), P(u1, v1, h), P(uc, v1, h + rh), P(uc, v, h + rh)], shade(col, -.22));
    poly([P(uc, v, h + rh), P(uc, v1, h + rh)], null, shade(col, .4), 2);
  };
  const pyramid = (u, v, du, dv, h, rh, col, cols) => {
    const u1 = u + du, v1 = v + dv, A = P(u + du / 2, v + dv / 2, h + rh);
    const c = cols || [shade(col, .1), shade(col, .28), shade(col, -.25), col];
    poly([P(u, v, h), P(u, v1, h), A], c[0]); poly([P(u, v, h), P(u1, v, h), A], c[1]);
    poly([P(u1, v, h), P(u1, v1, h), A], c[2]); poly([P(u, v1, h), P(u1, v1, h), A], c[3]);
  };
  const cyl = (uc, vc, r, h0, h1, col, top) => {
    const [cx, cy] = P(uc, vc), rx = r * HWI * 1.41, ry = rx / 2;
    const gr = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
    gr.addColorStop(0, shade(col, .12)); gr.addColorStop(.4, col); gr.addColorStop(1, shade(col, -.38));
    g.beginPath(); g.moveTo(cx - rx, cy - h1); g.lineTo(cx - rx, cy - h0); g.ellipse(cx, cy - h0, rx, ry, 0, Math.PI, 0, true); g.lineTo(cx + rx, cy - h1); g.closePath();
    g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(32,20,12,.6)'; g.lineWidth = 1; g.stroke();
    g.beginPath(); g.ellipse(cx, cy - h1, rx, ry, 0, 0, 7); g.fillStyle = top || shade(col, .25); g.fill(); g.stroke();
  };
  const ball = (uc, vc, h, r, col) => {
    const [cx, cy] = P(uc, vc, h), gr = g.createRadialGradient(cx - r * .35, cy - r * .4, r * .1, cx, cy, r);
    gr.addColorStop(0, shade(col, .45)); gr.addColorStop(.6, col); gr.addColorStop(1, shade(col, -.35));
    g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(32,20,12,.6)'; g.lineWidth = 1; g.stroke();
  };
  // A rectangle painted on the front-left wall (plane v = const) or front-right wall (plane u = const).
  const qL = (u0, u1, v, h0, h1, col, line) => poly([P(u0, v, h0), P(u1, v, h0), P(u1, v, h1), P(u0, v, h1)], col, line);
  const qR = (v0, v1, u, h0, h1, col, line) => poly([P(u, v0, h0), P(u, v1, h0), P(u, v1, h1), P(u, v0, h1)], col, line);
  const win = (side, a, b, w, h0, h1, lit = '#ffe27a') => {
    const f = side === 'L' ? qL : qR;
    f(a, a + w, b, h0 - 1, h1 + 1, '#5a3a22'); f(a + .03, a + w - .03, b, h0, h1, lit, 'rgba(32,20,12,.5)');
    f(a + w / 2 - .01, a + w / 2 + .01, b, h0, h1, '#5a3a22', null);
  };
  return { P, poly, box, flat, gableU, gableV, pyramid, cyl, ball, qL, qR, win, g };
}

// ---- building sprites ----
const SIEGE_SPRITES = new Set(['arc', 'gravity']); // battle-only turrets, deliberately outside the Yard building catalog
const HEAD = { well: 104, arc: 120, gravity: 124, hall: 150, laser: 120, throne: 150, lawn: 90, maptable: 100, data: 110, fountain: 96 };
export function buildingSprite(t, lv = 1) {
  const k = t + ':' + lv + (HOL.snow ? '*' : '');
  if (cache.has(k)) return cache.get(k);
  const s = t === 'site' ? lv : SIEGE_SPRITES.has(t) ? 2 : B[t].size;
  const head = HEAD[t] || B[t]?.head || (50 + s * 26);
  const W = s * HWI * 2 + 28, H = s * HHI * 2 + head + 14, ax = W / 2, ay = head;
  const body = mk(W * RS, H * RS), g = body.getContext('2d');
  g.scale(RS, RS);
  const p = painter(g, ax, ay);
  // Every level adds something you can see: the ground pad, the corner posts and a banner change as it grows.
  const dress = t !== 'site' && s > 1 && (SIEGE_SPRITES.has(t) || B[t].max > 6), gem = dress && GEM[Math.min(15, lv)];
  if (dress) levelPad(p, lv, s, gem);
  if (dress) levelPost(p, lv, .14, .14, gem);
  (DRAW[t] || (B[t]?.pic ? q => trophy(q, B[t].pic) : DRAW.site))(p, lv, s);
  if (dress) { levelPost(p, lv, s - .12, .12, gem); levelPost(p, lv, s - .12, s - .12, gem); if (lv >= 6) levelBanner(p, lv, .12, s - .12, gem); else levelPost(p, lv, .12, s - .12, gem); }
  // sunlight, a little texture, and snow on the roofs at Duckmas
  lightSprite(body, { snow: HOL.snow && t !== 'lawn' && t !== 'site', res: RS, foot: s * 8 * RS, cap: s > 1 ? 4 : 2.6 });
  // shadow + thick outline + body
  const out = mk(W * RS, H * RS), o = out.getContext('2d');
  o.scale(RS, RS);
  const q = painter(o, ax, ay), m = t === 'lawn' ? .1 : .18;
  if (!['lawn', 'fence', 'bush', 'stump', 'rock', 'tree'].includes(t)) {
    o.fillStyle = 'rgba(10,30,5,.22)';
    q.poly([q.P(m, m), q.P(s - m + .45, m + .1), q.P(s - m + .45, s - m + .25), q.P(m + .1, s - m + .25)], 'rgba(10,30,5,.22)', null);
  }
  o.setTransform(1, 0, 0, 1, 0, 0);
  const sil = mk(W * RS, H * RS), sg = sil.getContext('2d');
  sg.drawImage(body, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = INK; sg.fillRect(0, 0, sil.width, sil.height);
  const r = 1.6 * RS;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; o.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r); }
  o.drawImage(body, 0, 0);
  out.w = W; out.h = H; out.ax = ax; out.ay = ay;
  cache.set(k, out);
  return out;
}
// The same building, gilded: a gold wash that grows with each star (1 to 5), and a shine across it.
export function gildSprite(t, lv, n) {
  const k = 'gild:' + t + ':' + lv + ':' + n + (HOL.snow ? '*' : '');
  if (cache.has(k)) return cache.get(k);
  const src = buildingSprite(t, lv), c = mk(src.width, src.height), g = c.getContext('2d');
  const w = c.width, h = c.height, L = mk(w, h), l = L.getContext('2d');
  // a gold layer cut to the building's shape, blended as colour so the detail and shading stay, plus a shine band
  const lay = fill => { l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, w, h); l.fillStyle = fill; l.fillRect(0, 0, w, h); l.globalCompositeOperation = 'destination-in'; l.drawImage(src, 0, 0); };
  const gr = l.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ffe680'); gr.addColorStop(.5, '#f0b020'); gr.addColorStop(1, '#b87808');
  g.drawImage(src, 0, 0); lay(gr);
  g.globalCompositeOperation = 'color'; g.globalAlpha = Math.min(.9, .3 + .12 * n); g.drawImage(L, 0, 0);
  const sh = l.createLinearGradient(0, h, w, 0); sh.addColorStop(.4, 'rgba(255,250,220,0)'); sh.addColorStop(.5, 'rgba(255,250,220,1)'); sh.addColorStop(.6, 'rgba(255,250,220,0)'); lay(sh);
  g.globalCompositeOperation = 'screen'; g.globalAlpha = .12 + .06 * n; g.drawImage(L, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  c.w = src.w; c.h = src.h; c.ax = src.ax; c.ay = src.ay; cache.set(k, c);
  return c;
}

// ---- level dressing, shared by every building ----
// 1 bare ground · 2 gravel and wood posts · 3-4 stone pavers, stone pillars with lanterns from 4 ·
// 5-6 cut stone, a banner from 6 · 7-10 gem lamps (sparkles from 8, gold glow at 10) · 11-15 dark Void plaza, new gems.
function levelPad(p, lv, s, gem) {
  if (lv < 2) return;
  const [rim, mid] = gem ? [shade(gem, -.35), lv > 10 ? '#38475c' : '#8d8676'] : lv >= 5 ? ['#d8a830', '#c8c0b0'] : lv >= 3 ? ['#7a746a', '#a39c90'] : ['#9a8660', '#b8a47e'];
  p.flat(.04, .04, s - .08, s - .08, 0, rim, null); p.flat(.12, .12, s - .24, s - .24, 0, mid, null);
  if (lv >= 3) { const g = p.g; g.strokeStyle = 'rgba(32,20,12,.18)'; g.lineWidth = 1; g.beginPath(); for (let i = .62; i < s - .3; i += .5) { g.moveTo(...p.P(i, .12)); g.lineTo(...p.P(i, s - .12)); g.moveTo(...p.P(.12, i)); g.lineTo(...p.P(s - .12, i)); } g.stroke(); }
}
function levelPost(p, lv, u, v, gem) {
  if (lv < 2) return;
  if (gem) { p.box(u - .1, v - .1, .2, .2, 0, 9, lv > 9 ? '#f0c040' : '#6a625a'); p.ball(u, v, 12, 3.6, gem); return; }
  if (lv >= 4) { p.box(u - .1, v - .1, .2, .2, 0, 12, '#b8b0a2'); p.box(u - .12, v - .12, .24, .24, 12, 14, lv >= 5 ? '#f0c040' : '#9c968c'); p.ball(u, v, 17, 3, '#ffd04a'); return; }
  p.box(u - .06, v - .06, .12, .12, 0, 10, '#8a5a32'); p.box(u - .08, v - .08, .16, .16, 10, 12, lv >= 3 ? '#9c968c' : '#6a3c1e');
}
function levelBanner(p, lv, u, v, gem) {
  const H = 30 + (lv - 6) * 5, col = gem || '#d8402a', [x, y] = p.P(u, v, H);
  p.box(u - .05, v - .05, .1, .1, 0, H, lv > 9 ? '#f0c040' : '#5a4232');
  p.poly([[x, y], [x + 15, y + 4], [x, y + 9]], col); p.poly([[x, y + 1.5], [x + 8, y + 4], [x, y + 6.5]], shade(col, .35), null);
  p.ball(u, v, H + 2, 2.4, '#f0c040');
}
// Sparkles and a glow for the top levels, drawn every frame (a few arcs, so it stays cheap).
function levelShine(g, b, s, L, z, t) {
  const seed = b.x * 7.3 + b.y * 3.1;
  if (b.lv >= 10) { const [x, y] = L(s / 2, s / 2, 0); g.globalAlpha = .45 + .25 * Math.sin(t * 2 + seed); ell(g, x, y, s * HWI * 1.02 * z, s * HHI * 1.02 * z, null, b.lv > 10 ? GEM[b.lv] : '#ffd04a', 3 * z); g.globalAlpha = 1; }
  const n = b.lv >= 10 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const q = (t * .45 + i / n + seed) % 1, a = Math.sin(q * Math.PI);
    const [x, y] = L(.3 + ((i * 1.7 + seed) % 1) * (s - .6), .3 + ((i * 2.3 + seed * .7) % 1) * (s - .6), 30 + q * 50);
    g.globalAlpha = a; star(g, x, y, (2.5 + a * 2) * z, GEM[b.lv] || '#fff6c0'); g.globalAlpha = 1;
  }
}

const STONE = '#9c968c', DIRT = '#a8855a';
// An event decoration: its picture standing on a little stone plinth.
function trophy(p, pic) {
  p.cyl(.5, .5, .36, 0, 4, '#8a909c'); p.cyl(.5, .5, .3, 4, 8, '#b8bec8');
  const [x, y] = p.P(.5, .5, 8); p.g.drawImage(iconCanvas(pic), x - 24, y - 44, 48, 48);
}
export const DRAW = {
  hall(p, lv) {
    const T = tier(lv), wall = ['#cf9157', '#bdb5a6', '#ece5d6'][T], roof = lv > 10 ? ['#1b8c72', '#4347aa', '#208f98', '#ce5141', '#86accb'][lv - 11] || '#86accb' : lv >= 7 ? ['#1f8ab8', '#5a3ac8', '#c83a88', '#d8a020'][lv - 7] || '#d8a020' : lv >= 6 ? '#7a3ab0' : lv >= 5 ? '#c8302a' : ['#c8432c', '#b8382a'][T] || '#c8432c';
    const beam = ['#7a4a26', '#7f786c', '#b09048'][T];
    p.box(.15, .15, 3.7, 3.7, 0, 7, STONE, { top: '#b3ada3' });
    for (let i = 0; i < 4; i++) p.qL(.2 + i * .9, .2 + i * .9 + .02, 3.85, 0, 7, null, 'rgba(32,20,12,.35)');
    if (lv >= 3) { p.box(.25, .25, .95, .95, 7, 60, wall); p.pyramid(.15, .15, 1.15, 1.15, 60, 24, roof); }
    p.box(.55, .65, 2.9, 2.7, 7, 44, wall);
    for (let i = 0; i <= 4; i++) { p.qL(.55 + i * .7, .6 + i * .7, 3.35, 7, 44, beam, null); p.qR(.65 + i * .65, .7 + i * .65, 3.45, 7, 44, beam, null); }
    p.qL(.55, 3.45, 3.35, 24, 27, beam, null); p.qR(.65, 3.35, 3.45, 24, 27, beam, null);
    // door
    p.qL(1.55, 2.45, 3.35, 7, 30, '#4a2a16'); p.qL(1.65, 2.35, 3.35, 7, 27, lv >= 5 ? '#8a5a20' : '#6a3c1e');
    p.qL(1.98, 2.02, 3.35, 7, 27, '#3a2010', null);
    p.win('L', .75, 3.35, .5, 30, 38); p.win('L', 2.7, 3.35, .5, 30, 38);
    p.win('R', .95, 3.45, .5, 30, 38); p.win('R', 2.4, 3.45, .5, 30, 38); p.win('R', 1.7, 3.45, .4, 12, 20);
    p.gableU(.55, .65, 2.9, 2.7, 44, 30, roof, wall, .22);
    // chimney and emblem
    p.box(2.55, 1.05, .42, .42, 52, 80, '#a4553a'); p.box(2.5, 1.0, .52, .52, 80, 84, '#6a3424');
    const [ex, ey] = p.P(3.67, 2.0, 56); const g = p.g;
    g.fillStyle = INK; g.beginPath(); g.arc(ex, ey, 9.5, 0, 7); g.fill();
    g.fillStyle = TRIM[T]; g.beginPath(); g.arc(ex, ey, 8, 0, 7); g.fill();
    g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(ex, ey - 6); g.quadraticCurveTo(ex + 5, ey, ex, ey + 5); g.quadraticCurveTo(ex - 5, ey, ex, ey - 6); g.fill();
    g.fillStyle = '#ffd04a'; g.beginPath(); g.moveTo(ex, ey - 2); g.quadraticCurveTo(ex + 2.5, ey + 1, ex, ey + 4); g.quadraticCurveTo(ex - 2.5, ey + 1, ex, ey - 2); g.fill();
    if (lv >= 3) { p.box(.2, 2.85, .85, .85, 7, 54, wall); p.pyramid(.1, 2.75, 1.05, 1.05, 54, 22, roof); p.box(2.85, .2, .85, .85, 7, 54, wall); p.pyramid(2.75, .1, 1.05, 1.05, 54, 22, roof); p.win('L', .4, 3.7, .4, 34, 42); p.win('R', .4, 3.7, .4, 34, 42); }
    // Void Hall: a crystal beacon grows taller on the tower at each advanced tier.
    if (lv > 10) { const h = 80 + (lv - 10) * 3, c = GEM[lv]; p.cyl(.72, .72, .22, 76, h, '#34465d'); p.pyramid(.46, .46, .52, .52, h - 2, 20, c); p.ball(.72, .72, h + 19, 3, c); }
    if (lv >= 2) for (const [u, v] of [[3.55, 3.3], [3.3, 3.55]]) { p.box(u, v, .22, .22, 7, 16, TRIM[T]); p.ball(u + .11, v + .11, 19, 3.2, '#ffd04a'); }
    if (lv >= 5) { p.qL(.4, 3.6, 3.86, 4, 6.5, '#f0c040', null); p.qR(.4, 3.6, 3.86, 4, 6.5, '#d8a830', null); }
  },
  lumber(p, lv) {
    const T = tier(lv);
    p.flat(.1, .1, 1.8, 1.8, 0, DIRT, null);
    p.box(.2, .2, 1.05, 1.15, 0, 26, '#b07840');
    for (let i = 1; i < 5; i++) p.qL(.2, 1.25, 1.35, i * 5.2, i * 5.2 + .6, '#7a4c26', null);
    p.qL(.55, .9, 1.35, 0, 15, '#4a2a16');
    p.gableV(.2, .2, 1.05, 1.15, 26, 14, T ? '#7a8894' : '#6e4a2a', '#b07840');
    // sawhorse table
    p.box(.25, 1.45, 1.0, .38, 0, 9, '#8a5a30');
    // log pile
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) {
      const v = .35 + i * .38 + r * .19, h = 5 + r * 9.5, [x, y] = p.P(1.78, v, h), g = p.g;
      g.fillStyle = '#7a4a22'; g.beginPath(); g.ellipse(x - 10, y - 3, 10, 5, -.46, 0, 7); g.fill(); g.strokeStyle = 'rgba(32,20,12,.6)'; g.stroke();
      g.fillStyle = '#e0a868'; g.beginPath(); g.ellipse(x, y, 5.6, 5.6, 0, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = '#b07840'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.stroke();
    }
  },
  scrap(p, lv) {
    const T = tier(lv);
    p.flat(.1, .1, 1.8, 1.8, 0, '#8d8a80', null);
    p.box(.2, .25, 1.3, 1.15, 0, 24, '#7d8894');
    for (let i = 0; i < 6; i++) p.qL(.25 + i * .22, .27 + i * .22, 1.4, 0, 24, '#68727d', null);
    p.qL(.55, 1.05, 1.4, 0, 16, '#3a4048'); p.qL(.55, 1.05, 1.4, 8, 8.8, '#5a626e', null);
    p.box(.15, .2, 1.4, 1.25, 24, 28, T === 2 ? '#d8a830' : '#5a626e');
    p.cyl(1.15, .55, .14, 28, 44, '#4a525c');
    p.box(1.55, 1.35, .35, .35, 0, 10, '#a07040'); p.box(1.6, .95, .3, .3, 0, 8, '#a07040');
    const g = p.g, [x, y] = p.P(1.75, .45, 0);
    g.fillStyle = '#5a5f66'; g.beginPath(); g.moveTo(x - 18, y + 4); g.quadraticCurveTo(x - 4, y - 18, x + 14, y + 6); g.closePath(); g.fill(); g.strokeStyle = 'rgba(32,20,12,.6)'; g.stroke();
    g.fillStyle = '#c4ccd6'; g.fillRect(x - 6, y - 6, 4, 4); g.fillRect(x + 2, y - 3, 5, 3);
  },
  bbq(p, lv) {
    const T = tier(lv);
    p.flat(.1, .1, 1.8, 1.8, 0, '#b8a27a', null);
    p.box(.35, .4, 1.3, 1.05, 0, 14, '#b0573a');
    for (let i = 1; i < 3; i++) { p.qL(.35, 1.65, 1.45, i * 4.6, i * 4.6 + .5, '#8a3a24', null); p.qR(.4, 1.45, 1.65, i * 4.6, i * 4.6 + .5, '#7a3220', null); }
    p.qL(.7, 1.3, 1.45, 3, 10, '#2a1a12'); p.qL(.8, 1.2, 1.45, 3, 6, '#ff7a1a', null);
    p.box(.45, .5, 1.1, .85, 14, 16, '#3a3a3e');
    // smoker drum
    p.cyl(.95, .9, .42, 16, 30, T === 2 ? '#c8a030' : '#2e2e32', T === 2 ? '#e8c050' : '#4a4a50');
    p.cyl(1.25, .6, .08, 26, 44, '#3a3a3e');
    p.box(1.65, 1.2, .22, .22, 0, 18, '#8a5a30');
  },
  shed(p, lv) {
    const T = tier(lv), wall = ['#c0482e', '#b84a40', '#3a6ab0'][T];
    p.box(.2, .25, 1.55, 1.4, 0, 22, wall);
    p.qL(.55, 1.4, 1.65, 0, 17, '#f2e6cc'); p.qL(.62, 1.33, 1.65, 0, 15, shade(wall, -.15));
    const g = p.g, a = p.P(.62, 1.65, 0), b = p.P(1.33, 1.65, 15), c = p.P(1.33, 1.65, 0), d = p.P(.62, 1.65, 15);
    g.strokeStyle = '#f2e6cc'; g.lineWidth = 2; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.moveTo(...c); g.lineTo(...d); g.stroke();
    p.win('R', .55, 1.75, .5, 10, 16);
    p.gableU(.2, .25, 1.55, 1.4, 22, 16, '#6a4a3a', wall, .14);
    p.qL(.85, 1.1, 1.65, 26, 31, '#f2e6cc');
    p.box(1.85, 1.0, .1, .1, 0, 0, '#000');
  },
  lawn(p, lv) {
    const T = tier(lv), g = p.g;
    p.flat(.1, .1, 2.8, 2.8, 0, '#3f7a2a', null);
    for (let i = 0; i < 7; i++) p.flat(.15 + i * .4, .15, .2, 2.7, .5, i % 2 ? '#62b043' : '#6ebf4c', null);
    p.flat(.15, .15, 2.7, 2.7, .5, null, 'rgba(255,255,255,.7)');
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(...p.P(1.5, .15, .5)); g.lineTo(...p.P(1.5, 2.85, .5)); g.stroke();
    const [cx, cy] = p.P(1.5, 1.5, .5); g.beginPath(); g.ellipse(cx, cy, 14, 7, 0, 0, 7); g.stroke();
    // hoop at the back
    p.cyl(.4, 1.5, .06, 0, 40, '#5a626e');
    p.qR(1.15, 1.85, .5, 34, 50, '#f4f4f4'); p.qR(1.35, 1.65, .5, 37, 44, null, '#e84a30');
    const [hx, hy] = p.P(.72, 1.5, 36); g.strokeStyle = '#ff6a2a'; g.lineWidth = 2; g.beginPath(); g.ellipse(hx, hy, 7, 3, 0, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(hx + i * 3, hy); g.lineTo(hx + i * 2, hy + 7); g.stroke(); }
    // dummy, cones, bench
    p.cyl(2.2, .75, .13, 0, 6, '#6a4a2a'); p.cyl(2.2, .75, .17, 6, 22, '#c8874a'); p.ball(2.2, .75, 28, 6, '#e3c08a');
    for (const [u, v] of [[1.2, 2.4], [1.8, 2.4], [2.4, 2.4]]) { p.cyl(u, v, .07, 0, 7, '#ff7a1a'); }
    p.box(2.35, 1.25, .35, 1.0, 0, 6, T === 2 ? '#d8a830' : '#8a5a30');
    p.ball(1.0, 1.0, 4, 4, '#ff8a3a');
  },
  bunk(p, lv) {
    const T = tier(lv), wall = ['#3f72b8', '#5a6a80', '#2a4a8a'][T];
    p.flat(.1, .1, 2.8, 2.8, 0, '#9c8a62', null);
    p.box(.35, .4, 2.2, 1.85, 0, 26, wall);
    for (let i = 1; i < 5; i++) { p.qL(.35, 2.55, 2.25, i * 5.2, i * 5.2 + .6, shade(wall, -.2), null); p.qR(.4, 2.25, 2.55, i * 5.2, i * 5.2 + .6, shade(wall, -.35), null); }
    p.qL(1.25, 1.65, 2.25, 0, 18, '#4a2a16');
    p.win('L', .55, 2.25, .45, 9, 18); p.win('L', 1.9, 2.25, .45, 9, 18); p.win('R', .7, 2.55, .45, 9, 18); p.win('R', 1.55, 2.55, .45, 9, 18);
    p.gableV(.35, .4, 2.2, 1.85, 26, 20, T === 2 ? '#d8a830' : '#24467a', wall, .2);
    p.box(.5, 1.0, .3, .3, 30, 44, '#7a7066');
    // log seats around the campfire
    p.box(2.55, 2.45, .3, .15, 0, 4, '#8a5a30'); p.box(2.3, 2.75, .15, .2, 0, 4, '#8a5a30');
    p.cyl(2.55, 2.75, .14, 0, 2, '#5a5550');
  },
  garage(p, lv) {
    // a big two-door garage with a gear sign and a workbench out front
    const T = tier(lv), wall = ['#d8c8a8', '#b8b8c0', '#e8c060'][T];
    p.flat(.1, .1, 2.8, 2.8, 0, '#8a8478', null);
    p.box(.3, .35, 2.3, 1.9, 0, 28, wall);
    p.qL(.5, 1.45, 2.25, 0, 20, '#5a626e'); p.qL(1.6, 2.45, 2.25, 0, 20, '#5a626e');
    for (let i = 1; i < 5; i++) { p.qL(.5, 1.45, 2.25, i * 4, i * 4 + .8, '#8f98a6', null); p.qL(1.6, 2.45, 2.25, i * 4, i * 4 + .8, '#8f98a6', null); }
    p.win('R', .7, 2.6, .5, 11, 19);
    p.gableU(.3, .35, 2.3, 1.9, 28, 18, T === 2 ? '#c89820' : '#5a6a7a', wall, .16);
    // gear sign on the roof
    const g = p.g, [cx, cy] = p.P(1.45, 1.3, 58);
    g.fillStyle = '#20140c'; g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.fill();
    g.fillStyle = '#f2c03a'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.fillRect(cx + Math.cos(a) * 8 - 2.5, cy + Math.sin(a) * 8 - 2.5, 5, 5); }
    g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill(); g.fillStyle = '#20140c'; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill();
    p.box(2.6, .6, .3, .9, 0, 9, '#8a5a30'); p.box(2.62, .7, .2, .25, 9, 13, '#e8402a');
    p.cyl(2.75, 1.85, .14, 0, 11, '#3a6ae0');
  },
  maptable(p, lv) {
    const T = tier(lv);
    p.flat(.1, .1, 1.8, 1.8, 0, '#b8a27a', null);
    for (const [u, v] of [[.3, .3], [1.6, .3], [.3, 1.6], [1.6, 1.6]]) if (!(u > 1 && v > 1)) p.box(u, v, .1, .1, 0, 34, '#6a4a2a');
    p.box(.5, .5, 1.0, 1.0, 0, 11, '#8a5a32');
    p.flat(.55, .55, .9, .9, 11.5, '#ecdcae');
    p.flat(.65, .6, .3, .3, 11.6, '#6ab07a', null); p.flat(1.05, .95, .3, .35, 11.6, '#5a9ad8', null); p.flat(.7, 1.1, .2, .2, 11.6, '#6ab07a', null);
    p.box(1.6, 1.6, .1, .1, 0, 34, '#6a4a2a');
    const c = T === 2 ? ['#f0c040', '#fff0b0', '#c89820', '#e8b830'] : ['#d84a32', '#f4ece0', '#a8301e', '#e8e0d0'];
    p.pyramid(.15, .15, 1.7, 1.7, 34, 18, null, c);
  },
  fountain(p, lv) {
    // a soda fountain: a round pool of fizz with a big cup in the middle
    const T = tier(lv), stone = ['#b8b0a2', '#9ab0c4', '#f0d890'][T];
    p.cyl(1, 1, .66, 0, 9, stone, shade(stone, .25)); p.cyl(1, 1, .56, 8, 9, '#7a3a1e', '#a8542a');
    p.cyl(1, 1, .2, 9, 26, stone); p.cyl(1, 1, .36, 26, 31, stone, '#a8542a');
    if (T) { p.cyl(1, 1, .12, 31, 42, stone); p.cyl(1, 1, .24, 42, 46, stone, '#a8542a'); }
  },
  well(p, lv) {
    // a round stone well with a gold rim, a pool of Glimmer, a peaked roof on two posts and a bucket
    const T = tier(lv), stone = ['#b8b0a2', '#a8b4c8', '#e8dcc0'][T], gold = '#f2c03a', g = p.g;
    p.box(.12, .12, 1.76, 1.76, 0, 4, STONE, { top: lv >= 11 ? '#3a3f5a' : '#b0aa9e' });
    p.cyl(1, 1, .62, 4, 22, stone, shade(stone, .2)); p.cyl(1, 1, .64, 22, 25, gold, '#ffe68a'); p.cyl(1, 1, .5, 24, 25, '#fff2a8', '#fff6c8');
    const [cx, cy] = p.P(1, 1); const gr = g.createRadialGradient(cx, cy - 25, 1, cx, cy - 25, 30); gr.addColorStop(0, 'rgba(255,250,210,.95)'); gr.addColorStop(1, 'rgba(255,214,90,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy - 25, 30, 15, 0, 0, 7); g.fill();
    for (const [u, v] of [[.5, .5], [1.5, 1.5]]) p.box(u - .07, v - .07, .14, .14, 24, 62, '#7a4a26');
    p.gableU(.35, .35, 1.3, 1.3, 62, 20, T ? '#3a2a6a' : '#8a3a2a', '#5a3420');
    const [rx, ry] = p.P(1, 1, 84); circ(g, rx, ry, 4, gold); star(g, rx, ry - 9, 5, '#fff6c0');
    const [bx, by] = p.P(1.05, 1.05, 40); g.strokeStyle = '#3a2614'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx, by - 18); g.lineTo(bx, by - 4); g.stroke();
    g.fillStyle = '#a8742a'; g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(bx - 6, by - 4); g.lineTo(bx + 6, by - 4); g.lineTo(bx + 4, by + 6); g.lineTo(bx - 4, by + 6); g.closePath(); g.fill(); g.stroke();
    for (let i = 0; i < 2 + T * 2; i++) { const a = i * 2.3, [x, y] = p.P(1 + Math.cos(a) * .3, 1 + Math.sin(a) * .3, 30 + (i % 3) * 7); star(g, x, y, 2.4 + (i % 2), i % 2 ? '#fff6c0' : '#ffd86a'); }
  },
  amp(p, lv) {
    // two guitar cabinets with a head on top
    const T = tier(lv), c = ['#2e2a30', '#3a2430', '#2a2440'][T], trim = ['#c8b48c', '#c4ccd6', '#f0c040'][T], g = p.g;
    p.box(.15, .15, 1.7, 1.7, 0, 5, STONE, { top: '#b0aa9e' });
    p.box(.35, .45, 1.3, 1.0, 5, 33, c); p.box(.35, .45, 1.3, 1.0, 33, 60, c); p.box(.45, .55, 1.1, .8, 60, 73, '#c8302a');
    for (const h of [5, 33]) {
      p.qL(.42, 1.58, 1.45, h + 2, h + 25, '#5a5048', trim);
      for (const u of [.72, 1.28]) { const [x, y] = p.P(u, 1.45, h + 13.5); ell(g, x, y, 7.5, 9.5, '#1a1418', INK, 1.2, -.25); ell(g, x, y, 3, 4, trim, null); }
    }
    p.qL(.5, 1.5, 1.35, 62, 70, '#f4e6bc'); for (let i = 0; i < 5; i++) { const [x, y] = p.P(.6 + i * .2, 1.35, 66); circ(g, x, y, 2, '#2a1a12', null); }
  },
  data(p, lv) {
    // rows of server racks on a raised floor, with a dish
    const T = tier(lv), c = ['#3a4654', '#2e3c5a', '#3a2e5a'][T];
    p.box(.15, .15, 2.7, 2.7, 0, 6, '#8a94a2', { top: '#c0c8d2' });
    for (let i = 1; i < 6; i++) { p.flat(.15 + i * .45, .15, .02, 2.7, 6.2, '#98a2b0', null); p.flat(.15, .15 + i * .45, 2.7, .02, 6.2, '#98a2b0', null); }
    const rack = (u, v, h) => {
      p.box(u, v, 1.05, .6, 6, h, c);
      for (let y = 10; y < h - 4; y += 6) { p.qL(u + .08, u + .97, v + .6, y, y + 4, '#161e2a', null); p.qR(v + .08, v + .52, u + 1.05, y, y + 4, '#0e141e', null); }
      p.qL(u, u + 1.05, v + .6, h - 3, h, TRIM[T], null);
    };
    rack(.35, .35, 58); rack(1.6, .35, 58); rack(.35, 1.25, 50); rack(1.6, 1.25, 50); rack(.35, 2.1, 34);
    p.cyl(2.15, 2.3, .07, 6, 24, '#6a7482');
    const g = p.g, [x, y] = p.P(2.15, 2.3, 28); ell(g, x, y, 12, 8, '#e8eef4', INK, 1.2, -.5); ell(g, x + 1, y - 1, 8, 5, '#b8c4d0', null, 0, -.5); stick(g, x, y, x + 8, y - 9, 2, '#6a7482'); circ(g, x + 8, y - 9, 2.4, '#e8402a', INK, 1);
  },
  lodge(p, lv) {
    // a log cabin with a target out front
    const T = tier(lv), log = ['#a8703a', '#8a6a4a', '#b0583a'][T];
    p.flat(.1, .1, 1.8, 1.8, 0, '#7a9a4a', null);
    p.box(.25, .3, 1.35, 1.1, 0, 24, log);
    for (let i = 1; i < 5; i++) { p.qL(.25, 1.6, 1.4, i * 4.8, i * 4.8 + .9, shade(log, -.35), null); p.qR(.3, 1.4, 1.6, i * 4.8, i * 4.8 + .9, shade(log, -.5), null); }
    p.qL(.7, 1.1, 1.4, 0, 16, '#4a2a16'); p.win('R', .6, 1.6, .5, 10, 18);
    p.gableU(.25, .3, 1.35, 1.1, 24, 18, ['#3f7a3a', '#2f6a5a', '#c89820'][T], log, .18);
    p.box(.5, .55, .26, .26, 32, 50, '#8a8074');
    const g = p.g, [x, y] = p.P(1.72, 1.6, 12); stick(g, x - 4, y + 13, x, y, 2, '#6a4426'); stick(g, x + 5, y + 12, x, y, 2, '#6a4426');
    for (const [r, c] of [[9, '#f4ece0'], [6.4, '#e8402a'], [3.8, '#f4ece0'], [1.8, '#e8402a']]) ell(g, x, y, r * .8, r, c, r > 8 ? INK : null, 1.2);
  },
  arc(p, lv) {
    turretBase(p, lv, '#59647d');
    p.box(.52, .52, .96, .96, 12, 19, '#38516b', { top: '#9ac7d7' });
    p.cyl(1, 1, .33, 19, 50, '#576a89', '#a9c6df');
    for (const h of [23, 30, 38, 46]) p.cyl(1, 1, .52, h, h + 3, '#b27d4f', '#e9bf7d');
    for (const [x,y] of [[.52,.52],[1.48,.52],[.52,1.48],[1.48,1.48]]) p.cyl(x,y,.12,11,29,'#586079');
  },
  gravity(p, lv) {
    turretBase(p, lv, '#65577c');
    p.box(.5,.5,1,1,12,18,'#493e60',{ top: '#a79dc4' });
    p.cyl(1,1,.65,18,23,'#3e335f','#756a9f'); p.cyl(1,1,.31,23,37,'#796ca8','#aa9acb');
    for (const [x,y] of [[.46,.46],[1.54,.46],[.46,1.54],[1.54,1.54]]) {
      p.box(x-.13,y-.13,.26,.26,16,36,'#51476d'); p.ball(x,y,39,4,'#ceb9ff');
    }
  },
  gerald(p, lv) { turretBase(p, lv, '#8a8478'); },
  clap(p, lv) { turretBase(p, lv, '#7a8090'); },
  paint(p, lv) { turretBase(p, lv, '#8a8478'); p.cyl(1.0, 1.0, .42, 12, 26, '#e86aa8', '#f4a0c8'); p.cyl(1.0, 1.0, .2, 26, 29, '#c84a88'); },
  flak(p, lv) { turretBase(p, lv, '#8a6a5a'); p.box(.7, .7, .6, .6, 14, 24, '#5a3a7a'); },
  laser(p, lv) {
    const T = tier(lv);
    p.box(.2, .2, 1.6, 1.6, 0, 8, STONE, { top: '#b3ada3' });
    p.box(.55, .55, .9, .9, 8, 16, '#4a5a4a');
    p.pyramid(.62, .62, .76, .76, 16, 40, null, ['#3e5a42', '#58805c', '#263a2a', '#33503a']);
    p.cyl(1.0, 1.0, .18, 48, 52, TRIM[T]);
  },
  throne(p, lv) {
    p.box(.1, .1, 3.8, 3.8, 0, 8, '#5a3a7a', { top: '#7a5a9a' });
    p.box(.45, .45, 3.1, 3.1, 8, 16, '#6a3a8a', { top: '#8a5aaa' });
    p.qL(1.3, 2.7, 3.55, 8, 16, '#c8302a'); p.flat(1.3, 3.0, 1.4, .9, 8.1, '#c8302a', null);
    p.box(.8, .8, 2.4, .6, 16, 66, '#e3b23a'); p.box(.8, .8, .5, 2.4, 16, 40, '#e3b23a');
    p.box(.8, 1.4, 2.4, 1.6, 16, 26, '#d8a030');
    p.ball(1.0, 1.0, 70, 5, '#ff5a5a'); p.ball(3.0, 1.0, 70, 5, '#5aa0ff');
    // the duck king
    const g = p.g, [x, y] = p.P(2.1, 2.1, 30);
    const blob = (bx, by, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(bx, by, rx, ry, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(32,20,12,.7)'; g.lineWidth = 1.2; g.stroke(); };
    blob(x, y, 26, 20, '#f4d35e'); blob(x - 12, y - 2, 12, 8, '#e8c040');
    blob(x + 8, y - 26, 14, 14, '#f4d35e');
    g.fillStyle = '#ff8a1a'; g.beginPath(); g.ellipse(x + 22, y - 23, 9, 4, .1, 0, 7); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(x + 12, y - 29, 2.4, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 6, y - 35); g.lineTo(x + 16, y - 32); g.stroke();
    g.fillStyle = '#f0c040'; g.beginPath(); g.moveTo(x - 2, y - 38); g.lineTo(x - 2, y - 50); g.lineTo(x + 3, y - 44); g.lineTo(x + 8, y - 53); g.lineTo(x + 13, y - 44); g.lineTo(x + 18, y - 50); g.lineTo(x + 18, y - 38); g.closePath(); g.fill(); g.stroke();
  },
  rock(p, lv, s) {
    const g = p.g;
    for (const [u, v, r, c] of [[.75, .8, 17, '#8a8a8e'], [1.25, 1.15, 14, '#9a9a9e'], [.7, 1.35, 10, '#7a7a80']]) {
      const [x, y] = p.P(u, v, 4);
      g.fillStyle = c; g.beginPath(); g.moveTo(x - r, y + r * .4); g.lineTo(x - r * .8, y - r * .5); g.lineTo(x - r * .1, y - r); g.lineTo(x + r * .8, y - r * .6); g.lineTo(x + r, y + r * .3); g.lineTo(x + r * .3, y + r * .6); g.closePath(); g.fill(); g.strokeStyle = 'rgba(32,20,12,.6)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(x - r * .8, y - r * .5); g.lineTo(x - r * .1, y - r); g.lineTo(x + r * .1, y - r * .3); g.closePath(); g.fill();
    }
  },
  tree(p) {
    const g = p.g, [x, y] = p.P(1, 1, 0);
    p.cyl(1, 1, .14, 0, 22, '#6a4426');
    const blob = (bx, by, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); };
    blob(x, y - 44, 24, '#2f6e2a'); blob(x - 14, y - 34, 17, '#2f6e2a'); blob(x + 14, y - 35, 17, '#2f6e2a');
    blob(x, y - 46, 21, '#4a9a3a'); blob(x - 13, y - 36, 14, '#43902f'); blob(x + 13, y - 37, 14, '#43902f');
    blob(x - 6, y - 53, 10, '#6abd52'); blob(x + 8, y - 44, 6, '#7ccc60');
  },
  bush(p) {
    const g = p.g, [x, y] = p.P(.5, .5, 0);
    const blob = (bx, by, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); };
    blob(x - 6, y - 6, 9, '#2f7a2a'); blob(x + 6, y - 6, 9, '#2f7a2a'); blob(x, y - 11, 10, '#3f9a34');
    blob(x - 3, y - 14, 5, '#5ab84a'); blob(x + 5, y - 8, 2, '#e84a5a'); blob(x - 6, y - 4, 2, '#e84a5a'); blob(x + 1, y - 15, 2, '#e84a5a');
  },
  // ---- decorations bought with Golden Ducks ----
  statue(p) {
    p.flat(.1, .1, 1.8, 1.8, 0, '#b8b0a2', null);
    p.box(.6, .6, .8, .8, 0, 16, '#9c968c', { top: '#c8c0b2' });
    const g = p.g, [x, y] = p.P(1, 1, 16), st = '#d8d2c4';
    ell(g, x, y - 18, 10, 14, st, INK, 1.3); circ(g, x, y - 38, 8, st, INK, 1.3);
    stick(g, x + 8, y - 22, x + 18, y - 40, 3, st); stick(g, x + 18, y - 40, x + 18, y - 52, 2.4, '#b8b2a4');
    g.fillStyle = '#f0c040'; g.beginPath(); g.moveTo(x - 6, y - 44); g.lineTo(x - 6, y - 50); g.lineTo(x - 3, y - 47); g.lineTo(x, y - 52); g.lineTo(x + 3, y - 47); g.lineTo(x + 6, y - 50); g.lineTo(x + 6, y - 44); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
  },
  flowers(p) {
    p.box(.15, .15, .7, .7, 0, 5, '#8a5a32', { top: '#5a3a1e' });
    const g = p.g, [x, y] = p.P(.5, .5, 5);
    for (const [dx, dy, c] of [[-6, -6, '#e84a5a'], [5, -8, '#ffd04a'], [0, -12, '#c84ad8'], [-2, -3, '#ff8ab4'], [7, -2, '#5ab4ff']]) { stick(g, x + dx, y + 2, x + dx, y + dy, 1.2, '#3f8a34'); circ(g, x + dx, y + dy, 3.2, c, INK, .8); circ(g, x + dx, y + dy, 1.1, '#fff4d8', null, 0); }
  },
  lamp(p) {
    p.cyl(.5, .5, .14, 0, 3, '#4a4a52');
    p.cyl(.5, .5, .05, 3, 40, '#2a2a30');
    const g = p.g, [x, y] = p.P(.5, .5, 44);
    g.globalAlpha = .3; circ(g, x, y, 12, '#ffe27a', null, 0); g.globalAlpha = 1;
    g.fillStyle = '#ffe27a'; g.fillRect(x - 4, y - 5, 8, 9); g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(x - 4, y - 5, 8, 9);
    g.fillStyle = '#2a2a30'; g.beginPath(); g.moveTo(x - 6, y - 5); g.lineTo(x, y - 11); g.lineTo(x + 6, y - 5); g.closePath(); g.fill();
  },
  arch(p) {
    p.flat(.1, .1, 1.8, 1.8, 0, '#9a8a6a', null);
    for (const [u, v] of [[.35, .9], [1.45, .9]]) p.box(u, v, .2, .2, 0, 38, '#c8b08a', { top: '#e0cca4' });
    const g = p.g, [a, b] = p.P(.45, 1, 38), [c, d] = p.P(1.55, 1, 38);
    g.strokeStyle = '#3f8a34'; g.lineWidth = 7; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2, Math.min(b, d) - 26, c, d); g.stroke();
    for (let i = 0; i <= 6; i++) { const t = i / 6, x = (1 - t) ** 2 * a + 2 * (1 - t) * t * (a + c) / 2 + t * t * c, y = (1 - t) ** 2 * b + 2 * (1 - t) * t * (Math.min(b, d) - 26) + t * t * d; circ(g, x, y - 2, 2.6, ['#e84a5a', '#ffd04a', '#ff8ab4'][i % 3], INK, .7); }
  },
  stump(p) { p.cyl(.5, .5, .25, 0, 7, '#7a4a26', '#d8a868'); const [x, y] = p.P(.5, .5, 7); p.g.strokeStyle = '#a07040'; p.g.beginPath(); p.g.ellipse(x, y, 5, 2.5, 0, 0, 7); p.g.stroke(); },
  site(p, lv, s) {
    p.flat(.1, .1, s - .2, s - .2, 0, DIRT, null);
    for (let i = 0; i < s * 2; i++) for (let j = 0; j < s * 2; j++) if ((i * 7 + j * 3) % 5 === 0) p.flat(.2 + i * .45, .2 + j * .45, .12, .12, .2, '#8a6a42', null);
    const h = 18 + s * 6;
    for (const [u, v] of [[.25, .25], [s - .35, .25], [.25, s - .35], [s - .35, s - .35]]) p.box(u, v, .1, .1, 0, h, '#c8a060');
    p.box(.25, .25, s - .5, .08, h - 3, h, '#c8a060'); p.box(.25, .25, .08, s - .5, h - 3, h, '#c8a060');
    p.box(s - .35, .25, .08, s - .5, h - 3, h, '#c8a060'); p.box(.25, s - .35, s - .5, .08, h - 3, h, '#c8a060');
    p.box(.5, s - .9, .9, .35, 0, 5, '#b07840'); p.box(.55, s - .85, .8, .25, 5, 9, '#c88a50');
  },
};
function turretBase(p, lv, col) {
  const T = tier(lv);
  p.box(.15, .15, 1.7, 1.7, 0, 6, STONE, { top: '#b0aa9e' });
  for (let i = 0; i < 4; i++) { p.qL(.15 + i * .42, .17 + i * .42, 1.85, 0, 6, null, 'rgba(32,20,12,.35)'); p.qR(.15 + i * .42, .17 + i * .42, 1.85, 0, 6, null, 'rgba(32,20,12,.35)'); }
  p.cyl(1, 1, .62, 6, 14, col, shade(col, .3));
  p.cyl(1, 1, .4, 14, 16, T === 2 ? '#f0c040' : T ? '#aab4c0' : '#6a5a48');
}

// ---- live parts ----
export const HEAD_H = { arc: 54, gravity: 52, gerald: 24, clap: 25, paint: 33, flak: 30, laser: 64, hall: 84, throne: 74 };
function dirOf(a) { const dx = Math.cos(a) - Math.sin(a), dy = (Math.cos(a) + Math.sin(a)) / 2, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, l / 1.414]; }
function circ(g, x, y, r, c, line = INK, lw = 1.5) { g.beginPath(); g.arc(x, y, Math.max(.1, r), 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function ell(g, x, y, rx, ry, c, line = INK, lw = 1.5, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function stick(g, x1, y1, x2, y2, w, c, cap = 'round') { g.lineCap = cap; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.lineCap = 'butt'; }

function turretHead(g, kind, lv, x, y, z, a, fire) {
  const [dx, dy, f] = dirOf(a), T = tier(lv), behind = dy < -.1;
  const body = () => {
    if (kind === 'gerald' || kind === 'hall') {
      const c = kind === 'hall' ? '#5a626e' : ['#c8402a', '#7a8898', '#e8b030'][T], r = (kind === 'hall' ? 8 : 11) * z;
      ell(g, x, y, r, r * .85, c); ell(g, x - r * .3, y - r * .35, r * .45, r * .3, 'rgba(255,255,255,.35)', null);
    } else if (kind === 'clap') {
      ell(g, x, y, 13 * z, 11 * z, ['#3a6ae0', '#6a7aa0', '#e8b030'][T]); ell(g, x - 4 * z, y - 5 * z, 5 * z, 3 * z, 'rgba(255,255,255,.35)', null);
    } else if (kind === 'flak') {
      ell(g, x, y, 10 * z, 7 * z, ['#6a4a9a', '#7a8898', '#e8b030'][T]);
    } else if (kind === 'paint') {
      ell(g, x, y, 6 * z, 5 * z, '#e8e8ee');
    }
  };
  const barrel = () => {
    if (kind === 'gerald' || kind === 'hall') {
      const L = (kind === 'hall' ? 14 : 22) * z * f, ex = x + dx * L, ey = y + dy * L;
      stick(g, x, y, ex, ey, 8 * z, INK); stick(g, x, y, ex, ey, 5.5 * z, '#3a3a42');
      const nx = -dy, ny = dx;
      for (const o of [-1.6, 0, 1.6]) stick(g, x + nx * o * z, y + ny * o * z, ex + nx * o * z, ey + ny * o * z, 1.1 * z, '#c4ccd6');
      if (fire) { circ(g, ex + dx * 3 * z, ey + dy * 3 * z, 5 * z, '#fff3a0', null); circ(g, ex + dx * 3 * z, ey + dy * 3 * z, 2.5 * z, '#fff', null); }
    } else if (kind === 'clap') {
      const L = 16 * z * f, ex = x + dx * L, ey = y + dy * L;
      stick(g, x, y, ex, ey, 14 * z, INK); stick(g, x, y, ex, ey, 11 * z, '#2a3a7a');
      const nx = -dy, ny = dx, k = fire ? 2 : 4.5;
      circ(g, ex + nx * k * z, ey + ny * k * z, 5 * z, '#ffd0a0'); circ(g, ex - nx * k * z, ey - ny * k * z, 5 * z, '#ffd0a0');
      if (fire) circ(g, ex + dx * 6 * z, ey + dy * 6 * z, 7 * z, null, '#bcd4ff', 2 * z);
    } else if (kind === 'flak') {
      // a rack of three firework rockets, always tipped up at the sky
      const ux = dx * .55, uy = dy * .3 - .85;
      for (const [i, c] of [[-1, '#e8402a'], [0, '#ffd04a'], [1, '#3a8ae0']]) {
        const bx = x + i * 7 * z, ex = bx + ux * 19 * z, ey = y + uy * 19 * z;
        stick(g, bx, y, ex, ey, 7.5 * z, INK, 'butt'); stick(g, bx, y, ex, ey, 5 * z, '#f4ece0', 'butt'); circ(g, ex, ey, 3.6 * z, c, INK, 1.2 * z);
        if (fire && i === 0) circ(g, bx, y, 7 * z, '#fff3a0', null);
      }
    } else if (kind === 'paint') {
      const L = 20 * z * f, ex = x + dx * L, ey = y + dy * L;
      stick(g, x, y, ex, ey, 5 * z, INK); stick(g, x, y, ex, ey, 3 * z, '#e8e8ee'); circ(g, ex, ey, 2.6 * z, '#e86aa8');
      if (fire) for (let i = 0; i < 3; i++) circ(g, ex + dx * (5 + i * 4) * z, ey + dy * (5 + i * 4) * z, (3 - i * .6) * z, '#e86aa8', null);
    }
  };
  if (behind) { barrel(); body(); } else { body(); barrel(); }
}

// Moving parts on top of a building's sprite. (sx, sy) = screen position of the footprint's top corner.
export function drawLive(g, b, sx, sy, z, t) {
  const s = b.s || B[b.t].size, L = (u, v, h = 0) => [sx + (u - v) * HWI * z, sy + ((u + v) * HHI - h) * z];
  const seed = b.x * 7.3 + b.y * 3.1, idle = b.aim == null ? Math.sin(t * .5 + seed) * 2.2 + seed : b.aim;
  const fire = b.def && b.cd > b.def.rate - .07 && !b.stun && !b.off;
  switch (b.t) {
    case 'gerald': case 'clap': case 'paint': case 'flak': { const [x, y] = L(s / 2, s / 2, HEAD_H[b.t]); turretHead(g, b.t, b.lv, x, y, z, idle, fire); break; }
    case 'arc': {
      const [x,y] = L(1, 1, 54), col = fire ? '#ffffff' : '#9ee9ff';
      g.save(); g.globalAlpha = .25 + .12 * Math.sin(t * 8); circ(g,x,y,16*z,col,null); g.restore();
      circ(g,x,y,8*z,'#6388b2',INK,1.5*z); circ(g,x-1.5*z,y-2*z,5*z,col,null);
      for (let i=0; i<3; i++) { const a=t*(fire?13:2)+i*2.094; g.strokeStyle = col; g.lineWidth = 1.6*z; g.beginPath(); g.moveTo(x,y); g.lineTo(x+Math.cos(a)*9*z,y+Math.sin(a)*6*z); g.lineTo(x+Math.cos(a+.4)*14*z,y+Math.sin(a+.4)*11*z); g.stroke(); }
      break;
    }
    case 'gravity': {
      const [x,y] = L(1, 1, 52 + Math.sin(t * 2 + seed) * 2), radius = fire ? 15 : 11;
      g.save(); g.translate(x,y); g.rotate(t*.6);
      ell(g,0,0, radius*z, 5*z, null,'#d3a0ff',2.8*z); g.rotate(1.6); ell(g,0,0,radius*z,5*z,null,'#9d87ff',2.2*z); g.restore();
      circ(g,x,y,8*z,'#211738','#e0b5ff',1.5*z); circ(g,x-2*z,y-2*z,3*z,'#574394',null);
      break;
    }
    case 'hall': {
      { const [x, y] = L(2, 2, HEAD_H.hall); turretHead(g, 'hall', b.lv, x, y, z, idle, fire); }
      const [fx, fy] = L(.7, 1.2, 108);
      flag(g, fx, fy, z, t + seed, HALL_FLAG.c);
      break;
    }
    case 'laser': {
      const [x, y] = L(1, 1, HEAD_H.laser + Math.sin(t * 2 + seed) * 2), hot = b.def ? Math.max(0, (b.cd || 0) / b.def.rate) : 0;
      const col = hot > .6 ? '#ff6a3a' : '#7aff8a';
      g.globalAlpha = .35 + .15 * Math.sin(t * 4); circ(g, x, y, 15 * z, col, null); g.globalAlpha = 1;
      g.beginPath(); g.moveTo(x, y - 13 * z); g.lineTo(x + 7 * z, y); g.lineTo(x, y + 11 * z); g.lineTo(x - 7 * z, y); g.closePath();
      g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5 * z; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(x, y - 10 * z); g.lineTo(x - 4 * z, y); g.lineTo(x, y - 2 * z); g.closePath(); g.fill();
      break;
    }
    case 'lumber': {
      const [x, y] = L(.75, 1.64, 12), a = t * (b.fresh ? 0 : 9);
      ell(g, x, y, 8 * z, 4 * z, '#c4ccd6');
      for (let i = 0; i < 8; i++) { const q = a + i * Math.PI / 4; circ(g, x + Math.cos(q) * 8 * z, y + Math.sin(q) * 4 * z, 1.4 * z, '#e8eef4', null); }
      circ(g, x, y, 1.6 * z, '#5a626e', null);
      break;
    }
    case 'scrap': {
      const [x, y] = L(.8, 1.4, 30), a = t * 1.6;
      g.save(); g.translate(x, y); g.scale(1, .9); g.rotate(a);
      g.fillStyle = INK; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-2.6 * z, -10 * z, 5.2 * z, 5 * z); g.restore(); }
      circ(g, 0, 0, 7.5 * z, '#e3b23a'); circ(g, 0, 0, 2.6 * z, '#5a626e');
      g.restore();
      smoke(g, ...L(1.15, .55, 46), z, t, seed, 'rgba(120,120,130,');
      break;
    }
    case 'bbq': {
      if (!b.fresh) smoke(g, ...L(1.25, .6, 46), z, t, seed, 'rgba(235,235,235,');
      const [x, y] = L(1.0, 1.45, 6); g.globalAlpha = .6 + .4 * Math.sin(t * 13 + seed); circ(g, x, y, 3 * z, '#ffd04a', null); g.globalAlpha = 1;
      break;
    }
    case 'bunk': {
      const [x, y] = L(2.55, 2.75, 3), fl = Math.sin(t * 14 + seed) * 1.5 * z;
      circ(g, x, y - 5 * z, 6 * z + fl * .3, '#ff7a1a', null); circ(g, x + fl * .5, y - 8 * z, 3.6 * z, '#ffd04a', null);
      smoke(g, x, y - 12 * z, z * .6, t, seed, 'rgba(200,200,200,');
      const [fx, fy] = L(2.9, .5, 0); stick(g, fx, fy, fx, fy - 54 * z, 2 * z, '#5a626e'); flag(g, fx, fy - 54 * z, z, t + seed, '#3a6ae0');
      break;
    }
    case 'fountain': {
      const T = tier(b.lv), top = T ? 47 : 32, [x, y] = L(1, 1, top);
      if (!b.fresh) for (let i = 0; i < 10; i++) {
        const q = (t * .9 + i / 10) % 1, a = i * 2.4 + seed, r = q * 17 * z, up = Math.sin(q * Math.PI) * 13 - q * q * (top - 8);
        circ(g, x + Math.cos(a) * r, y + Math.sin(a) * r * .5 - up * z, (2.6 - q) * z, i % 3 ? '#d88a4a' : '#fff0d8', null);
      }
      for (let i = 0; i < 3; i++) { const q = (t * .6 + i / 3 + seed) % 1; g.globalAlpha = 1 - q; const [a, c] = L(1 + Math.cos(i * 2.1) * .4, 1 + Math.sin(i * 2.1) * .4, 10); circ(g, a, c, (1 + q * 4) * z, null, '#ffe0b8', z); g.globalAlpha = 1; }
      break;
    }
    case 'amp': {
      const k = Math.max(0, Math.sin(t * 8 + seed)); if (b.fresh) break;
      for (const h of [18.5, 46.5]) for (const u of [.72, 1.28]) { const [x, y] = L(u, 1.45, h); ell(g, x, y, (2.5 + k * 1.6) * z, (3.4 + k * 2) * z, '#8a7a68', null, 0, -.25); }
      const q = (t * 1.3 + seed) % 1, [x, y] = L(1, 1.2, 80 + q * 16); g.globalAlpha = 1 - q; note(g, x + Math.sin(q * 6) * 5 * z, y, z * 1.3, '#ffd04a'); g.globalAlpha = 1;
      break;
    }
    case 'data': {
      if (b.fresh) break;
      for (const [u0, v, h0, n] of [[.35, 1.85, 10, 6], [1.6, 1.85, 10, 6], [.35, 2.7, 10, 4]]) for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) {
        const on = Math.sin(t * (3 + (i * 7 + j * 5) % 6) + i * 2.3 + j * 1.7 + u0 * 9 + seed) > 0; if (!on) continue;
        const [x, y] = L(u0 + .2 + i * .2, v, h0 + 2 + j * 6); g.fillStyle = ['#6aff7a', '#5ad8ff', '#ffd04a', '#ff5a3a'][(i + j) % 4]; g.fillRect(x - 1.2 * z, y - 1.2 * z, 2.4 * z, 2.4 * z);
      }
      break;
    }
    case 'lodge': { if (!b.fresh) smoke(g, ...L(.63, .68, 52), z * .8, t, seed, 'rgba(220,220,220,'); break; }
    case 'maptable': { const [x, y] = L(1, 1, 52); flag(g, x, y, z, t + seed, '#e8402a'); break; }
    case 'throne': { if (Math.sin(t * 3 + seed) > .7) { const [x, y] = L(2.4, 1.8, 92); star(g, x, y, 4 * z, '#fff8c0'); } break; }
  }
  if (b.lv >= 8 && s > 1 && B[b.t] && B[b.t].max > 6 && !b.fresh) levelShine(g, b, s, L, z, t);
  if (b.stun > 0 || b.off > 0) {
    const [x, y] = L(s / 2, s / 2, (HEAD_H[b.t] || 30) + 16);
    if (b.stun > 0) for (let i = 0; i < 3; i++) { const q = t * 5 + i * 2.1; star(g, x + Math.cos(q) * 10 * z, y + Math.sin(q) * 4 * z, 3.5 * z, '#ffe08a'); }
    else if (say) say(g, 'zzz', x, y + Math.sin(t * 3) * 2 * z, 12 * z, '#9adfff');
  }
}
function note(g, x, y, z, c) { stick(g, x + 2.6 * z, y, x + 2.6 * z, y - 9 * z, 1.6 * z, INK); ell(g, x, y, 3.2 * z, 2.4 * z, c, INK, z, -.4); stick(g, x + 2.6 * z, y - 9 * z, x + 6 * z, y - 6.5 * z, 1.8 * z, INK); }
function flag(g, x, y, z, t, col) {
  stick(g, x, y, x, y + 16 * z, 1.6 * z, INK);
  g.beginPath(); g.moveTo(x, y);
  for (let i = 0; i <= 4; i++) g.lineTo(x + i * 3.5 * z, y + Math.sin(t * 6 - i) * 1.6 * z);
  for (let i = 4; i >= 0; i--) g.lineTo(x + i * 3.5 * z, y + 8 * z + Math.sin(t * 6 - i) * 1.6 * z);
  g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * z; g.stroke();
}
function smoke(g, x, y, z, t, seed, c) {
  for (let i = 0; i < 3; i++) {
    const p = (t * .5 + i / 3 + seed) % 1;
    g.fillStyle = c + (.55 * (1 - p)) + ')';
    g.beginPath(); g.arc(x + Math.sin(p * 4 + seed) * 4 * z + p * 6 * z, y - p * 26 * z, (3 + p * 6) * z, 0, 7); g.fill();
  }
}
export function star(g, x, y, r, c) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1, r * .2); g.stroke();
}

// Fences are drawn live so they join up with their neighbours.
export function drawFence(g, b, set, z) {
  const T = tier(b.lv), [sx, sy] = [b.sx, b.sy];
  const L = (u, v, h = 0) => [sx + (u - v) * HWI * z, sy + ((u + v) * HHI - h) * z];
  const col = ['#b07a44', '#9c968c', '#5a626e'][T], top = T === 1 && b.lv >= 4 ? '#e0b860' : ['#d09a5a', '#bcb6ac', '#f0c040'][T], H = 13 + Math.min(15, b.lv), W = HOL.snow ? 2.6 : 0;
  const cap = pts => { if (!W) return; quad(pts.map(([x, y]) => [x, y - W * z]), '#ffffff'); }; // snow along the top
  { const [x, y] = L(.5, .5), [a, c] = L(1.1, .3); g.fillStyle = 'rgba(8,12,44,.2)'; g.beginPath(); g.moveTo(x - 8 * z, y); g.lineTo(a, c - 2 * z); g.lineTo(a + 6 * z, c + 8 * z); g.lineTo(x + 6 * z, y + 6 * z); g.fill(); }
  const quad = (pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * z; g.stroke(); };
  const seg = (u1, v1, u2, v2) => {
    const w = T ? .16 : .06, h0 = T ? 0 : 5, h1 = T ? H - 3 : 8;
    // a thin slab between two post centres
    if (u1 === u2) { quad([L(u1 + w, v1, h0), L(u1 + w, v2, h0), L(u1 + w, v2, h1), L(u1 + w, v1, h1)], shade(col, -.3)); quad([L(u1 - w, v1, h1), L(u1 + w, v1, h1), L(u1 + w, v2, h1), L(u1 - w, v2, h1)], top); }
    else { quad([L(u1, v1 + w, h0), L(u2, v1 + w, h0), L(u2, v1 + w, h1), L(u1, v1 + w, h1)], col); quad([L(u1, v1 - w, h1), L(u2, v1 - w, h1), L(u2, v1 + w, h1), L(u1, v1 + w, h1)], top); }
    if (!T) { if (u1 === u2) quad([L(u1 + w, v1, 10), L(u1 + w, v2, 10), L(u1 + w, v2, 13), L(u1 + w, v1, 13)], shade(col, -.3)); else quad([L(u1, v1 + w, 10), L(u2, v1 + w, 10), L(u2, v1 + w, 13), L(u1, v1 + w, 13)], col); }
  };
  if (set[b.y * 32 + b.x + 1] && b.x < 31) seg(.5, .5, 1.5, .5);
  if (set[(b.y + 1) * 32 + b.x] && b.y < 31) seg(.5, .5, .5, 1.5);
  // post
  const w = T ? .24 : .14, u0 = .5 - w, v0 = .5 - w, u1 = .5 + w, v1 = .5 + w;
  quad([L(u0, v1, 0), L(u1, v1, 0), L(u1, v1, H), L(u0, v1, H)], col);
  quad([L(u1, v0, 0), L(u1, v1, 0), L(u1, v1, H), L(u1, v0, H)], shade(col, -.3));
  { const pt = [L(u0, v0, H), L(u1, v0, H), L(u1, v1, H), L(u0, v1, H)]; quad(pt, top); cap(pt); }
  if (T === 2) { const [x, y] = L(.5, .5, H + 3); circ(g, x, y, (GEM[b.lv] ? 3.4 : 2.6) * z, GEM[b.lv] || '#f0c040', INK, z); }
}

let burnt = null;
function scorch() {
  if (burnt) return burnt; burnt = mk(192, 96); const g = burnt.getContext('2d'); g.scale(1, .5); let r = 5; const R = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const a = R() * 7, d = Math.sqrt(R()) * 60, x = 96 + Math.cos(a) * d, y = 96 + Math.sin(a) * d, w = 14 + R() * 24, k = g.createRadialGradient(x, y, 0, x, y, w); k.addColorStop(0, 'rgba(34,22,24,.34)'); k.addColorStop(1, 'rgba(34,22,24,0)'); g.fillStyle = k; g.fillRect(x - w, y - w, w * 2, w * 2); }
  return burnt;
}
export function rubble(g, b, sx, sy, z) {
  const s = b.s, L = (u, v, h = 0) => [sx + (u - v) * HWI * z, sy + ((u + v) * HHI - h) * z];
  // a soft scorch mark, darkest in the middle
  { const [cx, cy] = L(s / 2, s / 2), c = scorch(), w = s * HWI * 2.3 * z, a = g.globalAlpha; g.globalAlpha = a * (b.t === 'fence' ? .5 : .95); g.drawImage(c, cx - w / 2, cy - w / 4, w, w / 2); g.globalAlpha = a; }
  if (b.kind === 'wall' || b.t === 'fence') return;
  let r = b.x * 13 + b.y * 7;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 4 + s * 3; i++) {
    const [x, y] = L(.3 + rnd() * (s - .6), .3 + rnd() * (s - .6), 2), w = (3 + rnd() * 5) * z;
    g.fillStyle = ['#6a6258', '#8a8076', '#5a4030', '#7a5a3a'][i % 4]; g.fillRect(x - w / 2, y - w / 2, w, w * .7);
  }
}
export function scaffold(g, b, sx, sy, z, t) {
  const s = b.s, L = (u, v, h = 0) => [sx + (u - v) * HWI * z, sy + ((u + v) * HHI - h) * z], h = 26 + s * 12;
  g.strokeStyle = '#c8a060'; g.lineWidth = 2.5 * z;
  for (const [u, v] of [[s - .2, .2], [.2, s - .2], [s - .2, s - .2]]) { const [a, c] = L(u, v, 0), [d, e] = L(u, v, h); g.beginPath(); g.moveTo(a, c); g.lineTo(d, e); g.stroke(); }
  g.lineWidth = 2 * z;
  for (const hh of [h * .45, h]) { g.beginPath(); g.moveTo(...L(s - .2, .2, hh)); g.lineTo(...L(s - .2, s - .2, hh)); g.lineTo(...L(.2, s - .2, hh)); g.stroke(); }
  const [hx, hy] = L(s - .2, s - .2, h + 4), sw = Math.sin(t * 10) * .6;
  g.save(); g.translate(hx, hy); g.rotate(sw); g.fillStyle = '#8a5a30'; g.fillRect(-1 * z, -10 * z, 2 * z, 10 * z); g.fillStyle = '#7a8898'; g.fillRect(-4 * z, -12 * z, 8 * z, 4 * z); g.restore();
  if (Math.sin(t * 10) > .8) { g.fillStyle = 'rgba(230,210,170,.7)'; g.beginPath(); g.arc(hx + 6 * z, hy - 6 * z, 4 * z, 0, 7); g.fill(); }
}

// ---- units ----
// (x, y) = screen point on the ground. z = zoom.
// Units are drawn from cached sprites: one canvas per (look, walk frame), made the first time it is
// needed, then just stamped with drawImage. Flashes reuse the same sprite with an additive pass.
const USC = 2, uCache = new Map();
const BIG = { bruiser: 1.35, gearbot: .95, tank: 1.45, kite: 1.1 };
function unitBig(u) { return u.hero ? 1.4 : u.side === 'duck' ? (DUCKS[u.type].big ? 1.35 : 1) : (BIG[u.type] || 1); }
export function unitSprite(u, heroId, frame, big) {
  const key = (u.hero ? 'h' + heroId + (HOL.suit || '') : u.side[0] + u.type + (u.side === 'duck' ? (u.xb || '') + (u.toy ? 't' : u.snow ? 's' : '') + (HOL.on ? '!' + HOL.tag : '') : '')) + (u.pal ? 'p' : '') + frame;
  let c = uCache.get(key);
  if (c) return c;
  const w = Math.ceil(56 * big), h = Math.ceil(64 * big);
  c = mk(w * USC, h * USC); c.ax = w / 2; c.ay = h - 8 * big; c.w = w; c.h = h;
  const g = c.getContext('2d'); g.scale(USC, USC); g.translate(c.ax, c.ay);
  const step = frame * Math.PI / 4, t = frame / 8 * (Math.PI * 2 / 16) * 2 + .3, k = big;
  if (u.side === 'duck') duck(g, u, k, false, t, step);
  else if (u.hero) hero(g, HEROES[heroId], k, false, step, t);
  else crew(g, u, k, false, t, step);
  lightSprite(c, { res: USC * .8, tex: 0, warm: .22, cool: .26, rim: .55, flesh: .17 });
  uCache.set(key, c);
  return c;
}
export function drawUnit(g, u, x, y, z, heroId, t) {
  const ix = u.x - u.y;
  if (u._ix !== undefined && Math.abs(ix - u._ix) > .002) u._f = ix > u._ix ? 1 : -1;
  u._ix = ix;
  const f = u._f || 1, step = u.walk || 0, bob = Math.abs(Math.sin(step)) * 1.5 * z;
  if (u.dead) g.globalAlpha = Math.max(0, u.hit / .4);
  const big = unitBig(u), k = z * big;
  ell(g, x, y, 7 * k, 3 * k, 'rgba(8,12,44,.3)', null); g.beginPath(); g.ellipse(x + 9 * k, y + 2.2 * k, 12 * k, 3 * k, .2, 0, 7); g.fillStyle = 'rgba(8,12,44,.22)'; g.fill();
  const lift = u.fly ? 22 * z + Math.sin(t * 5 + u.ox * 9) * 3 * z : 0;
  const fl = u.hit > 0 && !u.dead;
  // walkers animate by stride, flyers and bots by the clock
  const frame = (u.fly || u.type === 'gearbot' || u.type === 'tank' ? ((t * 10 + u.ox * 20) | 0) : ((step * 4 / Math.PI) | 0)) & 7;
  const sp = unitSprite(u, heroId, frame, big);
  const sx = sp.w * z, sy = sp.h * z, dy = y - lift - bob - sp.ay * z;
  g.save(); g.translate(x, 0); if (f < 0) g.scale(-1, 1);
  g.drawImage(sp, -sp.ax * z, dy, sx, sy);
  if (fl) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .7; g.drawImage(sp, -sp.ax * z, dy, sx, sy); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  g.restore();
  const top = y - lift - (u.hero ? 46 : u.side === 'duck' ? 30 : 32) * k;
  if (u.shield > 0) circ(g, x, y - lift - 14 * k, 17 * k, null, 'rgba(255,210,100,.85)', 2 * z);
  if (u.stun > 0) for (let i = 0; i < 3; i++) { const q = t * 6 + i * 2.1; star(g, x + Math.cos(q) * 7 * z, top + 4 * z + Math.sin(q) * 2 * z, 2.5 * z, '#ffe08a'); }
  if (u.slow > 0 && !u.dead) { g.fillStyle = 'rgba(232,106,168,.8)'; g.fillRect(x - 6 * k, y - 3 * k - lift, 12 * k, 2 * k); }
  if (!u.dead && !u.nobar && (u.hp < u.max || u.hero)) {
    const w = (u.hero ? 26 : 16) * z, h = (u.hero ? 4.5 : 3.2) * z;
    g.fillStyle = INK; g.fillRect(x - w / 2 - z, top - z, w + 2 * z, h + 2 * z);
    g.fillStyle = u.side === 'duck' ? '#ff5a3a' : u.hero ? '#ffd04a' : '#6aff7a'; g.fillRect(x - w / 2, top, w * Math.max(0, u.hp / u.max), h);
  }
  g.globalAlpha = 1;
}
function legs(g, k, step, c = '#3a2e28', w = 3.4) {
  const a = Math.sin(step) * 2.2 * k;
  g.fillStyle = INK; g.fillRect(-4.5 * k + a, -7 * k, w * k + 1.5, 7 * k + 1); g.fillRect(1 * k - a, -7 * k, w * k + 1.5, 7 * k + 1);
  g.fillStyle = c; g.fillRect(-4 * k + a, -6.5 * k, w * k, 6 * k); g.fillRect(1.5 * k - a, -6.5 * k, w * k, 6 * k);
}
function torso(g, k, c, w = 12, h = 11) { g.beginPath(); g.roundRect ? g.roundRect(-w / 2 * k, -(6 + h) * k, w * k, h * k, 4 * k) : g.rect(-w / 2 * k, -(6 + h) * k, w * k, h * k); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5 * k; g.stroke(); }
function face(g, k, y, skin, r = 6) {
  circ(g, 0, y * k, r * k, skin, INK, 1.5 * k);
  circ(g, 2 * k, (y - .5) * k, 1.1 * k, INK, null); circ(g, 4.6 * k, (y - .5) * k, 1.1 * k, INK, null);
}
function crew(g, u, k, fl, t, step) {
  const W = fl ? '#ffffff' : null, ty = u.type;
  if (ty === 'monarch') {
    const fl2 = Math.abs(Math.sin(t * 16 + u.ox * 7));
    for (const s of [-1, 1]) { ell(g, s * 2 * k, -22 * k, (5 + fl2 * 6) * k, 8 * k, '#ff8a1a', INK, 1.3 * k, s * .5); circ(g, s * (5 + fl2 * 3) * k, -24 * k, 1.6 * k, '#1a1410', null); }
    torso(g, k, W || '#3a6ab0', 9, 10); face(g, k, -21, W || '#eba57c', 5);
    stick(g, -1 * k, -26 * k, -3 * k, -31 * k, 1 * k, INK); stick(g, 2 * k, -26 * k, 4 * k, -31 * k, 1 * k, INK);
    return;
  }
  if (ty === 'gearbot') {
    legs(g, k, step * 1.4, '#5a626e', 3);
    g.beginPath(); g.roundRect ? g.roundRect(-7 * k, -20 * k, 14 * k, 14 * k, 3 * k) : g.rect(-7 * k, -20 * k, 14 * k, 14 * k);
    g.fillStyle = W || '#8f98a6'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5 * k; g.stroke();
    g.fillStyle = '#e8402a'; g.fillRect(1 * k, -16 * k, 5 * k, 3 * k);
    ell(g, -1 * k, -27 * k, 6 * k, 5.5 * k, W || '#2a2a30');
    const blink = Math.sin(t * 12 + u.ox * 9) > 0;
    stick(g, 2 * k, -31 * k, 4 * k, -35 * k, 1.4 * k, INK); circ(g, 4 * k, -36 * k, 1.8 * k, blink ? '#ff4a2a' : '#7a2010', null);
    g.fillStyle = '#ffd04a'; g.fillRect(-5 * k, -29 * k, 8 * k, 1.4 * k);
    return;
  }
  if (ty === 'tank') {
    // a trash can on wheels with a kid peeking out the top
    for (const s of [-1, 1]) circ(g, s * 7 * k, -3 * k, 4 * k, '#2a2a30', INK, 1.4 * k);
    circ(g, -7 * k, -3 * k, 1.4 * k, '#8f98a6', null); circ(g, 7 * k, -3 * k, 1.4 * k, '#8f98a6', null);
    g.beginPath(); g.moveTo(-10 * k, -6 * k); g.lineTo(-8.5 * k, -26 * k); g.lineTo(8.5 * k, -26 * k); g.lineTo(10 * k, -6 * k); g.closePath();
    g.fillStyle = W || '#7a8a7a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6 * k; g.stroke();
    for (const x of [-5, 0, 5]) stick(g, x * k, -8 * k, x * .9 * k, -24 * k, 1.2 * k, 'rgba(32,20,12,.35)');
    face(g, k, -30, W || '#eba57c', 4.6);
    ell(g, 0, -33 * k, 11 * k, 3 * k, '#9aa8a0', INK, 1.4 * k, -.15);
    circ(g, 0, -36 * k, 2 * k, '#5a6a5a', INK, 1 * k);
    stick(g, 8 * k, -16 * k, 15 * k, -16 * k, 3 * k, INK); stick(g, 8 * k, -16 * k, 15 * k, -16 * k, 1.6 * k, '#e8402a');
    return;
  }
  if (ty === 'kite') {
    const sw = Math.sin(t * 10 + u.ox * 5) * 2 * k;
    g.beginPath(); g.moveTo(0, -42 * k); g.lineTo(11 * k, -27 * k); g.lineTo(0, -12 * k); g.lineTo(-11 * k, -27 * k); g.closePath();
    g.fillStyle = W || '#ff5a3a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5 * k; g.stroke();
    g.beginPath(); g.moveTo(0, -42 * k); g.lineTo(11 * k, -27 * k); g.lineTo(0, -27 * k); g.closePath(); g.fillStyle = '#ffd04a'; g.fill();
    g.beginPath(); g.moveTo(0, -12 * k); g.lineTo(-11 * k, -27 * k); g.lineTo(0, -27 * k); g.closePath(); g.fillStyle = '#ffd04a'; g.fill();
    stick(g, 0, -42 * k, 0, -12 * k, 1 * k, INK); stick(g, -11 * k, -27 * k, 11 * k, -27 * k, 1 * k, INK);
    g.strokeStyle = INK; g.lineWidth = 1 * k; g.beginPath(); g.moveTo(0, -12 * k); g.quadraticCurveTo(sw, -6 * k, -sw, 0); g.stroke();
    for (const [x, y] of [[sw * .5, -7], [-sw * .5, -2]]) { g.fillStyle = '#3a6ae0'; g.fillRect(x - 1.5 * k, y * k, 3 * k, 2 * k); }
    circ(g, 4 * k, -20 * k, 3 * k, '#e86aa8', INK, 1 * k);
    return;
  }
  const shirt = { hooper: '#ff8a1a', sniper: '#2a2a30', bruiser: '#8a5a32', skater: '#2ab0a0', medic: '#6ac04a', balloon: '#e8c040' }[ty] || '#ff8a1a';
  legs(g, k, step, ty === 'hooper' ? '#f2efe6' : '#3a2e28');
  if (ty === 'bruiser') { torso(g, k, W || shirt, 16, 13); circ(g, 9 * k, -12 * k, 4 * k, W || '#eba57c'); circ(g, -8 * k, -13 * k, 4 * k, W || '#eba57c'); face(g, k, -24, W || '#eba57c', 6.5); g.fillStyle = '#4a2a16'; g.fillRect(-6 * k, -31 * k, 12 * k, 3 * k); return; }
  torso(g, k, W || shirt);
  face(g, k, -22, W || '#eba57c');
  if (ty === 'hooper') { g.fillStyle = '#d8303a'; g.fillRect(-6 * k, -25.5 * k, 12 * k, 2.4 * k); g.fillStyle = '#f2efe6'; g.fillRect(-1 * k, -14 * k, 3 * k, 3 * k); circ(g, 8 * k, -10 * k, 3.6 * k, '#ff7a2a', INK, 1.2 * k); }
  if (ty === 'sniper') {
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2 * k, -27 * k); g.lineTo(s * 5.5 * k, -32 * k); g.lineTo(s * 6 * k, -25 * k); g.closePath(); g.fillStyle = '#2a2a30'; g.fill(); g.strokeStyle = INK; g.stroke(); }
    stick(g, -2 * k, -13 * k, 12 * k, -15 * k, 2.4 * k, INK); stick(g, -2 * k, -13 * k, 12 * k, -15 * k, 1.2 * k, '#c4ccd6');
  }
  if (ty === 'skater') {
    g.fillStyle = '#d8303a'; g.beginPath(); g.ellipse(-1 * k, -26 * k, 6.5 * k, 4 * k, 0, Math.PI, 0); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * k; g.stroke();
    g.fillStyle = INK; g.fillRect(-9 * k, -1.5 * k, 18 * k, 3 * k); g.fillStyle = '#a0683a'; g.fillRect(-8.5 * k, -1 * k, 17 * k, 2 * k);
    circ(g, -6 * k, 2 * k, 1.6 * k, '#f2efe6', INK, 1 * k); circ(g, 6 * k, 2 * k, 1.6 * k, '#f2efe6', INK, 1 * k);
  }
  if (ty === 'medic') {
    circ(g, 0, -12 * k, 2.6 * k, '#ff6a8a', INK, 1 * k);
    g.fillStyle = '#f2efe6'; g.fillRect(-6 * k, -28 * k, 12 * k, 3 * k);
    g.fillStyle = INK; g.fillRect(6 * k, -14 * k, 9 * k, 7 * k); g.fillStyle = '#e8402a'; g.fillRect(7 * k, -13 * k, 7 * k, 5 * k); g.fillStyle = '#ffd04a'; g.fillRect(7 * k, -13 * k, 7 * k, 1.6 * k);
  }
  if (ty === 'balloon') {
    for (const [x, y, c] of [[-8, -20, '#6ac8ff'], [-10, -14, '#ff8ac8'], [-6, -15, '#8aff9a']]) circ(g, x * k, y * k, 3.2 * k, c, INK, 1 * k);
    stick(g, 3 * k, -13 * k, 11 * k, -19 * k, 1.6 * k, '#8a5a32'); stick(g, 11 * k, -19 * k, 11 * k, -23 * k, 1.2 * k, '#8a5a32'); stick(g, 11 * k, -19 * k, 14 * k, -22 * k, 1.2 * k, '#8a5a32');
    g.fillStyle = '#3a6ae0'; g.fillRect(-6 * k, -26 * k, 12 * k, 2.4 * k);
  }
  if (u.pal) { g.fillStyle = '#3ae07a'; g.fillRect(-5 * k, -29 * k, 10 * k, 2 * k); }
}
function hero(g, h, k, fl, step, t) {
  const L = h.look || {}, suit = HOL.suits[HOL.suit], arm = L.a || h.color, body = suit ? suit.tint[0] : arm, skin = fl ? '#fff' : L.skin || '#eba57c', hair = h.hair;
  // cape
  g.beginPath(); g.moveTo(-6 * k, -16 * k); g.quadraticCurveTo(-10 * k + Math.sin(t * 6) * k, -6 * k, -9 * k, -2 * k); g.lineTo(2 * k, -4 * k); g.lineTo(3 * k, -16 * k); g.closePath();
  g.fillStyle = shade(arm, -.25); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3 * k; g.stroke();
  if (h.wings) wings(g, k, t);
  legs(g, k, step, L.boots || '#2a2a3a');
  torso(g, k, fl ? '#fff' : body, 13, 12);
  if (!fl && !suit) { g.fillStyle = L.hi || shade(arm, .2); g.beginPath(); g.ellipse(-3 * k, -15 * k, 3 * k, 1.6 * k, 0, 0, 7); g.fill(); }
  g.fillStyle = suit ? suit.tint[1] : h.trim; g.fillRect(-6.5 * k, -12 * k, 13 * k, 2 * k);
  if (!fl && !suit) {
    if (L.paint) { g.fillStyle = shade(arm, -.3); g.fillRect(-4.5 * k, -17.5 * k, 1.6 * k, 11 * k); g.fillRect(3 * k, -17.5 * k, 1.6 * k, 11 * k); for (const [x, y, c] of [[-5, -8, '#ff5ab0'], [4, -14, '#3ac8ff'], [-3, -14, '#ffe23a'], [3.5, -8, '#5ae05a']]) { g.fillStyle = c; g.fillRect(x * k, y * k, 1.8 * k, 1 * k); } }
    badge(g, k, L, h.trim);
  }
  // hair at the back of the head first (a mullet hangs down)
  if (L.hairStyle === 'mullet') { g.fillStyle = hair; g.beginPath(); g.ellipse(-.5 * k, -22 * k, 7.6 * k, 7 * k, 0, 0, 7); g.fill(); }
  face(g, k, -24, skin, 6.5);
  // beard under the hair line
  if (L.beard) { g.fillStyle = L.stub || hair; g.beginPath(); g.ellipse(1 * k, -20 * k, 5.6 * k, 2.6 * k, 0, 0, Math.PI); g.fill(); }
  if (L.beard === 'two') for (const x of [-2.5, 4.5]) { g.beginPath(); g.moveTo((x - 2.2) * k, -20 * k); g.lineTo((x + 2.2) * k, -20 * k); g.lineTo(x * k, -14.5 * k); g.closePath(); g.fillStyle = L.stub; g.fill(); g.strokeStyle = INK; g.lineWidth = .8 * k; g.stroke(); }
  if (L.smile && !fl) { g.strokeStyle = '#7a2a1a'; g.lineWidth = 1.2 * k; g.beginPath(); g.arc(3 * k, -22 * k, 2.2 * k, .2, Math.PI - .2); g.stroke(); }
  g.fillStyle = hair;
  if (L.hairStyle === 'buzz') { g.beginPath(); g.ellipse(-.5 * k, -28.5 * k, 6.4 * k, 2.6 * k, 0, Math.PI, 0); g.fill(); }
  else if (L.hairStyle === 'bald') { g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(-2 * k, -28.2 * k, 2.2 * k, 1.1 * k, -.4, 0, 7); g.fill(); }
  else { g.beginPath(); g.ellipse(-1 * k, -29 * k, 7 * k, 3.4 * k, 0, Math.PI, 0); g.fill(); }
  if (L.hairStyle === 'spiky') for (const [x, h2] of [[-6, 4], [-3, 5.5], [0.5, 5.5], [4, 4.5]]) { g.beginPath(); g.moveTo((x - 1.8) * k, -30 * k); g.lineTo(x * k, (-30 - h2) * k); g.lineTo((x + 1.8) * k, -30 * k); g.closePath(); g.fill(); }
  if (suit) return suit.wear(g, k);
  star(g, 0, -38 * k, 3 * k, '#ffd04a');
}
// the little picture on a hero's chest plate
function badge(g, k, L, trim) {
  const e = L.emblem, y = -15.5 * k;
  if (e === 'cat') { circ(g, 0, y, 2.6 * k, '#fff', INK, .8 * k); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2.4 * k, y - 1 * k); g.lineTo(s * 2 * k, y - 3.8 * k); g.lineTo(s * .6 * k, y - 2.2 * k); g.closePath(); g.fillStyle = '#fff'; g.fill(); } g.fillStyle = INK; g.fillRect(-1.3 * k, y - .5 * k, .8 * k, .8 * k); g.fillRect(.6 * k, y - .5 * k, .8 * k, .8 * k); }
  else if (e === 'eagle') { g.beginPath(); g.moveTo(-4 * k, y - 1.5 * k); g.lineTo(0, y + .5 * k); g.lineTo(4 * k, y - 1.5 * k); g.lineTo(2 * k, y + 2.5 * k); g.lineTo(0, y + 3.5 * k); g.lineTo(-2 * k, y + 2.5 * k); g.closePath(); g.fillStyle = '#fff'; g.fill(); circ(g, 0, y - 1.6 * k, 1 * k, '#fff', null); }
  else if (e === 'butterfly') { for (const s of [-1, 1]) { ell(g, s * 1.8 * k, y - .6 * k, 1.8 * k, 1.5 * k, '#ff8a1a', null); ell(g, s * 1.5 * k, y + 1.4 * k, 1.2 * k, 1 * k, '#ff8a1a', null); } g.fillStyle = INK; g.fillRect(-.35 * k, y - 2 * k, .7 * k, 4 * k); }
  else { circ(g, 0, y, 2.4 * k, trim, INK, .8 * k); circ(g, 0, y, 1.4 * k, e === 'gem' ? L.core || '#4ac8ff' : '#ff6a1a', null); }
}
// BBear's monarch wings: black, orange panels, white dots on the rim
function wings(g, k, t) {
  const f = 1 - Math.abs(Math.sin(t * 5)) * .12;
  for (const s of [-1, 1]) {
    g.save(); g.scale(s * f, 1);
    g.beginPath(); g.moveTo(1 * k, -17 * k); g.quadraticCurveTo(9 * k, -30 * k, 15 * k, -25 * k); g.quadraticCurveTo(14 * k, -17 * k, 2 * k, -14 * k); g.closePath(); g.fillStyle = '#1a1a1a'; g.fill();
    g.beginPath(); g.moveTo(2 * k, -14 * k); g.quadraticCurveTo(13 * k, -13 * k, 11 * k, -5 * k); g.quadraticCurveTo(5 * k, -4 * k, 1 * k, -12 * k); g.closePath(); g.fill();
    g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(3 * k, -17 * k); g.quadraticCurveTo(9 * k, -26 * k, 13 * k, -24 * k); g.quadraticCurveTo(12 * k, -18 * k, 3.5 * k, -15.5 * k); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(3 * k, -13 * k); g.quadraticCurveTo(10 * k, -12.5 * k, 9.5 * k, -7 * k); g.quadraticCurveTo(5.5 * k, -6.5 * k, 3 * k, -11.5 * k); g.closePath(); g.fill();
    g.fillStyle = '#fff'; for (const [x, y] of [[14, -25], [14.5, -21], [12, -16], [10.5, -9], [8, -5.5]]) g.fillRect(x * k, y * k, .9 * k, .9 * k);
    g.restore();
  }
}
function duck(g, u, k, fl, t, step) {
  const d = DUCKS[u.type], L = duckLook(u), col = L && L.c || d.color, c = fl ? '#ffffff' : col;
  if (!u.fly) { const a = Math.sin(step) * 2 * k; g.fillStyle = '#ff8a1a'; g.fillRect(-4 * k + a, -3 * k, 4 * k, 3 * k); g.fillRect(1 * k - a, -3 * k, 4 * k, 3 * k); }
  else { const w = Math.sin(t * 18 + u.ox * 9); ell(g, -2 * k, -16 * k - w * 5 * k, 9 * k, 3.5 * k, shade(col, -.15), INK, 1.2 * k, -.4 - w * .3); }
  ell(g, 0, -10 * k, 9 * k, 7 * k, c, INK, 1.5 * k);
  ell(g, -3 * k, -10 * k, 5 * k, 3.5 * k, shade(col, -.12), null);
  circ(g, 5 * k, -20 * k, 5.6 * k, u.type === 'drake' && !fl && !(L && L.c) ? '#2a7a4a' : c, INK, 1.5 * k);
  ell(g, 11 * k, -19 * k, 4.2 * k, 2 * k, '#ff8a1a', INK, 1.2 * k);
  circ(g, 6.5 * k, -21.5 * k, 1.2 * k, INK, null);
  stick(g, 3.5 * k, -24.5 * k, 8.5 * k, -23 * k, 1.4 * k, INK);
  if (L && L.c) return L.wear(g, k);
  if (u.type === 'gunner') { stick(g, 2 * k, -9 * k, 13 * k, -9 * k, 3 * k, INK); stick(g, 2 * k, -9 * k, 13 * k, -9 * k, 1.6 * k, '#7a8898'); }
  if (u.type === 'honker') { g.fillStyle = '#c8302a'; g.fillRect(1 * k, -27 * k, 8 * k, 2 * k); }
  if (u.type === 'tosser') { g.beginPath(); g.ellipse(-8 * k, -16 * k, 5 * k, 3.4 * k, -.4, 0, 7); g.fillStyle = '#d8a058'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * k; g.stroke(); g.fillStyle = '#f2d8a0'; g.fillRect(-10 * k, -17.5 * k, 4 * k, 1.2 * k); }
  if (u.type === 'knight') {
    g.beginPath(); g.ellipse(5 * k, -22 * k, 6.4 * k, 5 * k, 0, Math.PI, 0); g.fillStyle = '#9aa4b2'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * k; g.stroke();
    g.fillStyle = '#e8402a'; g.fillRect(3 * k, -30 * k, 3 * k, 4 * k);
    g.beginPath(); g.moveTo(-12 * k, -16 * k); g.lineTo(-4 * k, -16 * k); g.lineTo(-4 * k, -7 * k); g.lineTo(-8 * k, -3 * k); g.lineTo(-12 * k, -7 * k); g.closePath(); g.fillStyle = '#c4ccd6'; g.fill(); g.stroke();
    g.fillStyle = '#e3b23a'; g.fillRect(-9 * k, -14 * k, 2 * k, 8 * k);
  } else if (L && u.type !== 'honker') L.wear(g, k);
}

// ---- menu pictures ----
function snap(draw, w, h) { const c = mk(w * 2, h * 2), g = c.getContext('2d'); g.scale(2, 2); draw(g); return c.toDataURL(); }
export function heroCard(id, size = 48) {
  const k = 'hero:' + id + size + (HOL.suit || '');
  if (!cache.has(k)) cache.set(k, snap(g => { g.translate(size / 2, size - 3); hero(g, HEROES[id], size / 50, false, 0, .3); }, size, size));
  return cache.get(k);
}
// Queen L, drawn as she looks in Dacius Rage 1: long blonde hair, a blue gown with a white hem, a gold crown with a red gem.
export function queenCard(size = 48) {
  const k = 'queen:' + size;
  if (!cache.has(k)) cache.set(k, snap(g => { g.translate(size / 2, size - 3); queen(g, size / 50); }, size, size));
  return cache.get(k);
}
function queen(g, k) {
  const gown = '#5b7fd6', hair = '#f4d35e', skin = '#f5c8a0', GOLD = '#ffcf3a';
  // long hair falls behind the shoulders
  g.beginPath(); g.ellipse(-.5 * k, -20 * k, 9.5 * k, 12 * k, 0, 0, 7); g.fillStyle = hair; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4 * k; g.stroke();
  // gown: a bell from the waist down, a light stripe down the front and a white hem
  g.beginPath(); g.moveTo(-5 * k, -15 * k); g.quadraticCurveTo(-12 * k, -6 * k, -14 * k, 0); g.lineTo(14 * k, 0); g.quadraticCurveTo(12 * k, -6 * k, 5 * k, -15 * k); g.closePath();
  g.fillStyle = gown; g.fill(); g.lineWidth = 1.5 * k; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-1.2 * k, -14 * k, 2.4 * k, 12 * k);
  g.fillStyle = '#fff'; g.fillRect(-13.3 * k, -2.6 * k, 26.6 * k, 2.2 * k);
  torso(g, k, gown, 11, 8);
  // bare arms at her sides
  for (const s of [-1, 1]) { g.fillStyle = skin; g.fillRect((s > 0 ? 5 : -7) * k, -14 * k, 2 * k, 7 * k); }
  face(g, k, -23, skin, 6.3);
  // blue eyes over the dots that face() drew, and a smile
  for (const x of [2, 4.6]) circ(g, x * k, -23.5 * k, 1.1 * k, '#2a4a8a', null);
  g.strokeStyle = '#c04a5a'; g.lineWidth = 1 * k; g.beginPath(); g.arc(3 * k, -21 * k, 1.8 * k, .2, Math.PI - .4); g.stroke();
  // blonde fringe
  g.fillStyle = hair; g.beginPath(); g.ellipse(-.5 * k, -27.5 * k, 7 * k, 3.2 * k, 0, Math.PI, 0); g.fill();
  // crown
  g.beginPath(); g.moveTo(-5.5 * k, -29 * k); g.lineTo(-6 * k, -35 * k); g.lineTo(-3 * k, -32 * k); g.lineTo(0, -37 * k); g.lineTo(3 * k, -32 * k); g.lineTo(6 * k, -35 * k); g.lineTo(5.5 * k, -29 * k); g.closePath();
  g.fillStyle = GOLD; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3 * k; g.stroke();
  circ(g, 0, -31.5 * k, 1.4 * k, '#e0304a', INK, .8 * k);
}
export function unitCard(type, size = 40) {
  const k = 'unit:' + type + size;
  if (!cache.has(k)) cache.set(k, snap(g => { g.translate(size / 2, size - 3 - (type === 'monarch' ? 0 : 0)); crew(g, { type, ox: 0 }, size / ({ bruiser: 46, tank: 46, kite: 48 }[type] || 38), false, .3, 0); }, size, size));
  return cache.get(k);
}
export function duckCard(type, size = 40, xb = '') {
  const k = 'duck:' + type + size + xb + (HOL.on ? '!' + HOL.tag : '');
  if (!cache.has(k)) cache.set(k, snap(g => { g.translate(size / 2 - 3, size - 4); duck(g, { type, xb, ox: 0 }, size / (xb ? 43 : HOL.on ? 36 : 32), false, .3, 0); }, size, size));
  return cache.get(k);
}
export function buildingCard(t, lv = 1, size = 64) {
  const k = 'bcard:' + t + lv + size;
  if (!cache.has(k)) {
    const sp = buildingSprite(t, lv), c = mk(size * 2, size * 2), g = c.getContext('2d');
    // crop to the drawn area
    const s = SIEGE_SPRITES.has(t) ? 2 : B[t].size, top = Math.max(0, sp.ay - (t === 'hall' || t === 'throne' ? 100 : t === 'laser' ? 76 : t === 'flak' ? 80 : t === 'amp' ? 84 : t === 'data' ? 72 : t === 'fountain' ? 62 : SIEGE_SPRITES.has(t) ? 76 : B[t]?.crop || 26 + s * 18)), bh = sp.h - top, sc = Math.min(size * 2 / sp.width, size * 2 / (bh * RS)) * .98;
    if (SIEGE_SPRITES.has(t) || t === 'fountain' || t === 'data' || t === 'laser' || t === 'gerald' || t === 'clap' || t === 'paint' || t === 'flak') {
      const tmp = mk(sp.width, sp.height), tg = tmp.getContext('2d'); tg.drawImage(sp, 0, 0); tg.scale(RS, RS);
      drawLive(tg, { t, lv, x: 0, y: 0, s, aim: .6, def: null }, sp.ax, sp.ay, 1, 0);
      g.drawImage(tmp, 0, top * RS, sp.width, bh * RS, (size * 2 - sp.width * sc) / 2, size * 2 - bh * RS * sc, sp.width * sc, bh * RS * sc);
    } else g.drawImage(sp, 0, top * RS, sp.width, bh * RS, (size * 2 - sp.width * sc) / 2, size * 2 - bh * RS * sc, sp.width * sc, bh * RS * sc);
    cache.set(k, c.toDataURL());
  }
  return cache.get(k);
}

// ---- small UI icons (16x16 pixel art), as <img> tags or canvases ----
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const ICON_DRAW = {
  planks: g => { R(g, '#1a1410', 1, 4, 14, 9); R(g, '#d2914e', 2, 5, 12, 3); R(g, '#a0683a', 2, 9, 12, 3); R(g, '#e8b070', 2, 5, 12, 1); },
  bolts: g => { R(g, '#1a1410', 4, 1, 8, 14); R(g, '#c4ccd6', 5, 2, 6, 4); R(g, '#8f98a6', 6, 6, 4, 8); R(g, '#e8eef4', 5, 2, 6, 1); },
  snacks: g => { R(g, '#1a1410', 2, 3, 12, 11); R(g, '#a06a42', 3, 4, 10, 9); R(g, '#f2b23a', 3, 4, 10, 3); R(g, '#e84a30', 4, 8, 8, 2); },
  gold: g => { R(g, '#1a1410', 2, 6, 12, 8); R(g, '#f4d35e', 3, 7, 10, 6); R(g, '#1a1410', 8, 2, 6, 6); R(g, '#f4d35e', 9, 3, 4, 4); R(g, '#ff8a1a', 13, 4, 3, 2); R(g, '#fff4b0', 4, 7, 4, 1); },
  crew: g => { R(g, '#1a1410', 4, 1, 8, 7); R(g, '#eba57c', 5, 2, 6, 5); R(g, '#1a1410', 3, 8, 10, 7); R(g, '#ff8a1a', 4, 9, 8, 5); },
  star: g => { const s = [[7, 1, 2, 3], [5, 4, 6, 2], [1, 5, 14, 3], [3, 8, 10, 2], [4, 10, 3, 3], [9, 10, 3, 3], [3, 13, 3, 2], [10, 13, 3, 2]]; for (const [x, y, w, h] of s) R(g, '#1a1410', x - 1, y - 1, w + 2, h + 2); for (const [x, y, w, h] of s) R(g, '#ffd04a', x, y, w, h); },
  build: g => { R(g, '#1a1410', 2, 2, 8, 6); R(g, '#8f98a6', 3, 3, 6, 4); R(g, '#1a1410', 6, 6, 4, 9); R(g, '#a0683a', 7, 7, 2, 7); },
  map: g => { R(g, '#1a1410', 1, 2, 14, 12); R(g, '#e8d8a8', 2, 3, 12, 10); R(g, '#5aa06a', 3, 4, 4, 4); R(g, '#4a8ac8', 8, 8, 5, 3); R(g, '#e8402a', 9, 4, 2, 2); },
  sword: g => { R(g, '#1a1410', 9, 1, 5, 5); R(g, '#c4ccd6', 10, 2, 3, 3); R(g, '#1a1410', 5, 5, 6, 6); R(g, '#c4ccd6', 6, 6, 4, 4); R(g, '#1a1410', 1, 9, 6, 6); R(g, '#a0683a', 2, 10, 3, 3); R(g, '#e3b23a', 4, 8, 4, 2); },
  duck: g => { R(g, '#1a1410', 1, 6, 11, 8); R(g, '#f4d35e', 2, 7, 9, 6); R(g, '#1a1410', 8, 1, 7, 7); R(g, '#f4d35e', 9, 2, 5, 5); R(g, '#ff8a1a', 14, 4, 2, 2); R(g, '#1a1410', 11, 3, 1, 1); },
  home: g => { R(g, '#1a1410', 2, 6, 12, 9); R(g, '#c23a24', 3, 7, 10, 7); R(g, '#1a1410', 1, 3, 14, 4); R(g, '#e84a30', 2, 4, 12, 2); R(g, '#3a1a10', 7, 10, 3, 4); },
  power: g => { R(g, '#1a1410', 5, 1, 7, 14); R(g, '#ffd04a', 7, 2, 4, 5); R(g, '#ffd04a', 6, 6, 5, 3); R(g, '#ff7a1a', 7, 9, 3, 5); },
  sound: g => { R(g, '#1a1410', 1, 5, 6, 6); R(g, '#e8e8ee', 2, 6, 4, 4); R(g, '#1a1410', 6, 2, 3, 12); R(g, '#e8e8ee', 7, 3, 1, 10); R(g, '#e8e8ee', 11, 5, 1, 6); R(g, '#e8e8ee', 13, 3, 1, 10); },
  speed: g => { for (const o of [1, 8]) { R(g, '#1a1410', o, 2, 7, 12); R(g, '#e8e8ee', o + 1, 4, 2, 8); R(g, '#e8e8ee', o + 3, 6, 2, 4); } },
  flag: g => { R(g, '#1a1410', 3, 1, 3, 14); R(g, '#e3b23a', 4, 2, 1, 13); R(g, '#1a1410', 5, 1, 10, 8); R(g, '#e8402a', 6, 2, 8, 6); },
  hammer: g => { R(g, '#1a1410', 2, 1, 12, 6); R(g, '#9aa4b2', 3, 2, 10, 4); R(g, '#1a1410', 6, 6, 4, 9); R(g, '#c88a50', 7, 7, 2, 7); },
  info: g => { R(g, '#1a1410', 2, 2, 12, 12); R(g, '#3a8ae0', 3, 3, 10, 10); R(g, '#fff', 7, 4, 2, 2); R(g, '#fff', 7, 7, 2, 5); },
  up: g => { R(g, '#1a1410', 3, 1, 10, 14); R(g, '#6aff7a', 7, 2, 2, 12); R(g, '#6aff7a', 5, 4, 6, 2); R(g, '#6aff7a', 4, 6, 8, 1); },
  move: g => { R(g, '#1a1410', 1, 6, 14, 4); R(g, '#1a1410', 6, 1, 4, 14); R(g, '#e8e8ee', 2, 7, 12, 2); R(g, '#e8e8ee', 7, 2, 2, 12); },
  gear: g => { R(g, '#1a1410', 3, 3, 10, 10); R(g, '#1a1410', 6, 1, 4, 14); R(g, '#1a1410', 1, 6, 14, 4); R(g, '#c4ccd6', 4, 4, 8, 8); R(g, '#c4ccd6', 7, 2, 2, 12); R(g, '#c4ccd6', 2, 7, 12, 2); R(g, '#1a1410', 6, 6, 4, 4); },
  clock: g => { R(g, '#1a1410', 3, 1, 10, 14); R(g, '#1a1410', 1, 3, 14, 10); R(g, '#f2efe6', 4, 2, 8, 12); R(g, '#f2efe6', 2, 4, 12, 8); R(g, '#1a1410', 7, 4, 2, 5); R(g, '#1a1410', 8, 8, 3, 1); },
  chest: g => { R(g, '#1a1410', 1, 4, 14, 11); R(g, '#a0582a', 2, 5, 12, 9); R(g, '#c8783a', 2, 5, 12, 3); R(g, '#f2c03a', 2, 8, 12, 1); R(g, '#f2c03a', 7, 7, 2, 4); R(g, '#1a1410', 7, 9, 2, 1); R(g, '#fff4b0', 3, 5, 4, 1); },
  shield: g => { R(g, '#1a1410', 2, 1, 12, 10); R(g, '#1a1410', 4, 11, 8, 3); R(g, '#1a1410', 6, 14, 4, 1); R(g, '#3a8ae0', 3, 2, 10, 8); R(g, '#3a8ae0', 5, 10, 6, 3); R(g, '#f2c03a', 7, 3, 2, 9); R(g, '#9ad0ff', 4, 3, 2, 3); },
  axe: g => { R(g, '#1a1410', 7, 1, 3, 14); R(g, '#c88a50', 8, 2, 1, 12); R(g, '#1a1410', 2, 2, 7, 6); R(g, '#c4ccd6', 3, 3, 5, 4); },
};
// Smooth (not pixel) icons, drawn at 96px. 'rduck' is the raid score: a rubber duck with a rage scowl.
const ink = '#1b0d06';
// Helpers for the 96px icons: thick outline, flat colour, one highlight.
export const hp = (g, pts, c, w = 5) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.lineJoin = 'round'; if (c) { g.fillStyle = c; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = ink; g.stroke(); } };
export const hc = (g, x, y, r, c, w = 5) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = ink; g.stroke(); } };
export const hl = (g, pts, c, w) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w + 8; g.strokeStyle = ink; g.stroke(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const person = (g, x, y, s, shirt, band) => {
  g.beginPath(); g.moveTo(x - 17 * s, y + 38 * s); g.quadraticCurveTo(x - 17 * s, y + 13 * s, x, y + 13 * s); g.quadraticCurveTo(x + 17 * s, y + 13 * s, x + 17 * s, y + 38 * s); g.closePath();
  g.fillStyle = shirt; g.fill(); g.lineWidth = 5; g.strokeStyle = ink; g.stroke();
  hc(g, x, y, 14 * s, '#eba57c'); g.fillStyle = band; g.fillRect(x - 13 * s, y - 8 * s, 26 * s, 6 * s);
};
const blade = (g, f) => { // one crossed sword; f flips it
  const X = x => f ? 96 - x : x;
  hp(g, [[X(84), 8], [X(88), 12], [X(84), 26], [X(40), 68], [X(28), 56], [X(70), 12]], '#e4ecf4'); g.lineWidth = 3; g.strokeStyle = '#9aa8b8'; g.beginPath(); g.moveTo(X(78), 18); g.lineTo(X(38), 58); g.stroke();
  hl(g, [[X(20), 52], [X(44), 76]], '#f2c03a', 6); hl(g, [[X(28), 68], [X(14), 82]], '#a0582a', 8);
};
export const HI_DRAW = {
  glimmer: g => { // a four-point gold sparkle with a small one beside it
    const sp = (x, y, r, c) => hp(g, [[x, y - r], [x + r * .28, y - r * .28], [x + r, y], [x + r * .28, y + r * .28], [x, y + r], [x - r * .28, y + r * .28], [x - r, y], [x - r * .28, y - r * .28]], c);
    sp(44, 50, 40, '#ffd84a'); sp(44, 50, 18, '#fff6c8', 0); sp(78, 20, 14, '#fff0a0');
  },
  gild: g => { // a gold star on a little brush
    hl(g, [[18, 80], [44, 54]], '#a0582a', 8); hp(g, [[40, 50], [52, 46], [58, 58], [46, 62]], '#f4e6bc');
    const st = (x, y, r) => { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } hp(g, pts, '#ffd84a'); };
    st(64, 34, 28);
  },
  raid: g => { blade(g, 1); blade(g); },
  world: g => { // a folded map with a pin in it
    hp(g, [[8, 26], [34, 16], [34, 76], [8, 86]], '#f4e6bc'); hp(g, [[34, 16], [62, 26], [62, 86], [34, 76]], '#dcc890'); hp(g, [[62, 26], [88, 16], [88, 76], [62, 86]], '#f4e6bc');
    g.fillStyle = '#5ab04a'; g.fillRect(13, 38, 16, 16); g.fillRect(67, 56, 16, 14); g.fillStyle = '#3a8ae0'; g.fillRect(39, 56, 18, 12);
    g.beginPath(); g.moveTo(56, 58); g.bezierCurveTo(28, 30, 38, 6, 56, 6); g.bezierCurveTo(74, 6, 84, 30, 56, 58); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = 5; g.strokeStyle = ink; g.stroke(); hc(g, 56, 25, 7, '#fff', 4);
  },
  shop: g => { // a market stall
    hp(g, [[16, 40], [80, 40], [80, 88], [16, 88]], '#c88a50'); hp(g, [[24, 48], [50, 48], [50, 70], [24, 70]], '#9adfff', 4); hp(g, [[58, 48], [74, 48], [74, 88], [58, 88]], '#7a4a22', 4);
    for (let i = 0; i < 4; i++) hp(g, [[18 + i * 15, 12], [33 + i * 15, 12], [28 + i * 20 - 2, 40], [8 + i * 20, 40]], i % 2 ? '#fff8ec' : '#e8402a', 0);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(18 + i * 20, 40, 10, 0, Math.PI); g.fillStyle = i % 2 ? '#fff8ec' : '#e8402a'; g.fill(); g.lineWidth = 4; g.strokeStyle = ink; g.stroke(); }
    hp(g, [[18, 12], [78, 12], [88, 40], [8, 40]], null);
  },
  squad: g => { person(g, 24, 38, .85, '#3a8ae0', '#f2c03a'); person(g, 72, 38, .85, '#4cc040', '#e8402a'); person(g, 48, 44, 1.15, '#ff8a1a', '#d8303a'); },
  hole: g => { // a black hole: purple swirl around a dark middle
    const r = g.createRadialGradient(48, 48, 6, 48, 48, 46); r.addColorStop(0, '#000'); r.addColorStop(.42, '#0a0418'); r.addColorStop(.72, '#7a3ae0'); r.addColorStop(1, 'rgba(122,58,224,0)');
    g.fillStyle = r; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.fill(); g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(48, 48, 18 + i * 6, i * 1.6, i * 1.6 + 2.4); g.lineWidth = 5; g.strokeStyle = i % 2 ? '#5ad8ff' : '#e0b0ff'; g.stroke(); }
    g.beginPath(); g.arc(48, 48, 14, 0, 7); g.fillStyle = '#000'; g.fill(); g.lineWidth = 4; g.strokeStyle = ink; g.stroke();
  },
  champ: g => { // a crowned star
    hp(g, [[48, 30], [58, 52], [84, 54], [64, 70], [71, 92], [48, 79], [25, 92], [32, 70], [12, 54], [38, 52]], '#ff7a3a');
    hp(g, [[24, 34], [20, 8], [36, 20], [48, 4], [60, 20], [76, 8], [72, 34]], '#ffd04a'); hc(g, 48, 25, 4, '#e8402a', 0);
  },
  plan: g => { // a blueprint
    hp(g, [[10, 16], [86, 16], [86, 82], [10, 82]], '#2a6ad0'); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(10 + i * 15, 18); g.lineTo(10 + i * 15, 80); g.moveTo(12, 16 + i * 13); g.lineTo(84, 16 + i * 13); g.stroke(); }
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(34, 34, 28, 28); g.strokeRect(20, 26, 8, 8); g.strokeRect(68, 62, 8, 8);
  },
  book: g => { hp(g, [[48, 24], [10, 14], [10, 76], [48, 88]], '#fff4d8'); hp(g, [[48, 24], [86, 14], [86, 76], [48, 88]], '#f0dcae'); g.lineWidth = 4; g.strokeStyle = '#b09468'; for (const y of [32, 46, 60]) { g.beginPath(); g.moveTo(18, y - 4); g.lineTo(40, y + 3); g.moveTo(56, y + 3); g.lineTo(78, y - 4); g.stroke(); } hp(g, [[62, 18], [74, 15], [74, 44], [68, 38], [62, 46]], '#e8402a', 4); },
  pals: g => { person(g, 32, 36, 1.1, '#3a8ae0', '#f2c03a'); person(g, 66, 40, 1.1, '#e86aa8', '#4cc040'); },
  list: g => { // a checklist
    hp(g, [[16, 14], [80, 14], [80, 90], [16, 90]], '#c88a50'); hp(g, [[23, 22], [73, 22], [73, 83], [23, 83]], '#fffaf0', 3); hp(g, [[36, 6], [60, 6], [60, 22], [36, 22]], '#c4ccd6', 4);
    for (const [y, on] of [[34, 1], [51, 1], [68, 0]]) { g.lineWidth = 5; g.lineCap = 'round'; g.strokeStyle = on ? '#2a9a3a' : '#c8b48c'; g.beginPath(); if (on) { g.moveTo(29, y); g.lineTo(34, y + 6); g.lineTo(42, y - 6); } else { g.rect(30, y - 5, 10, 10); } g.stroke(); g.strokeStyle = '#8a6a4a'; g.beginPath(); g.moveTo(50, y); g.lineTo(66, y); g.stroke(); }
  },
  scroll: g => { // a battle report: a paper sheet with a wax seal
    hp(g, [[22, 12], [74, 12], [74, 82], [22, 82]], '#fff4d8'); hp(g, [[16, 6], [80, 6], [80, 18], [16, 18]], '#e0c088'); hp(g, [[16, 78], [80, 78], [80, 90], [16, 90]], '#e0c088');
    g.lineWidth = 5; g.lineCap = 'round'; g.strokeStyle = '#b09468'; for (const [y, w] of [[32, 40], [44, 34], [56, 26]]) { g.beginPath(); g.moveTo(30, y); g.lineTo(30 + w, y); g.stroke(); }
    hc(g, 64, 64, 12, '#d8402a', 4); hc(g, 64, 64, 5, '#ff8a6a', 0);
  },
  sack: g => { // a sack spilling planks, bolts and snacks
    hp(g, [[30, 30], [66, 30], [80, 62], [74, 88], [22, 88], [16, 62]], '#c8945a'); hp(g, [[34, 18], [62, 18], [58, 32], [38, 32]], '#a8743a', 4);
    hc(g, 48, 60, 13, '#f2c03a', 4); g.fillStyle = '#a8743a'; g.font = 'bold 18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', 48, 61);
  },
  cog: g => { g.save(); g.translate(48, 48); for (const [c, w, l] of [[ink, 24, 44], ['#c4ccd6', 15, 39]]) { g.fillStyle = c; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-w / 2, -l, w, l); g.restore(); } g.beginPath(); g.arc(0, 0, c === ink ? 33 : 28, 0, 7); g.fill(); } hc(g, 0, 0, 12, '#5a4232'); g.restore(); },
  barr: g => { // a little barracks with a flag
    hp(g, [[12, 46], [84, 46], [84, 88], [12, 88]], '#7a9ad8'); hp(g, [[6, 48], [24, 22], [72, 22], [90, 48]], '#2f5fc0'); hp(g, [[40, 60], [56, 60], [56, 88], [40, 88]], '#3a2614', 4); hp(g, [[46, 4], [74, 10], [46, 18]], '#ffd04a', 4); g.fillStyle = ink; g.fillRect(43, 2, 5, 22);
  },
  yard: g => { hp(g, [[18, 44], [78, 44], [78, 88], [18, 88]], '#f4dcae'); hp(g, [[48, 8], [92, 48], [4, 48]], '#e8402a'); hp(g, [[40, 60], [56, 60], [56, 88], [40, 88]], '#7a4a22', 4); },
  tower: g => { hp(g, [[26, 36], [70, 36], [76, 90], [20, 90]], '#b8b0a2'); hp(g, [[16, 10], [30, 10], [30, 18], [41, 18], [41, 10], [55, 10], [55, 18], [66, 18], [66, 10], [80, 10], [80, 38], [16, 38]], '#d4ccbe'); hp(g, [[42, 50], [54, 50], [54, 68], [42, 68]], '#4a3a2a', 3); },
  chess: g => { // a tactics board with two sides on it
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = (i + j) % 2 ? '#7cbd4f' : '#dff0b8'; g.fillRect(10 + i * 19, 10 + j * 19, 19, 19); }
    g.lineWidth = 6; g.strokeStyle = ink; g.strokeRect(10, 10, 76, 76); hc(g, 29, 67, 13, '#3a8ae0'); hc(g, 67, 29, 13, '#e8402a'); hl(g, [[42, 55], [52, 44]], '#fff', 4);
  },
  bow: g => { // a plunger on a bow
    g.lineCap = 'round'; g.beginPath(); g.arc(30, 48, 40, -1.15, 1.15); g.lineWidth = 15; g.strokeStyle = ink; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#c88a50'; g.stroke();
    g.beginPath(); g.moveTo(46, 12); g.lineTo(20, 48); g.lineTo(46, 84); g.lineWidth = 4; g.strokeStyle = '#f4ece0'; g.stroke();
    hl(g, [[18, 48], [76, 48]], '#f0c060', 5); hp(g, [[72, 34], [90, 30], [90, 66], [72, 62]], '#e8402a');
  },
  relic: g => { // a glowing guitar pick
    g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 34 : 46; g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r); } g.closePath(); g.fillStyle = '#ffe27a'; g.fill(); g.lineWidth = 4; g.strokeStyle = ink; g.stroke();
    g.beginPath(); g.moveTo(48, 80); g.bezierCurveTo(34, 70, 20, 40, 26, 28); g.bezierCurveTo(32, 18, 64, 18, 70, 28); g.bezierCurveTo(76, 40, 62, 70, 48, 80); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = 6; g.stroke();
    g.beginPath(); g.ellipse(39, 34, 7, 5, -.5, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
  },
  hunt: g => { // a paw print of a duck on a signpost
    hl(g, [[48, 50], [48, 90]], '#8a5a32', 9); hp(g, [[10, 12], [74, 12], [90, 34], [74, 56], [10, 56]], '#c88a50');
    for (const [x, y] of [[26, 24], [46, 18], [62, 28]]) hl(g, [[36, 46], [x, y]], '#ffb03a', 5); hc(g, 36, 45, 5, '#ffb03a', 0);
  },
  lock: g => { g.beginPath(); g.arc(48, 38, 18, Math.PI, 0); g.lineTo(66, 52); g.moveTo(30, 38); g.lineTo(30, 52); g.lineWidth = 16; g.strokeStyle = ink; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#c4ccd6'; g.stroke(); hp(g, [[18, 46], [78, 46], [78, 88], [18, 88]], '#f2c03a'); hc(g, 48, 64, 7, ink, 0); g.fillStyle = ink; g.fillRect(45, 64, 6, 13); },
  reinf: g => { g.beginPath(); g.moveTo(48, 6); g.lineTo(86, 18); g.quadraticCurveTo(88, 68, 48, 92); g.quadraticCurveTo(8, 68, 10, 18); g.closePath(); g.fillStyle = '#3a8ae0'; g.fill(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke(); hp(g, [[40, 28], [56, 28], [56, 42], [70, 42], [70, 57], [56, 57], [56, 71], [40, 71], [40, 57], [26, 57], [26, 42], [40, 42]], '#fff', 4); },
  rduck: g => {
    g.lineJoin = 'round'; g.lineCap = 'round';
    // body
    g.beginPath(); g.moveTo(14, 58); g.bezierCurveTo(10, 84, 40, 90, 60, 86); g.bezierCurveTo(80, 83, 90, 70, 86, 54);
    g.bezierCurveTo(84, 46, 78, 46, 74, 50); g.bezierCurveTo(70, 56, 58, 58, 50, 56); g.bezierCurveTo(36, 54, 22, 46, 14, 58); g.closePath();
    let gr = g.createLinearGradient(0, 46, 0, 88); gr.addColorStop(0, '#ffe56a'); gr.addColorStop(1, '#f29a16');
    g.fillStyle = gr; g.fill(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke();
    // wing
    g.beginPath(); g.moveTo(34, 64); g.bezierCurveTo(40, 80, 60, 80, 66, 68); g.bezierCurveTo(56, 72, 44, 70, 34, 64); g.fillStyle = '#f2a81e'; g.fill(); g.lineWidth = 4; g.stroke();
    // head
    g.beginPath(); g.arc(58, 32, 22, 0, 7); gr = g.createRadialGradient(52, 24, 4, 58, 32, 24); gr.addColorStop(0, '#fff4a8'); gr.addColorStop(1, '#ffc82a');
    g.fillStyle = gr; g.fill(); g.lineWidth = 6; g.stroke();
    // beak
    g.beginPath(); g.moveTo(74, 34); g.quadraticCurveTo(92, 30, 94, 40); g.quadraticCurveTo(86, 48, 72, 44); g.closePath(); g.fillStyle = '#ff7a1a'; g.fill(); g.lineWidth = 5; g.stroke();
    // angry eye + brow
    g.beginPath(); g.arc(64, 30, 4.5, 0, 7); g.fillStyle = ink; g.fill();
    g.beginPath(); g.moveTo(54, 20); g.lineTo(72, 26); g.lineWidth = 6; g.stroke();
    // shine
    g.beginPath(); g.arc(48, 22, 5, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    g.beginPath(); g.ellipse(30, 62, 7, 4, -.4, 0, 7); g.fill();
  },
};
const iconCache = new Map();
export function iconCanvas(name) {
  if (!iconCache.has(name) && HI_DRAW[name]) { const c = mk(96, 96); HI_DRAW[name](c.getContext('2d')); iconCache.set(name, c); }
  if (!iconCache.has(name)) { const c = mk(16, 16); (ICON_DRAW[name] || ICON_DRAW.star)(c.getContext('2d')); iconCache.set(name, c); }
  return iconCache.get(name);
}
export function icon(name, size = 16) {
  const k = 'icon:' + name;
  if (!cache.has(k)) cache.set(k, iconCanvas(name).toDataURL());
  return `<img class="ic${HI_DRAW[name] ? ' hi' : ''}" src="${cache.get(k)}" width="${size}" height="${size}" alt="">`;
}
