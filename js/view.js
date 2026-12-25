// Canvas, camera and touch/mouse input.
// The Yard and battles use an angled (isometric) view: tile (x, y) maps to a diamond on screen.
// Game code keeps working in "world px" (tile * T); toScreen/toWorld do the projection.
// The Sprawl map uses the same camera but flat (V.iso = false).
import { GRID, B } from './data.js';
import { buildingSprite, gildSprite, star, drawLive, drawFence, rubble, scaffold, HWI, HHI, HOL, onSay } from './art.js';
import { once, rgb, mix, rgba, rnd, grain, treePic, farLand, castOf, seamOf, smudge, puff, cloudShade, lampOpen, caustics, glow, calm, noise } from './light.js';
import { kingdomId, kingdomOf } from './kingdoms.js';
import Glass, { start as glassStart, show as glassShow, pace } from './glass.js';

export const T = 32;               // world px per tile (game logic units)
export const HW = HWI, HH = HHI;   // half tile width / height on screen at zoom 1
export const V = { cv: null, g: null, W: 0, H: 0, dpr: 1, cam: { x: 0, y: 0, z: 1 }, bounds: null, scene: null, t: 0, zmin: .3, zmax: 2, iso: true, boardSize: GRID, shake: 0, sx: 0, sy: 0 };

export function initView(cv, ink) {
  V.cv = cv; V.g = cv.getContext('2d'); if (ink && ink.getContext) { V.ink = ink; V.ig = ink.getContext('2d'); }
  // iPhone (Safari and home screen) reports a short innerHeight at launch and after rotating, which left
  // a band under the status bar. The canvas is sized by CSS to the whole screen, and we measure what it
  // actually covers, on every hint the browser gives plus a light poll.
  const measure = () => {
    const r = cv.getBoundingClientRect(), vv = window.visualViewport;
    const W = Math.round(Math.max(r.width, innerWidth, vv ? vv.width : 0)), H = Math.round(Math.max(r.height, innerHeight, vv ? vv.height : 0));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W === V.W && H === V.H && dpr === V.dpr) return;
    V.dpr = dpr; V.W = W; V.H = H;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (V.ink) { V.ink.width = cv.width; V.ink.height = cv.height; }
    if (V.scene && V.scene.resize) V.scene.resize();
    clampCam();
  };
  const soon = () => { measure(); for (const t of [60, 250, 700, 1500]) setTimeout(measure, t); };
  addEventListener('resize', soon); addEventListener('orientationchange', soon); addEventListener('pageshow', soon);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); });
  if (window.visualViewport) visualViewport.addEventListener('resize', soon);
  soon(); setInterval(measure, 2000);
  const pts = new Map();
  let drag = null, pinch = null, claimed = false;
  // iPhone can lose a finger's lift (an alert, a swipe home, a sheet opening mid-touch). A stale finger left in
  // pts made every later tap look like the second finger of a pinch, so nothing could be tapped. Clear it all
  // whenever a fresh first finger lands, the capture is lost, or the page goes to the background.
  const reset = () => { pts.clear(); pinch = null; drag = null; if (claimed && V.scene && V.scene.up) try { V.scene.up(false); } catch {} claimed = false; };
  cv.addEventListener('pointerdown', e => {
    if (e.isPrimary !== false && pts.size && !pts.has(e.pointerId)) reset();
    try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: V.cam.z }; drag = null;
      if (claimed && V.scene && V.scene.up) V.scene.up(); claimed = false;
      return;
    }
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    claimed = !!(V.scene && V.scene.down && V.scene.down(wx, wy, e.clientX, e.clientY));
    drag = { x: e.clientX, y: e.clientY, cx: V.cam.x, cy: V.cam.y, moved: 0, t: performance.now() };
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z * d / pinch.d);
      return;
    }
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    if (claimed) { V.scene.move(...toWorld(e.clientX, e.clientY), e.clientX, e.clientY); return; }
    V.cam.x = drag.cx - (e.clientX - drag.x) / V.cam.z;
    V.cam.y = drag.cy - (e.clientY - drag.y) / V.cam.z;
    clampCam();
  });
  const up = e => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!drag) return;
    const tap = drag.moved < 10 && performance.now() - drag.t < 600;
    if (claimed) { V.scene.up(tap); claimed = false; }
    else if (tap && V.scene && V.scene.tap) V.scene.tap(...toWorld(e.clientX, e.clientY), e.clientX, e.clientY);
    drag = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (claimed && V.scene && V.scene.up) V.scene.up(false); claimed = false; drag = null; });
  cv.addEventListener('lostpointercapture', e => { if (pts.has(e.pointerId)) { pts.delete(e.pointerId); if (!pts.size) reset(); } });
  addEventListener('blur', reset); document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, V.cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
}

export function zoomAt(sx, sy, z) {
  z = Math.max(V.zmin, Math.min(V.zmax, z));
  const ix = (sx - V.W / 2) / V.cam.z + V.cam.x, iy = (sy - V.H / 2) / V.cam.z + V.cam.y;
  V.cam.z = z;
  V.cam.x = ix - (sx - V.W / 2) / z; V.cam.y = iy - (sy - V.H / 2) / z;
  clampCam();
}
export function clampCam() {
  const b = V.bounds; if (!b) return;
  V.cam.x = Math.max(b.x0, Math.min(b.x1, V.cam.x)); V.cam.y = Math.max(b.y0, Math.min(b.y1, V.cam.y));
}

// Projection. h lifts a point straight up (screen px at zoom 1).
export const isoX = (tx, ty) => (tx - ty) * HW;
export const isoY = (tx, ty) => (tx + ty) * HH;
export function toScreen(wx, wy, h = 0) {
  const z = V.cam.z;
  if (!V.iso) return [(wx - V.cam.x) * z + V.W / 2 + V.sx, (wy - V.cam.y) * z + V.H / 2 + V.sy];
  const tx = wx / T, ty = wy / T;
  return [(isoX(tx, ty) - V.cam.x) * z + V.W / 2 + V.sx, (isoY(tx, ty) - h - V.cam.y) * z + V.H / 2 + V.sy];
}
export function toWorld(sx, sy) {
  const ix = (sx - V.W / 2) / V.cam.z + V.cam.x, iy = (sy - V.H / 2) / V.cam.z + V.cam.y;
  if (!V.iso) return [ix, iy];
  const tx = (ix / HW + iy / HH) / 2, ty = (iy / HH - ix / HW) / 2;
  return [tx * T, ty * T];
}
// Screen position of a tile point (tiles, not world px).
export const tileScreen = (tx, ty, h = 0) => toScreen(tx * T, ty * T, h);

