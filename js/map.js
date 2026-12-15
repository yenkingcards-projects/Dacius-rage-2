// The Sprawl: the hex world map. Tap a hex to see it; raid hexes next to your land.
import { TILE, RES, WORLD_R, U, UNIT_ORDER } from './data.js';
import { S, getWorld, bonus, persist, armyRoom, armyPower, garrisonCap, marchingTo, sendMarch, postLv } from './save.js';
import { key, unkey, canRaid, visible, ownedNb, hexDist, TERRAIN, NB } from './world.js';
import { npc, RIVALS, rivalOf, flatUntil, where, patrols } from './npc.js';
import { hash } from './rng.js';
import { makeCamp, lootTotal } from './camp.js';
import { V, toScreen } from './view.js';
import { openSheet, closeSheet, costHtml, toast, $, time } from './ui.js';
import { icon, iconCanvas, unitCard } from './art.js';
import { sfx } from './audio.js';

const HS = 44, SQ3 = Math.sqrt(3);
const center = (q, r) => [HS * 1.5 * q, HS * SQ3 * (r + q / 2)];
let go = null, sel = null;
export const sprawl = { enter, exit, draw, tap, pick: v => pickFn && pickFn(v) };
let pickFn = null;
// Your land is blue everywhere on the map. Gold dashes mean you can raid it now.
const MINE = '#2f7ff0', MINE_HI = '#8fd0ff';

function enter(nav) {
  go = nav; sel = null; V.iso = false;
  const ext = HS * 1.5 * WORLD_R + HS * 2;
  V.zmin = Math.min(.5, Math.min(V.W, V.H) / (ext * 2)); V.zmax = 2;
  V.cam.z = Math.max(V.zmin, Math.min(1.2, Math.min(V.W, V.H) / (HS * 12)));
  V.cam.x = 0; V.cam.y = 0;
  V.bounds = { x0: -ext, y0: -ext, x1: ext, y1: ext };
  tipBar();
  $('#bar').classList.remove('hidden');
}
let tipAt = 0;
function tipBar() {
  const b = bonus(), n = npc(), mine = n.parties.filter(p => S.world.owned[p.to]).length;
  $('#bar').innerHTML = `<button data-y="yard" class="rb home t">${icon('yard', 46)}Home</button>
    <div class="maptip">Land ${b.land} · production +${Math.round(b.prod * 100)}%<br><small>${mine ? `<b style="color:#ffb070">${mine} war ${mine > 1 ? 'parties are' : 'party is'} marching on you. Tap to fight.</b>` : 'Tap your land to send reinforcements.'}</small>
      <div class="key"><span><i style="background:${MINE}"></i>Yours</span><span><i style="background:#ffd04a"></i>Can raid</span>${RIVALS.map(r => `<span><i style="background:${r.col}"></i>${r.short}</span>`).join('')}</div></div>`;
}
function exit() {}

// What you can see only changes when your land changes, so work it out once.
let seenKey = '', seen = new Set();
function seenSet(W, owned) {
  const k = Object.keys(owned).join('|');
  if (k !== seenKey) { seenKey = k; seen = new Set(); for (const t of W.values()) if (owned[key(t.q, t.r)] || visible(owned, t.q, t.r)) seen.add(key(t.q, t.r)); }
  return seen;
}
// Hex as it plays right now: rival forts are a level tougher, flattened camps much weaker.
export function liveTile(t) {
  const k = key(t.q, t.r), rv = rivalOf(k);
  if (rv >= 0) return { ...t, L: Math.min(15, t.L + 1), type: t.type === 'camp' ? 'stronghold' : t.type, rival: rv, seed: hash(t.seed, 9 + rv) };
  if (flatUntil(k) > Date.now()) return { ...t, L: Math.max(1, t.L - 2), flat: true, seed: hash(t.seed, 3) };
  return t;
}

function hexPath(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
  g.closePath();
}

