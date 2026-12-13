// Canvas, camera and touch/mouse input. Scenes get tap(wx, wy), down/move/up for drags they claim,
// and the camera pans and pinch-zooms by itself.
import { GRID } from './data.js';
import { buildingSprite, turretTop, P, LIFT } from './art.js';

export const T = 32; // world px per tile
export const V = { cv: null, g: null, W: 0, H: 0, dpr: 1, cam: { x: 0, y: 0, z: 1 }, bounds: null, scene: null, t: 0, zmin: .5, zmax: 2.5 };

export function initView(cv) {
  V.cv = cv; V.g = cv.getContext('2d');
  const resize = () => {
    V.dpr = Math.min(2, window.devicePixelRatio || 1);
    V.W = innerWidth; V.H = innerHeight;
    cv.width = V.W * V.dpr; cv.height = V.H * V.dpr;
    cv.style.width = V.W + 'px'; cv.style.height = V.H + 'px';
    clampCam();
  };
  addEventListener('resize', resize); resize();
  const pts = new Map();
  let drag = null, pinch = null, claimed = false;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: V.cam.z }; drag = null;
      if (claimed && V.scene && V.scene.up) V.scene.up(); claimed = false;
      return;
    }
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    claimed = !!(V.scene && V.scene.down && V.scene.down(wx, wy));
    drag = { x: e.clientX, y: e.clientY, cx: V.cam.x, cy: V.cam.y, moved: 0, t: performance.now() };
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { if (V.scene && V.scene.hover) V.scene.hover(...toWorld(e.clientX, e.clientY)); return; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z * d / pinch.d);
      return;
    }
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    if (claimed) { V.scene.move(...toWorld(e.clientX, e.clientY)); return; }
    V.cam.x = drag.cx - (e.clientX - drag.x) / V.cam.z;
    V.cam.y = drag.cy - (e.clientY - drag.y) / V.cam.z;
    clampCam();
  });
  const up = e => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!drag) return;
    const tap = drag.moved < 10 && performance.now() - drag.t < 500;
    if (claimed) { V.scene.up(tap); claimed = false; }
    else if (tap && V.scene && V.scene.tap) V.scene.tap(...toWorld(e.clientX, e.clientY));
    drag = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, V.cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
}

export function zoomAt(sx, sy, z) {
  z = Math.max(V.zmin, Math.min(V.zmax, z));
  const [wx, wy] = toWorld(sx, sy);
  V.cam.z = z;
  V.cam.x = wx - (sx - V.W / 2) / z; V.cam.y = wy - (sy - V.H / 2) / z;
  clampCam();
}
export function clampCam() {
  const b = V.bounds; if (!b) return;
  V.cam.x = Math.max(b.x0, Math.min(b.x1, V.cam.x)); V.cam.y = Math.max(b.y0, Math.min(b.y1, V.cam.y));
}
export const toWorld = (sx, sy) => [(sx - V.W / 2) / V.cam.z + V.cam.x, (sy - V.H / 2) / V.cam.z + V.cam.y];
export const toScreen = (wx, wy) => [(wx - V.cam.x) * V.cam.z + V.W / 2, (wy - V.cam.y) * V.cam.z + V.H / 2];

export function fitYard() {
  const size = GRID * T;
  V.zmin = Math.min(.6, Math.min(V.W, V.H) / (size + 200));
  V.zmax = 2.6;
  V.cam.z = Math.max(V.zmin, Math.min(1.4, Math.min(V.W / (size + 40), (V.H - 150) / (size + 40))));
  V.cam.x = size / 2; V.cam.y = size / 2 + 20 / V.cam.z;
  V.bounds = { x0: -40, y0: -40, x1: size + 40, y1: size + 40 };
}

