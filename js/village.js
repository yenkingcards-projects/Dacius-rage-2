// Village life: the people of your Yard get on with their day. They work at your buildings, carry what they
// make to the Hall or a shed, hammer on building sites, eat at the BBQ, chat, and go to bed when it gets dark.
// They only bring in pocket change (a few resources a trip), and you can tap one to hear what's on their mind.
import { FOLK } from './lore.js';
import { GRID, B, U, UNIT_ORDER } from './data.js';
import { S, gain, hallLv } from './save.js';
import { V, tileScreen, label } from './view.js';
import { floatText } from './ui.js';
import { icon, iconCanvas } from './art.js';
import { sfx } from './audio.js';

const DAY = 240; // seconds in a full day
const NAMES = ['Pip', 'Marigold', 'Otto', 'Juniper', 'Biscuit', 'Wren', 'Tuck', 'Olive', 'Moss', 'Clover', 'Gus', 'Poppy', 'Reed', 'Hazel', 'Bram', 'Fern'];
const SHIRT = ['#e86aa8', '#3a8ae0', '#f2b23a', '#8a5ab8', '#4cc040', '#e8402a', '#2ab0a0', '#f2efe6'], HAIR = ['#5a3418', '#2a1610', '#e0a040', '#b8b0a8', '#c8502a'], SKIN = ['#eba57c', '#c88256', '#f4c8a0', '#8a5a3a'];
let folk = [], occ = null;
export const villagers = () => folk;
// 0 = daylight, 1 = deepest night. About a third of each day is dark.
export const night = () => Math.max(0, Math.min(1, (Math.cos(Date.now() / 1000 % DAY / DAY * Math.PI * 2) - .45) * 2.4));
const homes = () => S.yard.filter(e => e.t === 'bunk' && !e.fresh), of = k => S.yard.filter(e => !e.fresh && k(B[e.t], e));
const any = a => a[Math.floor(Math.random() * a.length)];

export function makeVillage() {
  occ = new Uint8Array(GRID * GRID); for (const e of S.yard) { const s = B[e.t].size; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) occ[(e.y + j) * GRID + e.x + i] = 1; }
  const want = Math.min(NAMES.length, 4 + hallLv() * 2), old = new Map(folk.map(f => [f.n, f])), start = any(of((d, e) => e.t === 'hall')) || S.yard[0]; folk = [];
  for (let n = 0; n < want; n++) { const f = old.get('v' + n); if (f && free(f.x, f.y)) { f.path = []; f.plan = null; f.wait = Math.random(); folk.push(f); continue; } const [x, y] = beside(start); folk.push({ n: 'v' + n, name: NAMES[n], job: 1, x, y, path: [], plan: null, wait: Math.random() * 4, walk: 0, carry: null, say: '', sayT: 0, asleep: false, pose: '', hung: Math.random(), look: n, face: 1 }); }
  // a few of your crew stroll around too
  UNIT_ORDER.flatMap(k => Array(Math.min(2, S.crew[k] || 0)).fill(k)).slice(0, 6).forEach((type, i) => { const [x, y] = beside(any(homes()) || start); folk.push({ n: 'c' + i, type, side: 'crew', x, y, path: [], plan: null, wait: Math.random() * 3, walk: 0, hit: 0, hp: 1, max: 1, ox: i, fly: !!U[type].fly }); });
}
const free = (x, y) => x >= 1 && y >= 1 && x < GRID - 1 && y < GRID - 1 && !occ[(y | 0) * GRID + (x | 0)];
// a free tile right next to a building
function beside(e) { const s = B[e.t].size, l = []; for (let i = -1; i <= s; i++) for (const [x, y] of [[e.x + i, e.y - 1], [e.x + i, e.y + s], [e.x - 1, e.y + i], [e.x + s, e.y + i]]) if (free(x, y)) l.push([x + .3 + Math.random() * .4, y + .3 + Math.random() * .4]); return l.length ? any(l) : [1.5, 1.5]; }
function route(f, tx, ty) { // breadth-first walk around buildings
  const a = (f.y | 0) * GRID + (f.x | 0), b = (ty | 0) * GRID + (tx | 0), from = new Int32Array(GRID * GRID).fill(-2), q = [b]; from[b] = -1;
  for (let i = 0; i < q.length && from[a] === -2; i++) { const c = q[i], x = c % GRID, y = c / GRID | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, n = Y * GRID + X; if (X < 1 || Y < 1 || X >= GRID - 1 || Y >= GRID - 1 || from[n] !== -2 || (occ[n] && n !== a)) continue; from[n] = c; q.push(n); } }
  if (from[a] === -2) return false;
  f.path = []; for (let c = from[a]; c >= 0; c = from[c]) f.path.push([c % GRID + .5, (c / GRID | 0) + .5]); f.path.push([tx, ty]); return true;
}
const go = (f, e, then) => { const [x, y] = beside(e); if (!route(f, x, y)) { f.wait = 2; return; } f.asleep = false; f.pose = ''; f.plan = then; f.at = e; };
const talk = (f, s, t = 3) => { f.say = s; f.sayT = t; };