// Thick lines around each side's whole territory: only the edges that face someone else.
const EDGE = [0, 5, 4, 3, 2, 1]; // which hex edge faces each NB direction
function borders(g, W, SEEN, n, s) {
  const own = S.world.owned, side = k => own[k] ? 9 : n.rival[k] === undefined ? -1 : n.rival[k];
  g.lineCap = 'round';
  for (const who of [0, 1, 2, 9]) {
    g.beginPath();
    for (const k in who === 9 ? own : n.rival) {
      if (side(k) !== who || (who !== 9 && !SEEN.has(k))) continue;
      const [q, r] = unkey(k), [x, y] = toScreen(...center(q, r));
      if (x < -s * 2 || y < -s * 2 || x > V.W + s * 2 || y > V.H + s * 2) continue;
      NB.forEach(([dq, dr], i) => {
        if (side(key(q + dq, r + dr)) === who) return;
        const a = Math.PI / 3 * EDGE[i], b = a + Math.PI / 3, R = s * .93;
        g.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R);
      });
    }
    const w = Math.max(2.5, s * .13);
    g.lineWidth = w + 3; g.strokeStyle = 'rgba(8,12,24,.75)'; g.stroke(); g.lineWidth = w; g.strokeStyle = who === 9 ? MINE_HI : RIVALS[who].col; g.stroke();
  }
  g.lineCap = 'butt';
}
// Garrison strength and outpost level, worn on your land like a name tag.
function badges(g, k, s) {
  if (s < 15 || k === '0,0') return;
  const [x, y] = toScreen(...center(...unkey(k))), p = armyPower(S.garrison[k]), pl = postLv(k);
  if (x < -s || y < -s || x > V.W + s || y > V.H + s) return;
  if (p) { const w = s * .86, h = s * .36, by = y + s * .34; g.fillStyle = '#0e1a30'; g.fillRect(x - w / 2 - 2, by - 2, w + 4, h + 4); g.fillStyle = '#e8f4ff'; g.fillRect(x - w / 2, by, w, h); g.imageSmoothingEnabled = true; g.drawImage(iconCanvas('reinf'), x - w / 2 + 1, by - s * .06, h * 1.3, h * 1.3); g.fillStyle = '#12306a'; g.font = `900 ${h * .85}px system-ui, sans-serif`; g.fillText(p, x + h * .5, by + h * .54); }
  for (let i = 0; i < Math.min(5, pl); i++) { g.fillStyle = '#0e1a30'; g.fillRect(x - s * .5 + i * s * .2 - 1, y - s * .72 - 1, s * .15 + 2, s * .15 + 2); g.fillStyle = '#ffd04a'; g.fillRect(x - s * .5 + i * s * .2, y - s * .72, s * .15, s * .15); }
  g.font = `bold ${Math.max(9, 13 * V.cam.z)}px system-ui, sans-serif`;
}
function drawMarch(g, m, now, s, z) {
  const [x, y] = toScreen(...center(...where(m, now))), [tx, ty] = toScreen(...center(...unkey(m.to)));
  g.setLineDash([7 * z, 5 * z]); g.lineDashOffset = -V.t * 30 * z; g.strokeStyle = MINE_HI; g.lineWidth = 3.5 * z; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 4 * z, 16 * z, 6 * z, 0, 0, 7); g.fill();
  for (let i = 0; i < 3; i++) { const bx = x + (i - 1) * 9 * z, by = y - Math.abs(Math.sin(V.t * 9 + i * 2)) * 3 * z; g.fillStyle = '#1a1410'; g.fillRect(bx - 4 * z, by - 13 * z, 8 * z, 14 * z); g.fillStyle = '#eba57c'; g.fillRect(bx - 3 * z, by - 12 * z, 6 * z, 5 * z); g.fillStyle = MINE; g.fillRect(bx - 3 * z, by - 7 * z, 6 * z, 7 * z); }
  if (s > 16) { g.font = `bold ${Math.max(10, 11 * z)}px system-ui, sans-serif`; g.fillStyle = '#fff'; g.fillText(time((m.eta - now) / 1000), x, y + 14 * z); }
}