// The lawn: a big grass field with the Yard in the middle.
let ground = null;
const M = 8;
function makeGround() {
  const n = GRID + M * 2, c = document.createElement('canvas'); c.width = n * P; c.height = n * P;
  const g = c.getContext('2d');
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const inside = i >= M && j >= M && i < M + GRID && j < M + GRID;
    const h = ((i * 73856093) ^ (j * 19349663)) >>> 0;
    g.fillStyle = inside ? ((i + j) & 1 ? '#5f9e3c' : '#64a540') : ((i + j) & 1 ? '#3f6e2a' : '#436f2c');
    g.fillRect(i * P, j * P, P, P);
    if (h % 7 === 0) { g.fillStyle = inside ? '#76b84e' : '#4f8034'; g.fillRect(i * P + (h % 11), j * P + (h % 13), 2, 3); }
    if (h % 23 === 0 && !inside) { g.fillStyle = '#e8e070'; g.fillRect(i * P + 6, j * P + 7, 2, 2); }
  }
  g.strokeStyle = 'rgba(30,50,20,.6)'; g.lineWidth = 2; g.strokeRect(M * P, M * P, GRID * P, GRID * P);
  return c;
}
export function drawGround() {
  const g = V.g;
  if (!ground) ground = makeGround();
  const [x, y] = toScreen(-M * T, -M * T), s = (GRID + M * 2) * T * V.cam.z;
  g.fillStyle = '#2f5420'; g.fillRect(0, 0, V.W, V.H);
  g.imageSmoothingEnabled = false;
  g.drawImage(ground, x, y, s, s);
}

// Buildings: list of { t, lv, x, y, s, hp, max, dead, aim, flash, cd, up, glow }. Sorted by depth.
export function drawBuildings(list, opts = {}) {
  const g = V.g, z = V.cam.z, k = 2 * z;
  g.imageSmoothingEnabled = false;
  const sorted = list.slice().sort((a, b) => (a.y + a.s) - (b.y + b.s));
  for (const b of sorted) {
    const [sx, sy] = toScreen(b.x * T, b.y * T);
    const w = b.s * T * z;
    if (sx > V.W + 50 || sy > V.H + 80 || sx + w < -50 || sy + w < -80) continue;
    if (b.dead) {
      g.fillStyle = 'rgba(40,30,20,.55)'; g.fillRect(sx + 2 * z, sy + 2 * z, w - 4 * z, w - 4 * z);
      g.fillStyle = '#5a4a3a'; for (let i = 0; i < b.s * 2; i++) g.fillRect(sx + ((i * 37) % (w - 6 * z)) + 3 * z, sy + ((i * 53) % (w - 6 * z)) + 3 * z, 4 * z, 3 * z);
      continue;
    }
    const sp = buildingSprite(b.t, b.lv);
    if (b.glow) { g.fillStyle = b.glow; g.fillRect(sx, sy, w, w); }
    g.drawImage(sp, sx, sy - LIFT * k, sp.width * k, sp.height * k);
    if (b.flash > 0) { g.globalAlpha = .5; g.fillStyle = '#fff'; g.fillRect(sx + 4 * z, sy - 10 * z, w - 8 * z, w); g.globalAlpha = 1; }
    if (['gerald', 'clap', 'paint'].includes(b.t)) turretTop(g, b.t, sx + w / 2, sy + 8 * z, b.aim, k, b.def && b.cd > b.def.rate - .05 ? 1 : 0);
    if (b.off > 0 || b.stun > 0) { g.fillStyle = b.off > 0 ? '#7aff8a' : '#ffe08a'; for (let i = 0; i < 3; i++) g.fillRect(sx + w / 2 + Math.cos(V.t * 6 + i * 2) * 10 * z, sy - 14 * z + Math.sin(V.t * 6 + i * 2) * 4 * z, 3 * z, 3 * z); }
    if (opts.bars && b.hp < b.max) bar(sx + w * .15, sy - 20 * z, w * .7, 5 * z, b.hp / b.max, '#6aff7a');
    if (b.up) {
      const p = 1 - (b.up.end - Date.now()) / (b.up.total * 1000);
      bar(sx + w * .15, sy - 20 * z, w * .7, 5 * z, Math.max(0, Math.min(1, p)), '#ffd04a');
    }
    if (opts.extra) opts.extra(b, sx, sy, w);
  }
}
export function bar(x, y, w, h, p, c) {
  const g = V.g; g.fillStyle = '#1a1410'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = '#3a3a3a'; g.fillRect(x, y, w, h); g.fillStyle = c; g.fillRect(x, y, w * p, h);
}