function decide(f) {
  if (!f.job) { const e = any(of(d => d.kind === 'army')) || S.yard[0]; return go(f, e, () => { f.wait = 2 + Math.random() * 4; }); }
  if (f.carry) { const e = any(of(d => d.kind === 'store' || d.kind === 'core')); return go(f, e, () => { const r = f.carry, n = 2 + hallLv() * 2; f.carry = null; const got = gain({ [r]: n })[r]; if (got) { const [x, y] = tileScreen(f.x, f.y, 30); floatText(x, y, `${icon(r)}+${got}`); } f.wait = 1; }); }
  if (night() > .45 && homes().length) return go(f, any(homes()), () => { f.asleep = true; f.wait = 8 + Math.random() * 6; });
  const site = any(S.yard.filter(e => e.up));
  if (site && Math.random() < .5) return go(f, site, () => { f.pose = 'hammer'; f.wait = 5 + Math.random() * 5; talk(f, any(['Almost done!', 'Pass the nails.', 'Measure twice!'])); });
  f.hung += .22; const grill = any(of((d, e) => e.t === 'bbq'));
  if (f.hung > 1 && grill) return go(f, grill, () => { f.hung = 0; f.pose = 'eat'; f.wait = 4; talk(f, any(['Best ribs in the Sprawl.', 'Seconds, please!', 'Snack time.'])); });
  const pal = any(folk.filter(o => o.job && o !== f && !o.path.length && !o.asleep));
  if (pal && Math.random() < .2 && route(f, pal.x + .45, pal.y)) { f.plan = () => { f.wait = pal.wait = 4; talk(f, any(CHAT)); setTimeout(() => talk(pal, any(BACK), 2.5), 1400); }; return; }
  const w = any(of(d => d.kind === 'prod')); if (!w) { f.wait = 3; return; }
  go(f, w, () => { f.pose = 'work'; f.wait = 4 + Math.random() * 4; f.plan = () => { f.carry = B[w.t].res; f.pose = ''; }; });
}
const CHAT = ['Did you hear honking?', 'The Hall looks great today.', 'My cousin saw a duck in a helmet.', 'Think it will rain bread?', 'Race you to the BBQ!'], BACK = ['Ha!', 'No way.', 'Quack.', 'You said that yesterday.', 'Always.'];
export function stepVillage(dt) {
  if (!occ) return;
  for (const f of folk) {
    if (f.sayT > 0) f.sayT -= dt;
    if (f.path.length) {
      const [x, y] = f.path[0], dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy), v = Math.min(d, (f.carry ? .85 : 1.1) * dt);
      if (d < .05) f.path.shift(); else { f.x += dx / d * v; f.y += dy / d * v; f.walk += dt * 9; if (Math.abs(dx - dy) > .02) f.face = dx > dy ? 1 : -1; }
      if (f.path.length) continue;
    }
    if (f.wait > 0) { f.wait -= dt; if (f.wait > 0) continue; }
    if (f.plan) { const p = f.plan; f.plan = null; p(); if (f.plan || f.wait > 0 || f.path.length) continue; }
    f.asleep = false; f.pose = ''; decide(f);
  }
}
function thought(f) {
  if (f.asleep) return 'Zzz... five more minutes...';
  if (Date.now() > S.nextRaid) return 'Ducks! Ducks at the gate!';
  if (f.carry) return `These ${f.carry} aren't going to carry themselves.`;
  if (f.hung > .8) return 'I could eat a whole rack of ribs.';
  const land = Object.keys(S.world.owned).length - 1;
  const lore = FOLK.filter(l => ((S.story && S.story.ch) || 0) >= l[0]); if (Math.random() < .45) return any(lore.slice(-7))[1]; // the newest gossip comes up most
  return any([land > 5 ? `${land} hexes and counting. We're famous!` : 'I hear there is good land past the fence.', S.champ ? 'Someone new is training at the Hall!' : 'We could use another champion around here.', Object.keys(S.garrison).length ? 'My brother is guarding an outpost. Proud of him.' : 'Who is guarding our outposts?', 'Nice weather for building.']);
}
export function tapVillager(px, py) {
  let best = null, bd = 20 * Math.max(.7, V.cam.z); for (const f of folk) if (f.job) { const [x, y] = tileScreen(f.x, f.y, 14), d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = f; } }
  if (!best) return false; talk(best, `${best.name}: ${thought(best)}`, 4); sfx('pop'); return true;
}
export function drawVillager(g, f, x, y, z) {
  const k = z * 1.05, i = f.look, B_ = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + (f.face > 0 ? a : -a - w) * k, y + b * k, w * k, h * k); }, st = Math.sin(f.walk), still = !f.path.length;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, y, 7 * k, 3 * k, 0, 0, 7); g.fill();
  if (f.asleep) { B_('#20140c', -11, -8, 22, 8); B_(SHIRT[i % 8], -5, -7, 15, 6); B_(SKIN[i % 4], -10, -7, 5, 6); g.globalAlpha = .9; label('z', x + 6 * k, y - (14 + V.t * 6 % 10) * k, 11 * k, '#cfe4ff'); g.globalAlpha = 1; return; }
  const b = still ? 0 : -Math.abs(st) * 1.5;
  B_('#20140c', -5, -8, 4.5, 8 + (still ? 0 : st)); B_('#20140c', .5, -8, 4.5, 8 - (still ? 0 : st));
  B_('#20140c', -6.5, -19 + b, 13, 13); B_(SHIRT[i % 8], -5, -18 + b, 10, 11); if (i % 3 === 0) B_('#fff4d8', -5, -12 + b, 10, 5);
  B_('#20140c', -6, -30 + b, 12, 12); B_(SKIN[i % 4], -4.5, -28 + b, 9, 9); B_(HAIR[i % 5], -5, -30 + b, 10, 4); if (i % 2) B_(HAIR[i % 5], -5.5, -27 + b, 3, 8); if (i % 4 === 1) { B_('#e8c060', -8, -29 + b, 16, 2.4); B_('#e8c060', -4, -33 + b, 8, 4); }
  B_('#20140c', 0, -25 + b, 1.6, 2.2); B_('#20140c', 3, -25 + b, 1.6, 2.2);
  if (f.pose === 'hammer' || f.pose === 'work') { const a = Math.sin(V.t * 9 + i) * .7 - .4; g.save(); g.translate(x + f.face * 6 * k, y - 14 * k); g.scale(f.face, 1); g.rotate(a); g.fillStyle = '#8a5a30'; g.fillRect(0, -11 * k, 2.4 * k, 12 * k); g.fillStyle = '#20140c'; g.fillRect(-4 * k, -15 * k, 10 * k, 6 * k); g.fillStyle = '#aab4c0'; g.fillRect(-3 * k, -14 * k, 8 * k, 4 * k); g.restore(); }
  if (f.carry || f.pose === 'eat') g.drawImage(iconCanvas(f.carry || 'snacks'), x - 7 * k + f.face * (f.carry ? 0 : 7) * k, y + (f.carry ? -45 + b : -22) * k, 14 * k, 14 * k);
}
// Evening light, glowing windows, and speech bubbles, on top of everything.
export function drawNight(g, list, z) {
  const n = night();
  if (n > .02) {
    g.fillStyle = `rgba(16,22,70,${.46 * n})`; g.fillRect(0, 0, V.W, V.H); g.globalCompositeOperation = 'lighter';
    for (const b of list) { const d = B[b.t]; if (d.kind === 'deco' || d.kind === 'wall' || b.fresh) continue; const [x, y] = tileScreen(b.x + b.s / 2, b.y + b.s / 2, 14), r = (24 + b.s * 20) * z; if (x < -r || y < -r || x > V.W + r || y > V.H + r) continue; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,170,70,${.42 * n})`); gr.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.globalCompositeOperation = 'source-over';
  }
  for (const f of folk) if (f.sayT > 0 && f.say) {
    const [x0, y0] = tileScreen(f.x, f.y, 44), fs = 12; g.font = `700 ${fs}px system-ui, sans-serif`; const words = f.say.split(' '), lines = ['']; for (const w of words) { const t = lines[lines.length - 1] + (lines[lines.length - 1] ? ' ' : '') + w; if (g.measureText(t).width > 170) lines.push(w); else lines[lines.length - 1] = t; }
    const w = Math.max(...lines.map(l => g.measureText(l).width)) + 16, h = lines.length * 15 + 10, x = Math.max(w / 2 + 4, Math.min(V.W - w / 2 - 4, x0)), y = y0 - h;
    g.globalAlpha = Math.min(1, f.sayT * 2); g.fillStyle = '#20140c'; g.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4); g.fillStyle = '#fff8e6'; g.fillRect(x - w / 2, y, w, h); g.beginPath(); g.moveTo(x0 - 5, y + h); g.lineTo(x0 + 5, y + h); g.lineTo(x0, y + h + 7); g.fill();
    g.fillStyle = '#3a2614'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, x, y + 13 + i * 15)); g.globalAlpha = 1;
  }
}
