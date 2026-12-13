// All art is drawn in code: chunky pixels, lit from the top left. Buildings are drawn once per
// (type, level) at 16 px per tile into a small canvas and scaled up with smoothing off.
import { B, HEROES, DUCKS } from './data.js';

export const P = 16;          // sprite pixels per tile
export const LIFT = 18;       // extra sprite rows above the footprint for height
const cache = new Map();

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const TRIM = ['#8a5a32', '#8f98a6', '#e3b23a'];
const TRIM_HI = ['#b07a48', '#c4ccd6', '#ffe08a'];
const tier = lv => Math.min(2, Math.floor((lv - 1) / 2));

// A block: footprint (x, y, w, d) in sprite space, raised by h. top/front colours, outline on.
function block(g, x, y, w, d, h, top, front, edge = '#1a1410') {
  R(g, edge, x - 1, y - h - 1, w + 2, d + h + 2);
  R(g, front, x, y + d - h, w, h);
  R(g, top, x, y - h, w, d);
  R(g, 'rgba(255,255,255,.18)', x, y - h, w, 1);
  R(g, 'rgba(0,0,0,.18)', x, y + d - h, w, 1);
}
function shadow(g, s) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(s * P / 2 + 2, LIFT + s * P - 3, s * P / 2, 4, 0, 0, 7); g.fill(); }