function draw() {
  const g = V.g, z = V.cam.z, W = getWorld(), owned = S.world.owned;
  g.fillStyle = '#16202a'; g.fillRect(0, 0, V.W, V.H);
  const s = HS * z;
  g.font = `bold ${Math.max(9, 13 * z)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const SEEN = seenSet(W, owned), now = Date.now(), n = npc();
  if ((tipAt += 1) % 30 === 0) tipBar();
  for (const t of W.values()) {
    const [wx, wy] = center(t.q, t.r), [x, y] = toScreen(wx, wy);
    if (x < -s * 2 || y < -s * 2 || x > V.W + s * 2 || y > V.H + s * 2) continue;
    const k = key(t.q, t.r), mine = !!owned[k], seen = SEEN.has(k), raid = !mine && canRaid(W, owned, t.q, t.r);
    hexPath(g, x, y, s * .96);
    if (!seen) { g.fillStyle = '#243040'; g.fill(); g.strokeStyle = '#1a2430'; g.lineWidth = 1; g.stroke(); continue; }
    const rv = n.rival[k], land = TERRAIN[t.land] || TERRAIN.meadow;
    g.fillStyle = t.land === 'lake' ? land.col : mine ? MINE : rv !== undefined ? RIVALS[rv].dark : land.col;
    g.fill();
    if (t.land === 'lake') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 2; i++) { g.beginPath(); g.ellipse(x, y + (i - .5) * s * .3, s * (.25 + .1 * Math.sin(V.t * 2 + i)), s * .06, 0, 0, 7); g.stroke(); } hexPath(g, x, y, s * .96); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.5; g.stroke(); continue; }
    if (s > 16) terrainMarks(g, t, x, y, s);
    // land that isn't yours sits in shadow, so your blue stands out
    hexPath(g, x, y, s * .96);
    if (mine) { g.fillStyle = 'rgba(150,215,255,.16)'; g.fill(); } else { g.fillStyle = raid ? 'rgba(10,14,22,.12)' : 'rgba(10,14,22,.42)'; g.fill(); }
    g.lineWidth = 1.5; g.strokeStyle = mine ? 'rgba(190,230,255,.35)' : 'rgba(0,0,0,.45)'; g.stroke();
    if (raid) { hexPath(g, x, y, s * .82); g.setLineDash([s * .22, s * .14]); g.lineDashOffset = -V.t * 12; g.lineWidth = Math.max(2, s * .08); g.strokeStyle = `rgba(255,208,74,${.75 + .25 * Math.sin(V.t * 4)})`; g.stroke(); g.setLineDash([]); }
    if (sel === k) { hexPath(g, x, y, s * .9); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); }
    if (rv !== undefined && !mine) rivalIcon(g, rv, x, y, s);
    else markIcon(g, t, x, y, s, mine);
    const fl = !mine && n.flat[k] > now;
    if (fl) rubble(g, x, y, s);
    if (s > 22 && t.type !== 'home') { const L = liveTile(t).L; g.fillStyle = '#1a1410'; g.fillText(L, x + 1, y + s * .55 + 1); g.fillStyle = fl ? '#9aff8a' : rv !== undefined ? '#ffb070' : '#fff'; g.fillText(L, x, y + s * .55); }
  }
  borders(g, W, SEEN, n, s);
  for (const k in owned) badges(g, k, s);
  // duck patrols wandering about
  for (const [q, r, f] of patrols(W, now)) {
    const [x, y] = toScreen(...center(q, r)); if (x < -20 || y < -20 || x > V.W + 20 || y > V.H + 20) continue;
    if (!SEEN.has(key(Math.round(q), Math.round(r)))) continue;
    for (let i = 0; i < 3; i++) tinyDuck(g, x + (i - 1) * 7 * z * f, y + Math.abs(Math.sin(V.t * 8 + i)) * -2 * z, z * .8, f, '#f4d35e');
  }
  // marching groups
  for (const p of n.parties) drawGroup(g, p, now, s, z, SEEN);
  for (const c of n.carts) drawGroup(g, c, now, s, z, SEEN, true);
  for (const m of S.marches) drawMarch(g, m, now, s, z);
  // clouds drifting over everything
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 5; i++) { const cx = ((V.t * (6 + i * 2) + i * 400) % (V.W + 400)) - 200, cy = (i * 197 % Math.max(1, V.H)); for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(cx + j * 40, cy + (j % 2) * 14, 46 + j * 6, 0, 7); g.fill(); } }
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}

function terrainMarks(g, t, x, y, s) {
  const k = s / 22, R = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); };
  if (t.land === 'forest') { for (const [a, b] of [[-15, 2], [11, -2], [-11, -12]]) { R('rgba(0,0,0,.35)', a - 3, b - 4, 7, 8); R('#1f5a24', a - 2, b - 3, 5, 6); R('#5a3a1a', a - .5, b + 3, 1.5, 2); } }
  else if (t.land === 'rocky') { for (const [a, b] of [[-15, 3], [12, -1]]) { R('rgba(0,0,0,.4)', a - 3, b - 2, 7, 5); R('#a8a49a', a - 2, b - 2, 5, 3.5); } }
  else if (t.land === 'orchard') { for (const [a, b] of [[-15, 3], [12, 0], [-10, -12]]) { R('#2a5a1a', a - 2, b - 3, 5, 5); R('#e8402a', a, b - 1, 1.6, 1.6); } }
  else if (t.land === 'hill') { g.fillStyle = 'rgba(255,240,200,.18)'; g.beginPath(); g.ellipse(x, y + 4 * k, 15 * k, 8 * k, 0, Math.PI, 0); g.fill(); }
}
function rivalIcon(g, i, x, y, s) {
  const k = s / 22, R = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); }, r = RIVALS[i];
  R('#1a1410', -8, -11, 16, 15); R(r.col, -7, -10, 14, 13);
  R('#1a1410', -1, -16, 2, 7); R(r.col, 1, -16, 7, 4);
  if (i === 0) { R('#1a1410', -5, -7, 10, 3); R('#fff', -4, -6.5, 2, 2); R('#fff', 2, -6.5, 2, 2); }
  else if (i === 1) { R('#1a1410', -4, -14, 8, 4); R('#e8402a', -3, -13, 6, 3); R('#fff8e0', -3, -6, 6, 3); }
  else { R('#fff8e0', -4, -7, 8, 5); R('#1a1410', -2, -6, 1.5, 1.5); R('#1a1410', 1, -6, 1.5, 1.5); }
}
function rubble(g, x, y, s) {
  const k = s / 22; g.fillStyle = 'rgba(30,20,10,.55)';
  for (const [a, b, w] of [[-6, 2, 5], [3, 4, 4], [-1, -3, 3], [6, -1, 3]]) { g.fillRect(x + a * k, y + b * k, w * k, w * .7 * k); }
  g.fillStyle = 'rgba(220,210,190,.25)'; g.beginPath(); g.arc(x - 2 * k, y - 6 * k - (V.t * 6 % 8) * k, 3 * k, 0, 7); g.fill();
}
function tinyDuck(g, x, y, z, f, col) {
  g.fillStyle = '#1a1410'; g.fillRect(x - 3.5 * z, y - 3 * z, 7 * z, 5 * z); g.fillRect(x + (f > 0 ? 1 : -4) * z, y - 6 * z, 3 * z, 4 * z);
  g.fillStyle = col; g.fillRect(x - 2.5 * z, y - 2 * z, 5 * z, 3 * z); g.fillRect(x + (f > 0 ? 1.5 : -3.5) * z, y - 5 * z, 2 * z, 2 * z);
  g.fillStyle = '#ff8a1a'; g.fillRect(x + (f > 0 ? 3.5 : -5) * z, y - 4.5 * z, 1.5 * z, 1 * z);
}
function drawGroup(g, p, now, s, z, SEEN, cart) {
  const [q, r] = where(p, now), [x, y] = toScreen(...center(q, r)), [tx, ty] = toScreen(...center(...unkey(p.to)));
  if (!SEEN.has(p.to) && !SEEN.has(key(Math.round(q), Math.round(r)))) return;
  const onMe = !!S.world.owned[p.to], col = p.kind === 'duck' ? '#f4d35e' : RIVALS[p.kind].col;
  // march line
  g.setLineDash([6 * z, 6 * z]); g.lineDashOffset = -V.t * 20 * z; g.strokeStyle = onMe ? 'rgba(255,90,60,.8)' : 'rgba(255,255,255,.35)'; g.lineWidth = 2.5 * z;
  g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]);
  if (onMe) { g.strokeStyle = `rgba(255,90,60,${.5 + .5 * Math.sin(V.t * 6)})`; g.lineWidth = 3; hexPath(g, tx, ty, s * .8); g.stroke(); }
  // the group
  const f = tx >= x ? 1 : -1, sel2 = sel === 'g' + p.id;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 4 * z, 16 * z, 6 * z, 0, 0, 7); g.fill();
  if (onMe || sel2) { g.strokeStyle = sel2 ? '#fff' : '#ff5a3a'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + 4 * z, (18 + 3 * Math.sin(V.t * 5)) * z, (7 + Math.sin(V.t * 5)) * z, 0, 0, 7); g.stroke(); }
  if (cart) {
    const b = Math.abs(Math.sin(V.t * 6)) * 1.5 * z;
    g.fillStyle = '#1a1410'; g.fillRect(x - 10 * z, y - 10 * z - b, 20 * z, 10 * z);
    g.fillStyle = '#9a6a3a'; g.fillRect(x - 9 * z, y - 9 * z - b, 18 * z, 8 * z);
    g.fillStyle = '#ffd04a'; g.fillRect(x - 6 * z, y - 13 * z - b, 12 * z, 4 * z);
    g.fillStyle = '#1a1410'; g.beginPath(); g.arc(x - 6 * z, y + 1 * z, 3 * z, 0, 7); g.arc(x + 6 * z, y + 1 * z, 3 * z, 0, 7); g.fill();
  } else {
    for (let i = 0; i < 3; i++) tinyDuck(g, x + (i - 1) * 8 * z, y - Math.abs(Math.sin(V.t * 9 + i * 2)) * 3 * z, z * 1.1, f, col);
    g.fillStyle = '#1a1410'; g.fillRect(x - 1, y - 24 * z, 2.5 * z, 16 * z);
    g.fillStyle = col; g.fillRect(x + 1.5 * z, y - 24 * z + Math.sin(V.t * 7) * z, 10 * z, 6 * z);
  }
  if (s > 18) { g.font = `bold ${Math.max(10, 11 * z)}px system-ui, sans-serif`; const lab = time((p.eta - now) / 1000); g.fillStyle = '#1a1410'; g.fillText(lab, x + 1, y + 14 * z + 1); g.fillStyle = onMe ? '#ffb070' : '#fff'; g.fillText(lab, x, y + 14 * z); g.font = `bold ${Math.max(9, 13 * z)}px system-ui, sans-serif`; }
}

function markIcon(g, t, x, y, s, mine) {
  const k = s / 22;
  const R = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); };
  if (t.type === 'home') { R('#1a1410', -9, -6, 18, 13); R('#e84a30', -8, -5, 16, 11); R('#1a1410', -10, -11, 20, 6); R('#ffd04a', -9, -10, 18, 4); R('#3a1a10', -2, 0, 4, 6); return; }
  if (t.type === 'lair') { R('#1a1410', -9, -10, 18, 12); R('#e3b23a', -8, -9, 16, 10); R('#e3b23a', -8, -13, 3, 4); R('#e3b23a', -2, -14, 4, 5); R('#e3b23a', 5, -13, 3, 4); R('#e8402a', -1, -6, 2, 2); return; }
  if (t.type === 'stronghold') { R('#1a1410', -7, -12, 14, 15); R('#c4ccd6', -6, -11, 12, 13); R('#1a1410', -7, -14, 3, 3); R('#1a1410', -1, -14, 3, 3); R('#1a1410', 5, -14, 3, 3); R('#3a3a4a', -2, -4, 4, 6); return; }
  if (t.type === 'outpost') { R('#1a1410', -7, -9, 14, 14); R('#fff8e0', -6, -8, 12, 12); R(RES[t.res].color, -4, -6, 8, 8); return; }
  if (!mine) { R('#1a1410', -7, -6, 12, 8); R('#f4d35e', -6, -5, 10, 6); R('#1a1410', 1, -11, 6, 7); R('#f4d35e', 2, -10, 4, 5); R('#ff8a1a', 6, -9, 3, 2); }
  else { R('#0e1a30', -2, -13, 4, 16); R('#fff', -1, -12, 2, 14); R('#0e1a30', 1, -13, 12, 9); R('#fff', 2, -12, 10, 7); R('#e8402a', 2, -10, 10, 3); }
}

function tap(wx, wy) {
  // marching groups first
  const n = npc(), now = Date.now();
  let gb = null, gd = HS * .7;
  for (const p of [...n.parties, ...n.carts]) { const [q, r] = where(p, now), [cx, cy] = center(q, r), d = Math.hypot(cx - wx, cy - wy + 8); if (d < gd) { gd = d; gb = p; } }
  if (gb) { sel = 'g' + gb.id; sfx('tap'); return groupInfo(gb); }
  const q = Math.round(wx / (HS * 1.5));
  let best = null, bd = 1e9;
  for (let dq = -1; dq <= 1; dq++) {
    const qq = q + dq, r = Math.round(wy / (HS * SQ3) - qq / 2);
    for (let dr = -1; dr <= 1; dr++) { const [cx, cy] = center(qq, r + dr), d = Math.hypot(cx - wx, cy - wy); if (d < bd) { bd = d; best = [qq, r + dr]; } }
  }
  if (!best || bd > HS) { sel = null; return; }
  const W = getWorld(), k = key(...best), t = W.get(k);
  if (!t) { sel = null; return; }
  sel = k; sfx('tap'); info(t);
}

// Screen point of the easiest hex to raid (for Queen L's arrow).
export function tutHex() {
  const W = getWorld(), owned = S.world.owned;
  const t = [...W.values()].filter(t => canRaid(W, owned, t.q, t.r)).sort((a, b) => a.L - b.L)[0];
  if (!t) return null;
  const [x, y] = toScreen(...center(t.q, t.r));
  return [x, y - HS * V.cam.z * .5];
}

export function campFor(t) { return makeCamp(t.L, t.type === 'home' ? 'camp' : t.type, t.seed, t.res || 'planks'); }

function groupInfo(p) {
  const cart = !!p.loot, onMe = !!S.world.owned[p.to], who = p.kind === 'duck' ? 'Duck war party' : RIVALS[p.kind].name;
  const left = time((p.eta - Date.now()) / 1000), W = getWorld(), t = W.get(p.to);
  const target = cart ? 'Rolling between two of their forts.' : onMe ? (t.type === 'home' ? '<b>Heading for your Yard!</b>' : '<b>Heading for your land!</b> Garrison there: ' + armyPower(S.garrison[p.to]) + '. If it is stronger than they are, the hex holds.') : 'Heading for a duck camp. Anything it hits stays flattened for 10 minutes.';
  const body = `<p><b>Strength ${p.power}</b> · arrives in ${left}</p><p>${target}</p>
    <p class="sub">${cart ? 'Ambush it to grab the supplies.' : 'Intercept it in the open field. Beat every one of them for 2 ducks.'} Reward: ${costHtml(groupReward(p), { planks: 1e9, bolts: 1e9, snacks: 1e9 })}</p>`;
  openSheet(cart ? who + ' supply cart' : who, body, [...(onMe ? [{ label: `${icon('tower', 20)} Hold the Line`, cls: 'main', fn: () => { closeSheet(); go('td', { party: p.id, k: p.to }); } }] : []), { label: `${icon('raid', 20)} ${cart ? 'Ambush' : 'Intercept'}`, cls: onMe ? '' : 'main', fn: () => { closeSheet(); go('raid', { field: { id: p.id } }); } }]);
}
export function groupReward(p) { const v = p.loot || Math.round(25 * Math.pow(p.power, 1.2)); return { planks: v, bolts: Math.round(v * .8), snacks: v }; }

// Land you hold: who guards it, and what you can do there.
function landSheet(t, name, nb) {
  const k = key(t.q, t.r), g = S.garrison[k] || {}, used = armyRoom(g), cap = garrisonCap(k), pl = postLv(k), land = TERRAIN[t.land] || TERRAIN.meadow;
  const crew = UNIT_ORDER.filter(u => g[u]).map(u => `<span><img src="${unitCard(u, 34)}" width="34" height="34" alt=""><em>${g[u]}</em></span>`).join('');
  const coming = armyRoom(marchingTo(k)), foe = npc().parties.filter(p => p.to === k);
  openSheet(`${name} <small>yours</small>`, `<div class="stat"><span>Garrison strength</span><b>${armyPower(g)}</b></div><div class="stat"><span>Room</span><b>${used}/${cap}</b></div><div class="stat"><span>Outpost level</span><b>${pl}${pl ? ` (+${pl * 15}% income)` : ''}</b></div>
    ${crew ? `<div class="queue">${crew}</div>` : '<p class="sub">Nobody is guarding this land.</p>'}${coming ? `<p class="sub">Reinforcements on the way.</p>` : ''}
    ${foe.length ? `<p class="hl">A war party of strength ${foe[0].power} arrives in ${time((foe[0].eta - Date.now()) / 1000)}!</p>` : ''}${nb.strong || t.land === 'hill' ? `<p class="sub">${nb.strong ? 'A Stronghold next door helps keep it safe.' : land.desc}</p>` : ''}`,
    [{ label: `${icon('reinf', 22)} Reinforce`, cls: 'main', fn: () => reinforce(t, name, {}) }, { label: `${icon('tower', 22)} Hold the Line`, fn: () => { closeSheet(); go('td', foe.length ? { party: foe[0].id, k } : { k }); } }, ...(used ? [{ label: 'Recall', fn: () => { sendMarch(k, { ...g }, true); persist(); sfx('whoosh'); closeSheet(); } }] : [])]);
}
function reinforce(t, name, want) {
  const k = key(t.q, t.r), cap = garrisonCap(k) - armyRoom(S.garrison[k]) - armyRoom(marchingTo(k)), left = () => cap - armyRoom(want);
  const have = UNIT_ORDER.filter(u => S.crew[u]);
  const rows = have.map(u => `<div class="ucard"><img src="${unitCard(u, 44)}" width="44" height="44" alt=""><div><b>${U[u].name}</b><br><small>${S.crew[u] - (want[u] || 0)} at home · ${U[u].house} room</small></div><div class="r step"><button data-a="p:-:${u}" aria-label="One less">−</button><b>${want[u] || 0}</b><button data-a="p:+:${u}" aria-label="One more">+</button></div></div>`).join('');
  openSheet(`Reinforce ${name}`, `<div class="meter"><i style="width:${cap > 0 ? armyRoom(want) / cap * 100 : 100}%"></i></div><p class="sub">Strength ${armyPower(S.garrison[k])} → <b>${armyPower(S.garrison[k]) + armyPower(want)}</b> · room left ${left()}. They move out of your Bunkhouse and can come home any time.</p><div class="list">${rows || '<p>No crew at home. Train some first.</p>'}</div>`, [
    { label: 'Fill up', off: !have.length || left() <= 0, fn: () => { for (const u of [...have].sort((a, b) => U[b].house - U[a].house)) while ((want[u] || 0) < S.crew[u] && left() >= U[u].house) want[u] = (want[u] || 0) + 1; reinforce(t, name, want); } },
    { label: `${icon('reinf', 22)} Send`, cls: 'main', off: !armyRoom(want), fn: () => { if (sendMarch(k, want)) { persist(); sfx('rally'); closeSheet(); toast('Reinforcements are marching.'); } } },
  ], { wide: true });
  pickFn = v => {
    const [op, u] = v.split(':'), n = want[u] || 0;
    if (op === '+') { if (n >= (S.crew[u] || 0)) return toast('No more of them at home.'); if (left() < U[u].house) return toast('This land is full. Raise its outpost level for more room.'); want[u] = n + 1; }
    else want[u] = Math.max(0, n - 1);
    reinforce(t, name, want);
  };
}

function info(t0) {
  let t = t0;
  const W = getWorld(), owned = S.world.owned, k = key(t.q, t.r), mine = !!owned[k], seen = mine || visible(owned, t.q, t.r);
  if (!seen) return openSheet('Unknown land', '<p>Fog. Claim land next to it to see what is out there.</p>');
  if (t.land === 'lake') return openSheet(TERRAIN.lake.name, `<p>${TERRAIN.lake.desc}</p>`);
  if (t.type === 'home') return openSheet('Your Yard', '<p>Home sweet home. Everything starts here.</p>', [{ label: 'Go home', cls: 'main', fn: () => { closeSheet(); go('yard'); } }]);
  const base = t; t = mine ? t : liveTile(t);
  const name = t.rival !== undefined ? RIVALS[t.rival].name + ' fort' : t.type === 'lair' ? t.name : t.type === 'outpost' ? RES[t.res].name + ' Outpost' : TILE[t.type].name;
  const nb = ownedNb(W, owned, t.q, t.r), land = TERRAIN[t.land] || TERRAIN.meadow;
  let body = `<p><b>Level ${t.L}</b> · ${hexDist(t.q, t.r)} hexes from home · ${land.name}</p><p>${t.rival !== undefined ? `${RIVALS[t.rival].boss}'s crew holds this. Their forts are a level tougher and hold more loot. Beat them and the land is yours.` : TILE[base.type].desc}</p>`;
  if (land.give || t.land === 'hill') body += `<p class="sub">${land.desc}</p>`;
  if (t.flat) body += `<p class="hl">Flattened! Weak for another ${time((flatUntil(k) - Date.now()) / 1000)}.</p>`;
  if (t.type === 'outpost') body += `<p>Pays ${(0.3 * (1 + t.L * .08) * 60).toFixed(0)} ${RES[t.res].name} a minute while you hold it.</p>`;
  if (mine) {
    return landSheet(t, t.type === 'camp' ? land.name + ' Post' : name, nb);
  }
  const loot = lootTotal(campFor(t));
  body += `<p>Loot inside: ${costHtml(loot, { planks: 1e9, bolts: 1e9, snacks: 1e9 })}</p>`;
  const acts = [];
  if (canRaid(W, owned, t.q, t.r)) acts.push(t.type === 'lair' ? { label: `${icon('chess', 22)} Showdown`, cls: 'main', fn: () => { closeSheet(); go('tac', { tile: t }); } } : { label: `${icon('raid', 22)} Raid`, cls: 'main', fn: () => { closeSheet(); go('raid', { tile: t }); } });
  const coming = npc().parties.filter(p => p.to === k);
  if (coming.length) body += `<p class="sub">${coming.length} group${coming.length > 1 ? 's are' : ' is'} marching here.</p>`;
  if (!acts.length) body += `<p class="sub">Too far. Claim land next to it first.</p>`;
  openSheet(name, body, acts);
}
