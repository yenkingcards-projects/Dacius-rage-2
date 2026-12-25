// Canvas, camera and touch/mouse input.
// The Yard and battles use an angled (isometric) view: tile (x, y) maps to a diamond on screen.
// Game code keeps working in "world px" (tile * T); toScreen/toWorld do the projection.
// The Sprawl map uses the same camera but flat (V.iso = false).
import { GRID, B } from './data.js';
import { buildingSprite, drawLive, drawFence, rubble, scaffold, HWI, HHI, HOL } from './art.js';
import { once, rgb, mix, rgba, rnd, grain, treePic, farLand, castOf, puff, cloudShade } from './light.js';

export const T = 32;               // world px per tile (game logic units)
export const HW = HWI, HH = HHI;   // half tile width / height on screen at zoom 1
export const V = { cv: null, g: null, W: 0, H: 0, dpr: 1, cam: { x: 0, y: 0, z: 1 }, bounds: null, scene: null, t: 0, zmin: .3, zmax: 2, iso: true, boardSize: GRID, shake: 0, sx: 0, sy: 0 };

export function initView(cv) {
  V.cv = cv; V.g = cv.getContext('2d');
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

// Shake the camera (decays in the main loop).
export function shake(n) { V.shake = Math.min(14, Math.max(V.shake, n)); }
export function stepShake(dt) {
  if (V.shake > .1) { V.sx = (Math.random() - .5) * V.shake * 2; V.sy = (Math.random() - .5) * V.shake * 2; V.shake *= Math.pow(.02, dt); }
  else { V.shake = 0; V.sx = V.sy = 0; }
}

// ---- Ground: a lawn on a hilltop, in a ring of forest, with a rocky drop at the front. Drawn once into a canvas. ----
const M = 9, GS = .75, DROP = 150; // margin tiles, ground canvas scale, height of the cliff
let ground = null, groundKey = ''; const grounds = new Map(); // the last few, so going back and forth is instant
function hsh(i, j) { let h = (i * 374761393 + j * 668265263) >>> 0; h = (h ^ (h >>> 13)) * 1274126177 >>> 0; return (h ^ (h >>> 16)) >>> 0; }
function makeGround(theme, haze, N) {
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
  const out = evg ? evg[0] : lair ? ['#4a6488', '#465f82'] : snow ? ['#bccfe4', '#b7cbe1'] : theme === 'duck' ? ['#4f7a35', '#527e37'] : ['#477a32', '#4a7e34'];
  const inn = evg ? evg[1] : lair ? ['#8fb0d0', '#86a7c9'] : snow ? ['#e6eef8', '#dde8f4'] : theme === 'duck' ? ['#8fb85a', '#88b255'] : ['#7cbd4f', '#76b74b'];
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
    if (h % 100 < 40 + dOut * 7) trees.push([i + .5 + ((h >> 8) % 10 - 5) / 20, j + .5 + ((h >> 12) % 10 - 5) / 20, h]);
  }
  trees.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
  const sh = once('treeshade', 64, 32, q => { const f = q.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(8,16,50,.55)'); f.addColorStop(.6, 'rgba(8,16,50,.3)'); f.addColorStop(1, 'rgba(8,16,50,0)'); q.scale(1, .5); q.fillStyle = f; q.fillRect(0, 0, 64, 64); });
  for (const [i, j, h] of trees) { const [x, y] = P(i, j), s = .8 + (h % 7) / 14; g.save(); g.translate(x, y); g.transform(1, .16, 0, 1, 0, 0); g.drawImage(sh, -22 * s, -13 * s, 92 * s, 28 * s); g.restore(); }
  g.restore();
  for (const [i, j, h] of trees) {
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
  const bg = evg ? evg[2] : theme === 'lair' ? '#34496a' : HOL.snow ? '#9db2c6' : '#2c5020', haze = evg ? bg : theme === 'lair' ? '#3d5a88' : HOL.snow ? '#8fb2dc' : '#7fae9a';
  const N = V.boardSize || GRID, key = theme + ':' + N + (HOL.on ? '*' + HOL.ev : ''); if (!ground || groundKey !== key) { ground = grounds.get(key); if (!ground) { ground = makeGround(theme, haze, N); if (grounds.size > 2) grounds.clear(); grounds.set(key, ground); } groundKey = key; }
  g.fillStyle = haze; g.fillRect(0, 0, V.W, V.H); edgeTint(haze);
  const cz = V.cam.z, [x, y] = tileScreen(-M, -M), z = cz / GS;
  g.imageSmoothingEnabled = true;
  // the far woods drift a little slower than the hill when you drag, so the drop looks deep
  const far = farLand(haze, HOL.snow, key), fw = 4300 * cz, fh = 3300 * cz, fx = V.W / 2 - V.cam.x * cz * .82 + V.sx - fw / 2, fy = V.H / 2 - (V.cam.y - N * HH) * cz * .82 + V.sy - fh * .47;
  g.drawImage(far, fx, fy, fw, fh);
  const w = ground.width * z, h = ground.height * z, gx = x - ground.ox * z, gy = y - ground.oy * z;
  g.drawImage(ground, gx, gy, w, h);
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
const FLAT = new Set(['lawn', 'bush', 'stump']);
const FENCE = new Uint8Array(32 * 32), POOL = [], ITEMS = [], byD = (p, q) => p.d - q.d;
export function drawScene(list, units = [], drawUnit = null, opts = {}) {
  const g = V.g, z = V.cam.z;
  // fences look at their neighbours through a tile bitmap instead of a string Set (no garbage per frame)
  const fences = FENCE.fill(0);
  for (const b of list) if (b.t === 'fence' && !b.dead && b.x >= 0 && b.y >= 0 && b.x < 32 && b.y < 32) fences[b.y * 32 + b.x] = 1;
  for (const b of list) {
    const [sx, sy] = tileScreen(b.x, b.y);
    b.sx = sx; b.sy = sy;
    if (b.dead) rubble(g, b, sx, sy, z);
    else if (b.sel || b.ghost) footprint(b.x, b.y, b.s, b.ghost ? (b.ok ? 'rgba(120,255,120,.35)' : 'rgba(255,80,80,.45)') : `rgba(255,250,200,${(.28 + .14 * Math.sin(V.t * 6)).toFixed(2)})`, b.ghost ? (b.ok ? '#9aff9a' : '#ff7a6a') : '#fff6c0');
  }
  // every building throws its own shape on the ground, away from the sun
  g.globalAlpha = .62;
  for (const b of list) {
    if (b.dead || b.ghost || b.t === 'fence' || FLAT.has(b.t) || b.sx < -500 || b.sy < -300 || b.sx > V.W + 400 || b.sy > V.H + 260) continue;
    const sp = b.fresh ? buildingSprite('site', b.s) : buildingSprite(b.t, b.lv), c = castOf(sp, b.s), q = z / c.k;
    g.drawImage(c, b.sx - c.dx * z, b.sy - c.dy * z, c.width * q, c.height * q);
  }
  g.globalAlpha = 1;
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
    if (b.t === 'fence') drawFence(g, b, fences, z);
    else {
      const sp = b.fresh ? buildingSprite('site', b.s) : buildingSprite(b.t, b.lv);
      let k = 1, bob = 0;
      if (b.flash > 0) { k = 1 + b.flash * .35; }
      if (b.pop > 0) { k *= 1 + Math.sin(b.pop * 12) * b.pop * .25; }
      if (b.sel && !b.ghost) bob = Math.sin(V.t * 5) * 1.5 * z;
      const w = sp.w * z * k, h = sp.h * z * k, x = sx - sp.ax * z * k, y = sy - sp.ay * z * k + (k - 1) * sp.ay * z * .9 + bob;
      g.drawImage(sp, x, y, w, h);
      if (b.flash > 0) { g.globalAlpha = Math.min(.6, b.flash * 6); g.globalCompositeOperation = 'lighter'; g.drawImage(sp, x, y, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = b.ghost ? .8 : 1; }
      if (!b.fresh) drawLive(g, b, sx, sy + bob, z, V.t);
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
    const ay = b.t === 'fence' ? 26 : buildingSprite(b.fresh ? 'site' : b.t, b.fresh ? s : b.lv).ay;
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

// Text with a dark outline, for labels over the world.
export function label(text, x, y, size = 13, col = '#fff', align = 'center') {
  const g = V.g;
  g.font = `800 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`; g.textAlign = align; g.textBaseline = 'middle';
  g.lineWidth = Math.max(2, size / 4); g.strokeStyle = 'rgba(20,12,6,.9)'; g.lineJoin = 'round'; g.strokeText(text, x, y);
  g.fillStyle = col; g.fillText(text, x, y);
}

export { B };