export function buildingSprite(t, lv) {
  const k = t + lv;
  if (cache.has(k)) return cache.get(k);
  const s = B[t].size, c = mk(s * P, s * P + LIFT), g = c.getContext('2d'), T = tier(lv), tr = TRIM[T], th = TRIM_HI[T];
  const W = s * P, Y = LIFT; // footprint starts at y = LIFT
  if (t !== 'fence') shadow(g, s);
  switch (t) {
    case 'hall': {
      block(g, 4, Y + 10, W - 8, W - 14, 16, '#c23a24', '#7a1e12');
      for (let i = 0; i < W - 8; i += 4) R(g, '#9a2a18', 4 + i, Y - 6 + 10, 2, W - 14);
      block(g, 10, Y + 4, W - 20, 10, 26, '#e84a30', '#a02818');
      R(g, tr, 4, Y + 10 + W - 14 - 16, W - 8, 2); R(g, th, 4, Y + 10 + W - 14 - 16, W - 8, 1);
      R(g, '#3a1a10', W / 2 - 4, Y + W - 14, 8, 10); R(g, tr, W / 2 - 5, Y + W - 15, 10, 1);
      // flame emblem
      R(g, '#ffd04a', W / 2 - 3, Y - 18, 6, 6); R(g, '#ff7a1a', W / 2 - 2, Y - 21, 4, 4); R(g, '#fff4b0', W / 2 - 1, Y - 16, 2, 3);
      for (let i = 0; i < lv; i++) R(g, th, 8 + i * 5, Y + W - 12, 3, 3);
      if (lv >= 3) { block(g, 2, Y + 2, 8, 8, 24, tr, '#5a3a20'); block(g, W - 10, Y + 2, 8, 8, 24, tr, '#5a3a20'); }
      if (lv >= 5) { R(g, '#ffe08a', 4, Y - 26, 4, 3); R(g, '#ffe08a', W - 8, Y - 26, 4, 3); }
      break;
    }
    case 'lumber': {
      block(g, 3, Y + 4, W - 6, W - 10, 6, '#7a5a3a', '#4a3420');
      for (let i = 0; i < 3; i++) { R(g, '#a0683a', 6, Y + 6 + i * 5, W - 12, 4); R(g, '#d2914e', 6, Y + 6 + i * 5, 3, 4); R(g, '#e8b070', 7, Y + 7 + i * 5, 1, 2); }
      R(g, tr, W - 9, Y - 2, 3, 14); R(g, '#c8d0d8', W - 12, Y - 4, 9, 3);
      break;
    }
    case 'scrap': {
      block(g, 3, Y + 6, W - 6, W - 10, 12, '#6a7480', '#3a424c');
      R(g, '#2a3038', W / 2 - 4, Y + W - 12, 8, 8);
      g.fillStyle = '#c4ccd6'; g.beginPath(); g.arc(W / 2, Y - 2, 5, 0, 7); g.fill(); R(g, '#3a424c', W / 2 - 1, Y - 3, 2, 2);
      R(g, tr, 3, Y + W - 16, W - 6, 2);
      break;
    }
    case 'bbq': {
      block(g, 5, Y + 6, W - 10, W - 14, 8, '#2a2a2a', '#141414');
      for (let i = 0; i < 4; i++) R(g, '#6a6a6a', 7 + i * 5, Y - 1, 3, W - 16);
      R(g, '#ff7a1a', 8, Y + 2, 4, 2); R(g, '#ffd04a', 16, Y + 1, 4, 2);
      R(g, '#8a5a3a', 8, Y, 6, 3); R(g, '#a06a42', 18, Y + 3, 6, 3);
      R(g, 'rgba(220,220,220,.5)', 12, Y - 12, 3, 4); R(g, 'rgba(220,220,220,.35)', 15, Y - 18, 3, 4);
      R(g, tr, 5, Y + W - 12, W - 10, 1);
      break;
    }
    case 'shed': {
      block(g, 3, Y + 6, W - 6, W - 10, 12, '#a0582a', '#6a3418');
      for (let i = 0; i < W - 6; i += 3) R(g, '#8a4a22', 3 + i, Y - 6, 1, W - 10);
      R(g, '#f0e0c0', W / 2 - 5, Y + W - 14, 10, 8); R(g, '#a0582a', W / 2 - 4, Y + W - 13, 8, 6);
      R(g, '#f0e0c0', W / 2 - 4, Y + W - 13, 8, 1); R(g, tr, 3, Y + W - 17, W - 6, 2);
      break;
    }
    case 'lawn': {
      R(g, '#1a1410', 1, Y + 1, W - 2, W - 2); R(g, '#5aa83a', 2, Y + 2, W - 4, W - 4);
      for (let i = 0; i < W - 4; i += 6) R(g, '#4a9430', 2 + i, Y + 2, 3, W - 4);
      R(g, '#f2efe6', 4, Y + W / 2, W - 8, 1);
      // hoop
      R(g, tr, W - 9, Y - 6, 2, 16); R(g, '#f2efe6', W - 14, Y - 10, 10, 7); R(g, '#e8402a', W - 12, Y - 4, 6, 1);
      // dummy
      R(g, '#c8874a', 8, Y + 6, 4, 12); R(g, '#e3c08a', 7, Y + 2, 6, 5); R(g, '#c8874a', 5, Y + 9, 10, 2);
      break;
    }
    case 'bunk': {
      block(g, 3, Y + 6, W - 6, W - 10, 14, '#3a6ab0', '#22427a');
      for (let i = 0; i < W - 6; i += 4) R(g, '#2e5a9a', 3 + i, Y - 8, 2, W - 10);
      for (let i = 0; i < 3; i++) R(g, '#ffe08a', 8 + i * 12, Y + W - 14, 5, 4);
      R(g, '#3a1a10', W / 2 - 3, Y + W - 12, 6, 8); R(g, tr, 3, Y + W - 18, W - 6, 2);
      break;
    }
    case 'maptable': {
      block(g, 4, Y + 8, W - 8, W - 14, 8, '#8a5a32', '#5a3a20');
      R(g, '#e8d8a8', 6, Y - 1, W - 12, W - 17); R(g, '#5aa06a', 9, Y + 1, 6, 4); R(g, '#4a8ac8', 16, Y + 3, 6, 3); R(g, '#e8402a', 12, Y + 2, 2, 2);
      R(g, tr, 4, Y + W - 14, W - 8, 1);
      break;
    }
    case 'gerald': case 'clap': case 'laser': case 'paint': {
      const col = { gerald: ['#c23a24', '#7a1e12'], clap: ['#3a6ae0', '#1e3a8a'], laser: ['#2a9a3a', '#145a20'], paint: ['#ff8a1a', '#a04a0a'] }[t];
      block(g, 4, Y + 8, W - 8, W - 14, 8, '#6a6a72', '#3a3a42');
      R(g, tr, 4, Y + W - 14, W - 8, 2); R(g, th, 4, Y + W - 14, W - 8, 1);
      g.fillStyle = '#1a1410'; g.beginPath(); g.arc(W / 2, Y + 4, 9, 0, 7); g.fill();
      g.fillStyle = col[1]; g.beginPath(); g.arc(W / 2, Y + 4, 8, 0, 7); g.fill();
      g.fillStyle = col[0]; g.beginPath(); g.arc(W / 2 - 1, Y + 3, 6, 0, 7); g.fill();
      if (t === 'laser') { R(g, '#1a1410', W / 2 - 3, Y - 14, 6, 14); R(g, '#7aff8a', W / 2 - 2, Y - 13, 4, 8); R(g, '#d0ffd8', W / 2 - 1, Y - 12, 1, 4); }
      for (let i = 0; i < lv; i++) R(g, th, 6 + i * 4, Y + W - 11, 2, 2);
      break;
    }
    case 'fence': {
      const wood = ['#a06a3a', '#8f98a6', '#e3b23a'][T], dark = ['#6a4422', '#5a626e', '#a07a1a'][T];
      R(g, '#1a1410', 3, Y - 7, 10, 20); R(g, wood, 4, Y - 6, 8, 18); R(g, dark, 4, Y + 6, 8, 6);
      R(g, 'rgba(255,255,255,.25)', 4, Y - 6, 8, 1);
      break;
    }
    case 'throne': {
      block(g, 4, Y + 10, W - 8, W - 14, 10, '#6a3a8a', '#3a1a5a');
      block(g, 12, Y + 2, W - 24, 12, 30, '#e3b23a', '#a07a1a');
      R(g, '#ffe08a', 14, Y - 26, W - 28, 2);
      // the duck
      g.fillStyle = '#1a1410'; g.beginPath(); g.ellipse(W / 2, Y + 8, 11, 8, 0, 0, 7); g.fill();
      g.fillStyle = '#f4d35e'; g.beginPath(); g.ellipse(W / 2, Y + 8, 10, 7, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(W / 2 + 6, Y - 2, 6, 0, 7); g.fill();
      R(g, '#ff8a1a', W / 2 + 10, Y - 2, 6, 3); R(g, '#1a1410', W / 2 + 7, Y - 4, 2, 2);
      R(g, '#e3b23a', W / 2 + 2, Y - 10, 8, 3); R(g, '#e3b23a', W / 2 + 2, Y - 13, 2, 3); R(g, '#e3b23a', W / 2 + 5, Y - 13, 2, 3); R(g, '#e3b23a', W / 2 + 8, Y - 13, 2, 3);
      break;
    }
  }
  cache.set(k, c);
  return c;
}

// Turret tops, drawn live so they can aim. (cx, cy) in screen px, k = screen px per sprite px.
export function turretTop(g, t, cx, cy, ang, k, flash) {
  g.save(); g.translate(cx, cy); g.rotate(ang ?? -Math.PI / 4);
  const L = { gerald: 11, clap: 7, laser: 0, paint: 9 }[t];
  if (t === 'gerald') { g.fillStyle = '#1a1410'; g.fillRect(0, -3 * k, L * k, 6 * k); g.fillStyle = '#c4ccd6'; g.fillRect(0, -2 * k, L * k, 1.5 * k); g.fillRect(0, .5 * k, L * k, 1.5 * k); }
  if (t === 'clap') { g.fillStyle = '#1a1410'; g.fillRect(2 * k, -5 * k, 6 * k, 10 * k); g.fillStyle = '#ffd0a0'; g.fillRect(3 * k, -4 * k, 4 * k, 3.5 * k); g.fillRect(3 * k, .5 * k, 4 * k, 3.5 * k); }
  if (t === 'paint') { g.fillStyle = '#1a1410'; g.fillRect(0, -2 * k, L * k, 4 * k); g.fillStyle = '#e8e8ee'; g.fillRect(0, -1 * k, L * k, 2 * k); g.fillStyle = '#e86aa8'; g.fillRect((L - 2) * k, -1 * k, 2 * k, 2 * k); }
  if (flash > 0 && L) { g.fillStyle = '#fff3a0'; g.fillRect(L * k, -2 * k, 3 * k, 4 * k); }
  g.restore();
}

// Units, drawn straight to the screen. s = screen px per tile.
export function drawUnit(g, u, x, y, s, heroId, t) {
  const k = s / 16, bob = Math.sin(u.walk || 0) * k * .8, f = u.face || 1;
  if (u.dead) { g.globalAlpha = Math.max(0, u.hit / .4); }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y, 5 * k, 2 * k, 0, 0, 7); g.fill();
  const lift = u.fly ? 10 * k + Math.sin(t * 6 + u.ox * 9) * 2 * k : 0;
  y -= lift + bob;
  const flashOn = u.hit > 0 && !u.dead;
  if (u.side === 'duck') duck(g, u, x, y, k, f, flashOn);
  else if (u.hero) hero(g, HEROES[heroId], x, y, k * 1.25, f, flashOn);
  else crew(g, u, x, y, k, f, flashOn, t);
  if (u.shield > 0) { g.strokeStyle = 'rgba(255,200,90,.8)'; g.lineWidth = k; g.beginPath(); g.arc(x, y - 6 * k, 8 * k, 0, 7); g.stroke(); }
  if (u.stun > 0) { g.fillStyle = '#ffe08a'; g.fillRect(x - 4 * k + Math.sin(t * 9) * 3 * k, y - 16 * k, 2 * k, 2 * k); }
  if (!u.dead && u.hp < u.max) {
    const w = 12 * k; g.fillStyle = '#1a1410'; g.fillRect(x - w / 2 - k, y - 18 * k, w + 2 * k, 3 * k);
    g.fillStyle = u.side === 'duck' ? '#ff6a4a' : '#6aff7a'; g.fillRect(x - w / 2, y - 17.5 * k, w * Math.max(0, u.hp / u.max), 2 * k);
  }
  g.globalAlpha = 1;
}
function px(g, c, x, y, w, h, k) { g.fillStyle = c; g.fillRect(x, y, w * k, h * k); }
function crew(g, u, x, y, k, f, fl, t) {
  const ty = u.type, col = { hooper: '#ff8a1a', sniper: '#2a2a30', bruiser: '#8a5a32', monarch: '#3a6ab0', gearbot: '#8f98a6' }[ty] || '#ff8a1a';
  const big = ty === 'bruiser' || ty === 'gearbot' ? 1.3 : 1, K = k * big;
  if (ty === 'monarch') { const w = Math.abs(Math.sin(t * 14 + u.ox * 7)) * 6 * k + 2 * k; px(g, '#1a1410', x - w - k, y - 10 * k, w + k, 8, k); px(g, '#ff8a1a', x - w, y - 9 * k, w, 6, k); px(g, '#1a1410', x, y - 10 * k, w + k, 8, k); px(g, '#ff8a1a', x + k, y - 9 * k, w - k, 6, k); }
  if (ty === 'gearbot') { px(g, '#1a1410', x - 6 * K, y - 12 * K, 12, 12, K); px(g, fl ? '#fff' : col, x - 5 * K, y - 11 * K, 10, 10, K); px(g, '#e8402a', x + (f > 0 ? 1 : -4) * K, y - 9 * K, 3, 2, K); px(g, '#5a626e', x - 5 * K, y - 3 * K, 10, 2, K); return; }
  px(g, '#1a1410', x - 5 * K, y - 9 * K, 10, 9, K); px(g, fl ? '#fff' : col, x - 4 * K, y - 8 * K, 8, 7, K);
  px(g, '#1a1410', x - 4 * K, y - 15 * K, 8, 7, K); px(g, fl ? '#fff' : '#eba57c', x - 3 * K, y - 14 * K, 6, 5, K);
  px(g, '#1a1410', x + (f > 0 ? 1 : -2) * K, y - 13 * K, 1, 1, K);
  if (ty === 'sniper') { px(g, '#2a2a30', x - 4 * K, y - 17 * K, 2, 2, K); px(g, '#2a2a30', x + 2 * K, y - 17 * K, 2, 2, K); px(g, '#c4ccd6', x + (f > 0 ? 3 : -9) * K, y - 7 * K, 6, 1, K); }
  if (ty === 'hooper') { px(g, '#f2efe6', x - 4 * K, y - 6 * K, 8, 1, K); px(g, '#d8303a', x - 4 * K, y - 1 * K, 3, 1, K); px(g, '#d8303a', x + 1 * K, y - 1 * K, 3, 1, K); }
  if (ty === 'bruiser') { px(g, '#5a3a20', x - 3 * K, y - 15 * K, 6, 2, K); px(g, '#eba57c', x + (f > 0 ? 4 : -7) * K, y - 7 * K, 3, 3, K); }
  if (u.pal) { px(g, '#3ae07a', x - 3 * K, y - 16 * K, 6, 1, K); }
}
function hero(g, h, x, y, k, f, fl) {
  if (h.wings) { px(g, '#1a1410', x - 10 * k, y - 13 * k, 20, 9, k); px(g, '#ff8a1a', x - 9 * k, y - 12 * k, 7, 7, k); px(g, '#ff8a1a', x + 2 * k, y - 12 * k, 7, 7, k); }
  px(g, '#1a1410', x - 6 * k, y - 10 * k, 12, 10, k); px(g, fl ? '#fff' : h.color, x - 5 * k, y - 9 * k, 10, 8, k);
  px(g, h.trim, x - 5 * k, y - 9 * k, 10, 1, k); px(g, h.trim, x - 1 * k, y - 7 * k, 2, 2, k);
  px(g, '#1a1410', x - 5 * k, y - 17 * k, 10, 8, k); px(g, fl ? '#fff' : '#eba57c', x - 4 * k, y - 16 * k, 8, 6, k);
  px(g, h.hair, x - 4 * k, y - 17 * k, 8, 2, k);
  if (h.beard) { px(g, h.hair, x - 4 * k, y - 11 * k, 3, 2, k); px(g, h.hair, x + 1 * k, y - 11 * k, 3, 2, k); }
  px(g, '#1a1410', x + (f > 0 ? 1 : -3) * k, y - 14 * k, 2, 1, k);
  px(g, '#ffe08a', x - 2 * k, y - 21 * k, 4, 2, k);
}
function duck(g, u, x, y, k, f, fl) {
  const d = DUCKS[u.type], K = k * (d.big ? 1.35 : 1), c = fl ? '#fff' : d.color;
  if (u.fly) { px(g, '#1a1410', x - 9 * K, y - 10 * K, 18, 4, K); px(g, c, x - 8 * K, y - 9 * K, 16, 2, K); }
  px(g, '#1a1410', x - 6 * K, y - 8 * K, 12, 8, K); px(g, c, x - 5 * K, y - 7 * K, 10, 6, K);
  px(g, '#1a1410', x + (f > 0 ? 0 : -6) * K, y - 14 * K, 6, 7, K); px(g, c, x + (f > 0 ? 1 : -5) * K, y - 13 * K, 4, 5, K);
  px(g, '#ff8a1a', x + (f > 0 ? 5 : -8) * K, y - 11 * K, 3, 2, K); px(g, '#1a1410', x + (f > 0 ? 2 : -3) * K, y - 12 * K, 1, 1, K);
  if (u.type === 'gunner') px(g, '#5a626e', x + (f > 0 ? 2 : -8) * K, y - 5 * K, 6, 2, K);
}