export function fitYard(close = true, N = GRID) {
  V.iso = true; V.boardSize = N;
  const w = N * HW * 2, h = N * HH * 2;
  const fit = Math.min(V.W / (w + 60), (V.H - 120) / (h + 140));
  V.zmin = Math.max(N === GRID ? .22 : .12, fit * .92);
  V.zmax = 1.7;
  V.cam.z = close ? Math.max(fit, Math.min(1.05, V.W / (w * .5))) : fit;
  V.cam.x = 0; V.cam.y = h / 2 + 10;
  V.bounds = { x0: -w / 2, y0: 0, x1: w / 2, y1: h + 20 };
  clampCam();
}

// Point the camera at a set of buildings (tiles), zoomed to fit them with room around.
export function focusOn(list) {
  if (!list.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const b of list) { const s = b.s || B[b.t].size; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + s); y1 = Math.max(y1, b.y + s); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, span = (x1 - x0) + (y1 - y0) + 8;
  V.cam.x = isoX(cx, cy); V.cam.y = isoY(cx, cy) - 30;
  V.cam.z = Math.max(V.zmin, Math.min(1.25, V.W / (span * HW), (V.H - 230) / (span * HH + 120)));
  clampCam();
}

// ---- the lit sheet over the canvas (glass.js) ----
export function startGlass(sheet) { const n = noise(256, 9).getContext('2d').getImageData(0, 0, 256, 256).data, o = new Float32Array(65536); for (let i = 0; i < 65536; i++) o[i] = n[i * 4] / 255; glassStart(sheet, o); }
export const openLight = () => lampOpen(V.cv, V.W, V.H, V.dpr); // before a frame is drawn
export function present(now) { // after it
  Glass.org = toScreen(0, 0).map(v => v * V.dpr); Glass.unit = V.cam.z * V.dpr; glassShow(V.cv, V.t); if (now) pace(now);
}

// Shake the camera (decays in the main loop).
export function shake(n) { V.shake = Math.min(14, Math.max(V.shake, n)); }
export function stepShake(dt) {
  if (V.shake > .1) { V.sx = (Math.random() - .5) * V.shake * 2; V.sy = (Math.random() - .5) * V.shake * 2; V.shake *= Math.pow(.02, dt); }
  else { V.shake = 0; V.sx = V.sy = 0; }
}