// Hero portrait for menus.
export function heroCard(id, size = 48) {
  const k2 = 'hero:' + id + size;
  if (cache.has(k2)) return cache.get(k2);
  const c = mk(size, size), g = c.getContext('2d');
  hero(g, HEROES[id], size / 2, size - 4, size / 24, 1, false);
  const url = c.toDataURL(); cache.set(k2, url); return url;
}
export function unitCard(type, size = 40) {
  const k2 = 'unit:' + type + size;
  if (cache.has(k2)) return cache.get(k2);
  const c = mk(size, size), g = c.getContext('2d');
  const u = { type, side: 'crew', face: 1, walk: 0, ox: 0, hp: 1, max: 1, fly: 0 };
  crew(g, u, size / 2, size - 6, size / 22, 1, false, .3);
  const url = c.toDataURL(); cache.set(k2, url); return url;
}
export function buildingCard(t, lv = 1) {
  const k2 = 'bcard:' + t + lv;
  if (cache.has(k2)) return cache.get(k2);
  const sp = buildingSprite(t, lv), c = mk(48, 48), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const sc = Math.min(44 / sp.width, 44 / sp.height);
  g.drawImage(sp, (48 - sp.width * sc) / 2, (48 - sp.height * sc) / 2, sp.width * sc, sp.height * sc);
  const url = c.toDataURL(); cache.set(k2, url); return url;
}

// Small UI icons (16x16), as data URLs for <img>.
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
};
export function icon(name, size = 16) {
  const k2 = 'icon:' + name;
  if (!cache.has(k2)) { const c = mk(16, 16); ICON_DRAW[name](c.getContext('2d')); cache.set(k2, c.toDataURL()); }
  return `<img class="ic" src="${cache.get(k2)}" width="${size}" height="${size}" alt="">`;
}