// ---- the pond outside the Yard's front fence. Its banks are painted into the ground; the water itself is drawn live:
// the trees and the lantern behind it stand on their heads in it, light ripples over its bed, and a little of it moves.
const POND = { i: 18.2, j: GRID + 2.9, a: 5.6, b: 1.75 }; // middle and half sizes, in tiles
const pondR = q => 1 + .07 * Math.sin(q * 3 + 1) + .05 * Math.sin(q * 5 + 2);
function pondPath(g, P, grow = 0) { g.beginPath(); for (let k = 0; k <= 60; k++) { const q = k / 60 * Math.PI * 2, m = pondR(q), [x, y] = P(POND.i + Math.cos(q) * (POND.a * m + grow), POND.j + Math.sin(q) * (POND.b * m + grow)); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
const inPond = (i, j, grow) => { const x = i - POND.i, y = j - POND.j, q = Math.atan2(y / POND.b, x / POND.a), m = pondR(q); return (x / (POND.a * m + grow)) ** 2 + (y / (POND.b * m + grow)) ** 2 < 1; };
const BANK = [['pine', 11.6, GRID + .9, 1, 1], ['leaf', 12.9, GRID + .5, .8, 0], ['pine', 14.3, GRID + .42, .72, 2], ['leaf', 21.4, GRID + .5, .66, 1], ['pine', 22.6, GRID + .75, .86, 3]]; // kind, tile, size, look
const LAMP = [17.6, GRID + .62];
function lanternPic(snow) { return once('lantern' + snow, 48, 96, g => { g.scale(2, 2); g.translate(12, 46); const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,240,200,.35)'; g.fillRect(x, y, w * .3, h); g.fillStyle = 'rgba(10,8,40,.3)'; g.fillRect(x + w * .7, y, w * .3, h); };
  box(-6, -4, 12, 4, '#6a6478'); box(-2.5, -22, 5, 18, '#7c768a'); box(-7, -25, 14, 3, '#6a6478'); g.fillStyle = '#ffd27a'; g.fillRect(-5, -34, 10, 9); g.fillStyle = '#fff6d0'; g.fillRect(-3, -33, 5, 7); g.fillStyle = '#4a4458'; g.fillRect(-5.6, -34, 1.6, 9); g.fillRect(4, -34, 1.6, 9); g.fillRect(-.6, -34, 1.2, 9);
  g.fillStyle = snow ? '#9dbbe0' : '#5a5468'; g.beginPath(); g.moveTo(-10, -33); g.lineTo(0, -42); g.lineTo(10, -33); g.fill(); g.fillStyle = snow ? '#ffffff' : '#8a8498'; g.beginPath(); g.moveTo(-10, -34.6); g.lineTo(0, -43.4); g.lineTo(snow ? 9 : 1, -35); g.fill(); }); }
let PB = (() => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const g = { beginPath() {}, closePath() {}, moveTo(x, y) { this.lineTo(x, y); }, lineTo(x, y) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }; pondPath(g, (i, j) => [(i - j) * HWI, (i + j) * HHI]); return [Math.floor(x0) - 4, Math.floor(y0) - 4, Math.ceil(x1 - x0) + 8, Math.ceil(y1 - y0) + 8]; })(); // its box in world px
let pondBoard = GRID;
function positionPond(N) {
  if (N === pondBoard) return;
  const d = N - pondBoard;
  POND.j += d; for (const bank of BANK) bank[2] += d; LAMP[1] += d;
  PB = [PB[0] - d * HWI, PB[1] + d * HHI, PB[2], PB[3]];
  pondBoard = N;
}
function pondMask(snow) { return once('pondmask' + snow, PB[2], PB[3], g => { g.translate(-PB[0], -PB[1]); pondPath(g, (i, j) => [isoX(i, j), isoY(i, j)], snow ? -.42 : -.12); g.shadowColor = '#000'; g.shadowBlur = 6; g.fillStyle = '#000'; g.fill(); }); }
function pondMirror(snow, lair) { return once(`pondmir${snow}${lair}`, PB[2], PB[3], g => { // everything on the far bank, turned over at its own foot
  g.translate(-PB[0], -PB[1]); for (const [kind, i, j, s, v] of BANK) { const x = isoX(i, j), y = isoY(i, j); g.save(); g.translate(x, y); g.scale(1, -1); g.drawImage(treePic(kind, v, snow, lair), -32 * s, -74 * s - 6, 64 * s, 80 * s); g.restore(); }
  { const x = isoX(...LAMP), y = isoY(...LAMP); g.save(); g.translate(x, y); g.scale(1, -1); g.drawImage(lanternPic(snow), -12, -48, 24, 48); g.restore(); }
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,70,120,.34)'; g.fillRect(PB[0], PB[1], PB[2], PB[3]); }); }
let wet = null;
// The stone lantern on the bank: its glow, the light it leaves on the snow, and the same light lying in the water.
export function pondLight(k = .7) { const g = V.g, z = V.cam.z, t = calm ? 0 : V.t, [x, y] = tileScreen(...LAMP), f = k * (1 + .06 * Math.sin(t * 7) + .04 * Math.sin(t * 11.3)); if (x < -90 || x > V.W + 90 || y < -90 || y > V.H + 90) return;
  glow(g, x, y - 29 * z, 13 * z, '#fff0b8', .8 * f); glow(g, x, y - 29 * z, 46 * z, '#ffb84a', .6 * f); g.save(); g.translate(x, y); g.scale(1, .5); glow(g, 0, 0, 84 * z, '#ff9a3a', .36 * f); g.restore();
  for (let i = 0; i < 6; i++) { const a = .6 + .4 * Math.sin(t * 2.3 + i * 1.7); g.save(); g.translate(x + Math.sin(t * 1.9 + i) * 2 * z, y + (24 + i * 7.5) * z); g.scale(1, .3); glow(g, 0, 0, (13 - i * .8) * z, i % 2 ? '#ffc860' : '#ffa040', a * f * .95); g.restore(); } }
function drawPond(g, theme) {
  const z = V.cam.z, X = (PB[0] - V.cam.x) * z + V.W / 2 + V.sx, Y = (PB[1] - V.cam.y) * z + V.H / 2 + V.sy; if (X > V.W || Y > V.H || X + PB[2] * z < 0 || Y + PB[3] * z < 0) return;
  const snow = !!HOL.snow, lair = theme === 'lair' && snow, t = calm ? 0 : V.t, [w, h] = [PB[2], PB[3]], plain = Glass.gear > 2; if (!wet) { wet = document.createElement('canvas'); wet.width = w; wet.height = h; }
  const q = wet.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, w, h);
  const m = pondMirror(snow, lair); q.globalAlpha = .82; if (plain) q.drawImage(m, 0, 0); else for (let y = 0; y < h; y += 5) q.drawImage(m, 0, y, w, 5, Math.sin(y * .21 + t * 1.7) * 1.5 + Math.sin(y * .07 - t * 1.1) * 1.2, y, w, 5); // the mirror sways line by line
  if (!plain) { for (let i = 0; i < 2; i++) puff(q, ((t * 5 + i * 190) % (w + 160)) - 80, h * (.55 + i * .2), 70, '#e8f4ff', .16); // clouds in it
    caustics(q, -((t * 4) % 110), -((t * 1.5) % 55), w + 110, h + 55, t, .34, 110); }
  q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(pondMask(snow), 0, 0); q.globalCompositeOperation = 'source-over';
  g.drawImage(wet, X, Y, w * z, h * z);
pondLight();
  if (!plain) for (let i = 0; i < 7; i++) { const a = Math.sin(t * (1.1 + i * .23) + i * 2.1), k = i * 2.399, x = isoX(POND.i + Math.cos(k) * POND.a * .7, POND.j + Math.sin(k) * POND.b * .6), y = isoY(POND.i + Math.cos(k) * POND.a * .7, POND.j + Math.sin(k) * POND.b * .6); if (a > .3) glow(g, (x - V.cam.x) * z + V.W / 2 + V.sx, (y - V.cam.y) * z + V.H / 2 + V.sy, 7 * z, '#ffffff', (a - .3) * 1.1); }
}

// ---- Ground: a lawn on a hilltop, in a ring of forest, with a rocky drop at the front. Drawn once into a canvas. ----
const M = 9, GS = .75, DROP = 150; // margin tiles, ground canvas scale, height of the cliff
let ground = null, groundKey = ''; const grounds = new Map(); // the last few, so going back and forth is instant
function hsh(i, j) { let h = (i * 374761393 + j * 668265263) >>> 0; h = (h ^ (h >>> 13)) * 1274126177 >>> 0; return (h ^ (h >>> 16)) >>> 0; }
function makeGround(theme, haze, N, skin = 'classic') {
  const n = N + M * 2, c = document.createElement('canvas');
  c.width = Math.ceil(n * HW * 2 * GS); c.height = Math.ceil((n * HH * 2 + 40 + DROP) * GS);
  const g = c.getContext('2d');
  g.scale(GS, GS);
  const ox = n * HW, oy = 40, W = n * HW * 2, H = n * HH * 2; // tile (-M, -M) top corner at (ox, oy)
  const P = (i, j) => [ox + (i - j) * HW, oy + (i + j) * HH];
  const dia = (i, j, w, h, col) => { const [a, b] = P(i, j), [c2, d] = P(i + w, j), [e, f] = P(i + w, j + h), [k, l] = P(i, j + h); g.fillStyle = col; g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.lineTo(e, f); g.lineTo(k, l); g.closePath(); g.fill(); };
  // Duckmas covers every lawn in snow and its lair is ice at night. Other events bring their own lair floor, and a few recolour the Yard.
  const evg = theme === 'lair' && !HOL.snow ? HOL.lg : theme === 'home' && HOL.on ? HOL.yg : null;
  const lair = theme === 'lair' && HOL.snow, snow = HOL.snow, R = rnd(4711);
  const home = theme === 'home' ? kingdomOf(skin) : kingdomOf('classic');
  const winter = cols => cols.map(c => mix(c, '#e4eef8', .52));
  const out = home.outer ? (snow ? winter(home.outer) : home.outer) : evg ? evg[0] : lair ? ['#4a6488', '#465f82'] : snow ? ['#bccfe4', '#b7cbe1'] : theme === 'duck' ? ['#4f7a35', '#527e37'] : ['#477a32', '#4a7e34'];
  const inn = home.grass ? (snow ? winter(home.grass) : home.grass) : evg ? evg[1] : lair ? ['#8fb0d0', '#86a7c9'] : snow ? ['#e6eef8', '#dde8f4'] : theme === 'duck' ? ['#8fb85a', '#88b255'] : ['#7cbd4f', '#76b74b'];
  // the drop at the front: layered rock, darker on the right where the sun does not reach, melting into the mist
  const [lx, ly] = P(0, n), [bx, by] = P(n, n), [rx, ry] = P(n, 0), rock = lair ? '#4a5f88' : snow ? '#7d7f96' : mix('#8a6a48', out[0], .2);
  for (const [x0, y0, x1, y1, side] of [[lx, ly, bx, by, 0], [bx, by, rx, ry, 1]]) {
    const wall = (dy0, dy1, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x0, y0 + dy0); const m = 60; for (let i = 0; i <= m; i++) g.lineTo(x0 + (x1 - x0) * i / m, y0 + (y1 - y0) * i / m + dy0 + (dy0 ? (hsh(i, side * 9 + dy0) % 9) - 4 : 0)); for (let i = m; i >= 0; i--) g.lineTo(x0 + (x1 - x0) * i / m, y0 + (y1 - y0) * i / m + dy1); g.closePath(); g.fill(); };
    wall(-1, DROP, mix(rock, '#1a1430', side ? .42 : .08));
    for (let k = 0; k < 5; k++) wall(14 + k * 26, DROP, rgba(mix(rock, k % 2 ? '#1a1430' : '#ffe6c0', side ? .45 : .22), .35));
    for (let i = 0; i < 90; i++) { const p = R(), x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p, d = 10 + R() * 90, l = 14 + R() * 40; g.fillStyle = `rgba(20,14,40,${.1 + R() * .16})`; g.beginPath(); g.moveTo(x, y + d); g.lineTo(x + 3 + R() * 6, y + d + 2); g.lineTo(x + 2, y + d + l); g.fill(); g.fillStyle = `rgba(255,240,215,${side ? .06 : .2})`; g.fillRect(x - 4, y + d, 3, l * .5); }
    // roots of grass or a thick lip of snow hanging over
    for (const [hang, col] of snow ? [[17, '#9fb8dc'], [12, lair ? '#a8c4e0' : '#ffffff']] : [[15, mix(out[0], '#0c1a10', .45)], [10, out[1]]]) { g.fillStyle = col; g.beginPath(); g.moveTo(x0, y0 - 2); for (let i = 0; i <= 90; i++) { const p = i / 90; g.lineTo(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p + hang * (.35 + (hsh(i, side + 40) % 100) / 110)); } g.lineTo(x1, y1 - 2); g.closePath(); g.fill(); }
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; // the foot of the cliff dissolves
  for (let x = 0; x < c.width; x += 4) { const wx = x / GS, top = by - Math.abs(wx - bx) * HH / HW, k = g.createLinearGradient(0, (top + DROP * .35) * GS, 0, (top + DROP) * GS); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(1, '#000'); g.fillStyle = k; g.fillRect(x, (top + DROP * .35) * GS, 4, DROP * GS); }
  g.restore();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const ti = i - M, tj = j - M, inside = ti >= 0 && tj >= 0 && ti < N && tj < N;
    const ch = ((ti >> 1) + (tj >> 1)) & 1;
    dia(i, j, 1.02, 1.02, inside ? inn[ch] : out[(i + j) & 1]);
  }
  // everything painted from here on stays on the hilltop
  g.save(); g.beginPath(); g.moveTo(...P(0, 0)); g.lineTo(rx, ry); g.lineTo(bx, by); g.lineTo(lx, ly); g.closePath(); g.clip();
  // broad soft patches: thicker grass or deeper drifts
  for (let i = 0; i < 150; i++) {
    const [x, y] = P(R() * n, R() * n), r = 30 + R() * 90, up = R() < .5, k = g.createRadialGradient(0, 0, 0, 0, 0, r), col = snow ? (up ? '255,255,255' : '128,160,210') : up ? '225,245,120' : '20,70,30';
    k.addColorStop(0, `rgba(${col},${snow ? .28 : .15})`); k.addColorStop(1, `rgba(${col},0)`); g.save(); g.translate(x, y); g.scale(1, .5); g.fillStyle = k; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
  }
  // blades, flowers and pebbles, or wind ripples and little humps of snow
  for (let i = 0; i < 2600; i++) {
    const u = R() * n, v = R() * n, [x, y] = P(u, v), inside = u > M && v > M && u < M + N && v < M + N, q = R();
    if (snow) {
      if (q < .5) { g.strokeStyle = `rgba(110,146,200,${inside ? .2 : .28})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 3, x + 14 + R() * 10, y + 1); g.stroke(); }
      else if (q < .62) { g.fillStyle = 'rgba(100,136,196,.3)'; g.beginPath(); g.ellipse(x + 1.5, y + 1.5, 7, 3, 0, 0, 7); g.fill(); g.fillStyle = lair ? '#c0d8ee' : '#fff'; g.beginPath(); g.ellipse(x, y, 6, 2.8, 0, 0, 7); g.fill(); }
      else if (!inside && q < .66) { g.strokeStyle = '#8a7a5a'; g.lineWidth = 1.3; for (let b = 0; b < 4; b++) { g.beginPath(); g.moveTo(x + b * 2, y); g.lineTo(x + b * 3 - 3, y - 6 - R() * 4); g.stroke(); } }
    } else {
      const base = inside ? inn[0] : out[0];
      if (q < .8) { g.strokeStyle = rgba(mix(base, q < .4 ? '#f4ffb0' : '#0c3a14', .38), .75); g.lineWidth = 1.3; for (let b = 0; b < 3; b++) { g.beginPath(); g.moveTo(x + b * 2.4, y); g.lineTo(x + b * 3.4 - 2.4, y - 3 - R() * 4); g.stroke(); } }
      else if (q < .86) { g.fillStyle = 'rgba(10,30,10,.3)'; g.fillRect(x - 1, y + 1.4, 4, 1.4); g.fillStyle = ['#f4e36a', '#ffffff', '#ff9ab8', '#b8a0ff'][i % 4]; for (const [a, b] of [[-1.6, 0], [1.6, 0], [0, -1.4], [0, 1.4]]) { g.beginPath(); g.arc(x + a, y + b, 1.3, 0, 7); g.fill(); } g.fillStyle = '#ffb02a'; g.fillRect(x - .7, y - .7, 1.4, 1.4); }
      else if (q < .88) { g.fillStyle = 'rgba(10,30,10,.3)'; g.beginPath(); g.ellipse(x + 2, y + 1.5, 4.5, 2.2, 0, 0, 7); g.fill(); g.fillStyle = '#a8a294'; g.beginPath(); g.ellipse(x, y, 4, 2.4, 0, 0, 7); g.fill(); g.fillStyle = '#d8d2c2'; g.beginPath(); g.ellipse(x - 1, y - .8, 2, 1, 0, 0, 7); g.fill(); }
    }
  }
  // the Yard's edge: a worn curb, light on the near side and shaded on the far side
  const E = [P(M, M), P(M + N, M), P(M + N, M + N), P(M, M + N)], ring = (d, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); E.forEach(([x, y], i) => i ? g.lineTo(x, y + d) : g.moveTo(x, y + d)); g.closePath(); g.stroke(); };
  ring(4, snow ? 'rgba(80,110,170,.35)' : 'rgba(20,50,16,.35)', 7); ring(0, snow ? '#ffffff' : mix(inn[0], '#fff8d0', .4), 5); ring(-1.2, 'rgba(255,255,255,.35)', 1.5);
  // the sun comes from the upper left, and the woods lay a ring of shade on the grass
  let k = g.createLinearGradient(W * .22, H * .1, W * .78, H * .92); k.addColorStop(0, snow ? 'rgba(255,226,190,.42)' : 'rgba(255,240,150,.32)'); k.addColorStop(.45, 'rgba(255,240,190,0)'); k.addColorStop(1, snow ? 'rgba(60,70,170,.3)' : 'rgba(10,30,80,.32)'); g.fillStyle = k; g.fillRect(0, 0, W, H + 60);
  // forest ring
  const trees = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const ti = i - M, tj = j - M, h = hsh(i + 7, j + 3);
    const dOut = Math.max(-ti - 1, -tj - 1, ti - N, tj - N); // tiles outside the yard
    const near = (ti >= N || tj >= N) ? 3 : 2;
    if (dOut < near || HOL.on && ti >= N && ti < N + 7 && tj > 11 && tj < N) continue; // room for the holiday cart
    if (inPond(ti + .5, tj + .5, 1.5)) continue;
    if (h % 100 < 40 + dOut * 7) trees.push([i + .5 + ((h >> 8) % 10 - 5) / 20, j + .5 + ((h >> 12) % 10 - 5) / 20, h]);
  }
  for (const [kind, i, j, s, v] of BANK) trees.push([i + M, j + M, 0, kind, s, v]);
  trees.push([LAMP[0] + M, LAMP[1] + M, 0, 'lantern', .45, 0]);
  trees.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
  const sh = once('treeshade', 64, 32, q => { const f = q.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(8,16,50,.55)'); f.addColorStop(.6, 'rgba(8,16,50,.3)'); f.addColorStop(1, 'rgba(8,16,50,0)'); q.scale(1, .5); q.fillStyle = f; q.fillRect(0, 0, 64, 64); });
  { // the pond's bed and banks: a dark lip, shallows, deep water, sky on the surface, ice at the edges in the cold
    const Q = (i, j) => P(i + M, j + M), [cx, cy] = Q(POND.i, POND.j), warm = evg ? evg[2] : null;
    for (const [d, c] of [[.62, snow ? 'rgba(90,120,180,.35)' : 'rgba(20,40,12,.3)'], [.42, snow ? '#ffffff' : mix(out[0], '#e8d49a', .55)], [.2, snow ? '#b8d0ec' : '#8a6a42']]) { pondPath(g, Q, d); g.fillStyle = c; g.fill(); }
    pondPath(g, Q); g.save(); g.clip(); let k = g.createLinearGradient(cx - 150, cy - 60, cx + 150, cy + 70); const deepC = lair ? '#1c3a6a' : snow ? '#2a6296' : warm ? mix('#1f6a94', warm, .25) : '#1f7096'; k.addColorStop(0, mix(deepC, '#ffe6b8', snow ? .34 : .4)); k.addColorStop(.4, mix(deepC, '#7fd8e8', .22)); k.addColorStop(1, mix(deepC, '#0a1440', .42)); g.fillStyle = k; g.fillRect(cx - 260, cy - 140, 520, 280);
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = Math.sqrt(R()), [x, y] = Q(POND.i + Math.cos(a) * d * POND.a, POND.j + Math.sin(a) * d * POND.b); g.fillStyle = i % 2 ? 'rgba(10,30,70,.2)' : 'rgba(190,230,220,.16)'; g.beginPath(); g.ellipse(x, y, 4 + R() * 8, 2 + R() * 3, 0, 0, 7); g.fill(); }
    pondPath(g, (i, j) => { const [x, y] = Q(i, j); return [x + 5, y + 8]; }, 0); g.lineWidth = 16; g.strokeStyle = 'rgba(8,16,60,.0)'; g.stroke();
    for (let i = 0; i < 6; i++) { pondPath(g, Q); g.lineWidth = (snow ? 34 : 22) - i * 5; g.strokeStyle = snow ? `rgba(226,242,255,${.1 + i * .035})` : `rgba(170,236,226,${.05 + i * .02})`; g.stroke(); } // shallows, or a skirt of ice
    if (snow) for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = .8 + R() * .14, [x, y] = Q(POND.i + Math.cos(a) * POND.a * r, POND.j + Math.sin(a) * POND.b * r); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 16 - 8, y + R() * 8 - 4); g.lineTo(x + R() * 26 - 13, y + R() * 12 - 6); g.stroke(); }
    g.restore();
    for (let i = 0; i < 34; i++) { const a = 3.4 + R() * 5.6, [x, y] = Q(POND.i + Math.cos(a) * (POND.a + .2), POND.j + Math.sin(a) * (POND.b + .16)); if (i % 3 === 0) { const r = 3 + R() * 5; g.fillStyle = 'rgba(8,16,50,.35)'; g.beginPath(); g.ellipse(x + 2, y + 2, r * 1.2, r * .6, 0, 0, 7); g.fill(); g.fillStyle = '#77738a'; g.beginPath(); g.ellipse(x, y - r * .2, r, r * .7, 0, 0, 7); g.fill(); g.fillStyle = snow ? '#fff' : '#c4beb2'; g.beginPath(); g.ellipse(x - r * .15, y - r * .5, r * .75, r * .4, 0, 0, 7); g.fill(); } else for (let b = 0; b < 4; b++) { g.strokeStyle = snow ? ['#a08a5a', '#c8b078'][b & 1] : ['#4f8a32', '#8abf4a'][b & 1]; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + b * 2 - 3, y); g.quadraticCurveTo(x + b * 2 - 3, y - 7, x + b * 4 - 6, y - 10 - R() * 6); g.stroke(); } }
  }
  for (const [i, j, h, , S] of trees) { const [x, y] = P(i, j), s = S || .8 + (h % 7) / 14; g.save(); g.translate(x, y); g.transform(1, .16, 0, 1, 0, 0); g.drawImage(sh, -22 * s, -13 * s, 92 * s, 28 * s); g.restore(); }
  g.restore();
  for (const [i, j, h, own, S, v] of trees) {
    if (own) { const [x, y] = P(i, j); if (own === 'lantern') g.drawImage(lanternPic(snow), x - 12, y - 46, 24, 48); else g.drawImage(treePic(own, v, snow, lair), x - 32 * S, y - 74 * S, 64 * S, 80 * S); continue; }
    const [x, y] = P(i, j), s = .8 + (h % 7) / 14, pine = snow ? h % 4 !== 0 : theme === 'duck' ? h % 3 === 0 : h % 4 === 0, f = h & 64 ? 1 : .92;
    g.drawImage(treePic(pine ? 'pine' : 'leaf', (h >> 3) % 4, snow, lair), x - 32 * s, y - 74 * s * f, 64 * s, 80 * s * f);
  }
  // distance: the back rows sit in the haze, and the light falls off to the right
  g.globalCompositeOperation = 'source-atop';
  k = g.createLinearGradient(0, 0, 0, H * .3); k.addColorStop(0, rgba(haze, .6)); k.addColorStop(1, rgba(haze, 0)); g.fillStyle = k; g.fillRect(0, 0, W, H * .3);
  k = g.createLinearGradient(W * .55, 0, W, H * .4); k.addColorStop(0, 'rgba(24,24,90,0)'); k.addColorStop(1, 'rgba(24,24,90,.26)'); g.fillStyle = k; g.fillRect(0, 0, W, H + DROP + 40);
  g.globalCompositeOperation = 'source-over';
  grain(g, c.width, c.height, snow ? .16 : .3, 1.4, .6, 3, 'soft-light');
  c.ox = ox * GS; c.oy = oy * GS;
  return c;
}
// Keep the page behind the canvas (status bar, overscroll, home bar) the same colour as the ground.
let tint = '';
export function edgeTint(c) {
  if (c === tint || typeof document === 'undefined') return; tint = c;
  document.documentElement.style.background = c; document.body.style.background = c;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', c);
}
export function drawGround(theme = 'home') {
  const g = V.g, evg = theme === 'lair' && !HOL.snow ? HOL.lg : theme === 'home' && HOL.on ? HOL.yg : null;
  const skin = theme === 'home' ? kingdomId(V.kingdom) : 'classic', home = kingdomOf(skin);
  const bg = evg ? evg[2] : theme === 'lair' ? '#34496a' : HOL.snow ? '#9db2c6' : '#2c5020', haze = home.haze ? (HOL.snow ? mix(home.haze, '#becfe6', .42) : home.haze) : evg ? bg : theme === 'lair' ? '#3d5a88' : HOL.snow ? '#8fb2dc' : '#7fae9a';
  const N = V.boardSize || GRID; positionPond(N); const key = theme + ':' + N + ':' + skin + (HOL.on ? '*' + HOL.ev : ''); if (!ground || groundKey !== key) { ground = grounds.get(key); if (!ground) { ground = makeGround(theme, haze, N, skin); if (grounds.size > 2) grounds.clear(); grounds.set(key, ground); } groundKey = key; }
  g.fillStyle = haze; g.fillRect(0, 0, V.W, V.H); edgeTint(haze);
  const cz = V.cam.z, [x, y] = tileScreen(-M, -M), z = cz / GS;
  g.imageSmoothingEnabled = true;
  // the far woods drift a little slower than the hill when you drag, so the drop looks deep
  const far = farLand(haze, HOL.snow, key), fw = 4300 * cz, fh = 3300 * cz, fx = V.W / 2 - V.cam.x * cz * .82 + V.sx - fw / 2, fy = V.H / 2 - (V.cam.y - N * HH) * cz * .82 + V.sy - fh * .47;
  g.drawImage(far, fx, fy, fw, fh);
  const w = ground.width * z, h = ground.height * z, gx = x - ground.ox * z, gy = y - ground.oy * z;
  g.drawImage(ground, gx, gy, w, h); drawPond(g, theme);
  cloudShade(g, gx, gy, w, h, V.t, cz);
  // mist rolling along the foot of the cliff
  const n = (N + M * 2) * HW * cz, mist = mix(haze, '#ffffff', HOL.snow ? .55 : .3);
  for (let i = 0; i < 16; i++) { const p = ((i / 16 * 2 - 1) + V.t * .004 * (i % 2 ? 1 : -1) + 5) % 2 - 1, px = x + p * n, py = y + (2 - Math.abs(p)) * n / 2 + (130 + Math.sin(V.t * .3 + i * 2) * 12) * cz, r = (190 + i % 4 * 46) * cz; if (px > -r && px < V.W + r && py - r < V.H) puff(g, px, py, r, mist, .62); }
}

// Fill a set of tiles (diamonds) with a colour. tiles: array of [i, j].
export function tileFill(tiles, col) {
  const g = V.g; g.fillStyle = col; g.beginPath();
  for (const [i, j] of tiles) {
    const [a, b] = tileScreen(i, j), [c, d] = tileScreen(i + 1, j), [e, f] = tileScreen(i + 1, j + 1), [k, l] = tileScreen(i, j + 1);
    g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.lineTo(k, l); g.closePath();
  }
  g.fill();
}
export function footprint(x, y, s, fill, stroke) {
  const g = V.g;
  const [a, b] = tileScreen(x, y), [c, d] = tileScreen(x + s, y), [e, f] = tileScreen(x + s, y + s), [k, l] = tileScreen(x, y + s);
  g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.lineTo(k, l); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
}

// ---- Buildings and units, drawn back to front. ----
// list: { t, lv, x, y, s, hp, max, dead, aim, flash, cd, up, fresh, sel, ghost, ok, def, stun, off }
// units: anything with { x, y } in tiles; drawUnit(u) draws one.
// opts.extra(b, sx, sy, z) runs after everything, for labels and bars on top.
const FLAT = new Set(['lawn', 'bush', 'stump', 'rock', 'tree']);
const SMUDGE = { rock: 1.15, tree: 1 };
const FENCE = new Uint8Array(40 * 40), POOL = [], ITEMS = [], byD = (p, q) => p.d - q.d;
export function drawScene(list, units = [], drawUnit = null, opts = {}) {
  const g = V.g, z = V.cam.z;
  // fences look at their neighbours through a tile bitmap instead of a string Set (no garbage per frame)
  const stride = Math.min(40, V.boardSize || GRID), skin = kingdomId(V.kingdom), fences = FENCE.fill(0);
  for (const b of list) if (b.t === 'fence' && !b.dead && b.x >= 0 && b.y >= 0 && b.x < stride && b.y < stride) fences[b.y * stride + b.x] = 1;
  for (const b of list) {
    const [sx, sy] = tileScreen(b.x, b.y);
    b.sx = sx; b.sy = sy;
    if (b.dead) rubble(g, b, sx, sy, z);
    else if (b.sel || b.ghost) footprint(b.x, b.y, b.s, b.ghost ? (b.ok ? 'rgba(120,255,120,.35)' : 'rgba(255,80,80,.45)') : `rgba(255,250,200,${(.28 + .14 * Math.sin(V.t * 6)).toFixed(2)})`, b.ghost ? (b.ok ? '#9aff9a' : '#ff7a6a') : '#fff6c0');
  }
  // the dark seam where walls meet the ground, then every building throws its own shape on the ground, away from the sun
  for (const b of list) if (!b.dead && !b.ghost && b.t !== 'fence' && !FLAT.has(b.t) && b.sx > -300 && b.sy > -200 && b.sx < V.W + 300 && b.sy < V.H + 100) { const c = seamOf(b.s), w = c.width * 2 * z, h = c.height * 2 * z; g.drawImage(c, b.sx - w / 2, b.sy + b.s * HH * z - h / 2, w, h); }
  g.globalAlpha = .62;
  for (const b of list) {
    if (b.dead || b.ghost || b.t === 'fence' || FLAT.has(b.t) || b.sx < -500 || b.sy < -300 || b.sx > V.W + 400 || b.sy > V.H + 260) continue;
    const sp = b.fresh ? buildingSprite('site', b.s) : buildingSprite(b.t, b.lv, skin), c = castOf(sp, b.s), q = z / c.k;
    g.drawImage(c, b.sx - c.dx * z, b.sy - c.dy * z, c.width * q, c.height * q);
  }
  g.globalAlpha = 1;
  for (const b of list) if (SMUDGE[b.t] && !b.dead && !b.ghost && b.sx > -300 && b.sy > -200 && b.sx < V.W + 300 && b.sy < V.H + 100) { const w = b.s * 64 * SMUDGE[b.t] * z; g.drawImage(smudge(), b.sx - w * .36, b.sy + b.s * HH * z - w * .2, w, w / 2); }
  // depth sort: reuse one pool of item records every frame
  let n = 0;
  const slot = () => { let it = POOL[n]; if (!it) it = POOL[n] = { d: 0, b: null, u: null }; n++; return it; };
  for (const b of list) if (!b.dead) { const it = slot(); it.d = b.x + b.y + b.s - (b.t === 'fence' ? .3 : 0); it.b = b; it.u = null; }
  for (const u of units) { const it = slot(); it.d = u.x + u.y + (u.fly ? 1.2 : .2); it.u = u; it.b = null; }
  ITEMS.length = n; for (let i = 0; i < n; i++) ITEMS[i] = POOL[i];
  ITEMS.sort(byD);
  for (const it of ITEMS) {
    if (it.u) { drawUnit(it.u); continue; }
    const b = it.b, sx = b.sx, sy = b.sy;
    if (sx < -400 || sy < -300 || sx > V.W + 400 || sy > V.H + 260) continue;
    if (b.ghost) g.globalAlpha = .8;
    if (b.t === 'fence') drawFence(g, b, fences, z, skin, stride);
    else {
      const gn = !b.fresh && V.gildLook ? V.gildLook(b.t) : 0, sp = b.fresh ? buildingSprite('site', b.s) : gn ? gildSprite(b.t, b.lv, gn, skin) : buildingSprite(b.t, b.lv, skin);
      let k = 1, bob = 0;
      if (b.flash > 0) { k = 1 + b.flash * .35; }
      if (b.pop > 0) { k *= 1 + Math.sin(b.pop * 12) * b.pop * .25; }
      if (b.sel && !b.ghost) bob = Math.sin(V.t * 5) * 1.5 * z;
      const w = sp.w * z * k, h = sp.h * z * k, x = sx - sp.ax * z * k, y = sy - sp.ay * z * k + (k - 1) * sp.ay * z * .9 + bob;
      g.drawImage(sp, x, y, w, h);
      if (b.flash > 0) { g.globalAlpha = Math.min(.6, b.flash * 6); g.globalCompositeOperation = 'lighter'; g.drawImage(sp, x, y, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = b.ghost ? .8 : 1; }
      if (!b.fresh) drawLive(g, b, sx, sy + bob, z, V.t, skin);
      if (gn) for (let i = 0; i < gn; i++) { const p = V.t * .7 + i * 1.7 + b.x * .3, a = Math.sin(p * 2.3); if (a > .2) star(g, x + w * (.2 + .6 * ((i * .37 + b.y * .11) % 1)), y + h * (.25 + .4 * ((i * .53 + b.x * .07) % 1)), (2 + 2.5 * a) * z, '#fff6c0'); }
    }
    g.globalAlpha = 1;
    if (b.up && !b.ghost && !b.fresh) scaffold(g, b, sx, sy, z, V.t);
  }
  if (opts.extra) for (const b of list) if (!b.dead) opts.extra(b, b.sx, b.sy, z);
}

// The building under a screen point. Tall sprites can be tapped anywhere on their body.
// What's under a finger. The building whose ground footprint holds the touch wins outright, so a tall
// building behind never steals a tap from the one you're on. Otherwise we take the closest building whose
// picture you touched, measured to its footprint centre. Returns every candidate, best first.
export function pickAll(list, px, py) {
  const z = V.cam.z, [wx, wy] = toWorld(px, py), tx = wx / T, ty = wy / T, out = [];
  for (const b of list) {
    if (b.dead) continue;
    const s = b.s || B[b.t].size, m = s === 1 ? .35 : .15;
    if (tx >= b.x - m && ty >= b.y - m && tx < b.x + s + m && ty < b.y + s + m) {
      const cx = b.x + s / 2, cy = b.y + s / 2; out.push([b, -10 + Math.hypot(tx - cx, ty - cy) / s]); continue;
    }
    const [sx, sy] = tileScreen(b.x, b.y);
    const ay = b.t === 'fence' ? 26 : buildingSprite(b.fresh ? 'site' : b.t, b.fresh ? s : b.lv, V.kingdom).ay;
    const half = Math.max(22, s * HW * z * .9), topY = sy - (ay - 6) * z, botY = sy + s * HH * 2 * z;
    if (Math.abs(px - sx) > half || py < topY || py > botY) continue;
    const cy = sy + s * HH * z;
    out.push([b, Math.hypot(px - sx, (py - cy) * 1.4) / (s * HW * z + 1)]);
  }
  return out.sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
export const pickAt = (list, px, py) => pickAll(list, px, py)[0] || null;

export function bar(x, y, w, h, p, c) {
  const g = V.g, r = h / 2;
  g.fillStyle = 'rgba(20,14,10,.85)'; rr(g, x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5); g.fill();
  g.fillStyle = '#3a3330'; rr(g, x, y, w, h, r); g.fill();
  if (p > 0) { g.fillStyle = c; rr(g, x, y, Math.max(h, w * Math.min(1, p)), h, r); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + r, y + 1, Math.max(0, w * Math.min(1, p) - h), h * .3); }
}
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// ---- words over the world ----
// Every word on the map, Yard and fights is drawn on its own clear layer above the lit sheet (glass.js), so the
// light, grain and relief never touch it: the same plain font and weight as the rest of the game, no shadow.
// Over busy ground it sits on a soft dark pill (o.pill) instead of an outline. Words in their own box need none.
export const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";
export function inkClear() { if (!V.ig) return; V.ig.setTransform(1, 0, 0, 1, 0, 0); V.ig.clearRect(0, 0, V.ink.width, V.ink.height); }
export function txt(text, x, y, size = 13, col = '#fff', o = {}) {
  const g = V.ig || V.g, a = V.g.globalAlpha, align = o.align || 'center'; text = String(text);
  if (g !== V.g) { g.setTransform(V.g.getTransform()); g.globalAlpha = a; }
  g.font = `700 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
  if (o.pill) {
    const w = g.measureText(text).width, h = Math.round(size * 1.5), px = Math.round(size * .5), bx = align === 'left' ? x - px : align === 'right' ? x - w - px : x - w / 2 - px;
    g.fillStyle = o.pill === true ? 'rgba(20,14,10,.78)' : o.pill; rr(g, bx, y - h / 2, w + 2 * px, h, h / 2); g.fill();
  }
  g.fillStyle = col; g.fillText(text, x, y);
  if (g !== V.g) g.globalAlpha = 1;
}
// A label over the world: plain text on a dark pill.
export function label(text, x, y, size = 13, col = '#fff', align = 'center') { txt(text, x, y, size, col, { align, pill: true }); }

export { B };

// art.js draws 'zzz' over sleepers: on the main canvas it goes on the ink sheet, elsewhere it is left out as before.
onSay((g, ...a) => { if (g === V.g) txt(...a); });
