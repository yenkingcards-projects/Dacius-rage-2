// The Sprawl: the hex world map. Tap a hex to see it; raid hexes next to your land.
import { TILE, RES, WORLD_R } from './data.js';
import { S, getWorld, bonus } from './save.js';
import { key, canRaid, visible, ownedNb, hexDist } from './world.js';
import { makeCamp, lootTotal } from './camp.js';
import { V, toScreen } from './view.js';
import { openSheet, closeSheet, costHtml, $ } from './ui.js';
import { icon } from './art.js';
import { sfx } from './audio.js';

const HS = 44, SQ3 = Math.sqrt(3);
const center = (q, r) => [HS * 1.5 * q, HS * SQ3 * (r + q / 2)];
let go = null, sel = null;
export const sprawl = { enter, exit, draw, tap };

function enter(nav) {
  go = nav; sel = null; V.iso = false;
  const ext = HS * 1.5 * WORLD_R + HS * 2;
  V.zmin = Math.min(.5, Math.min(V.W, V.H) / (ext * 2)); V.zmax = 2;
  V.cam.z = Math.max(V.zmin, Math.min(1.2, Math.min(V.W, V.H) / (HS * 12)));
  V.cam.x = 0; V.cam.y = 0;
  V.bounds = { x0: -ext, y0: -ext, x1: ext, y1: ext };
  const b = bonus();
  $('#bar').innerHTML = `<button data-y="yard" class="rb home t">${icon('home', 36)}Home</button>
    <div class="maptip">Land ${b.land} · production +${Math.round(b.prod * 100)}%<br><small>Raid a glowing hex. 2 stars claims it.</small></div>`;
  $('#bar').classList.remove('hidden');
}
function exit() {}

function hexPath(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
  g.closePath();
}

const FILL = { camp: '#7a6a48', outpost: null, stronghold: '#6a6a88', lair: '#7a3a9a', home: '#c23a24' };
function draw() {
  const g = V.g, z = V.cam.z, W = getWorld(), owned = S.world.owned;
  g.fillStyle = '#16202a'; g.fillRect(0, 0, V.W, V.H);
  const s = HS * z;
  g.font = `bold ${Math.max(9, 13 * z)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const t of W.values()) {
    const [wx, wy] = center(t.q, t.r), [x, y] = toScreen(wx, wy);
    if (x < -s * 2 || y < -s * 2 || x > V.W + s * 2 || y > V.H + s * 2) continue;
    const k = key(t.q, t.r), mine = !!owned[k], seen = mine || visible(owned, t.q, t.r), raid = !mine && canRaid(W, owned, t.q, t.r);
    hexPath(g, x, y, s * .96);
    if (!seen) { g.fillStyle = '#243040'; g.fill(); g.strokeStyle = '#1a2430'; g.lineWidth = 1; g.stroke(); continue; }
    g.fillStyle = mine ? '#3a8a4a' : (FILL[t.type] || RES[t.res].color);
    g.fill();
    if (mine && t.type !== 'home') { hexPath(g, x, y, s * .7); g.fillStyle = t.type === 'camp' ? '#4a9a5a' : (t.type === 'outpost' ? RES[t.res].color : FILL[t.type]); g.fill(); }
    g.lineWidth = raid ? 3 : 1.5;
    g.strokeStyle = raid ? `rgba(255,224,120,${.6 + .4 * Math.sin(V.t * 4)})` : 'rgba(0,0,0,.45)';
    hexPath(g, x, y, s * .96); g.stroke();
    if (sel === k) { g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); }
    markIcon(g, t, x, y, s, mine);
    if (s > 22 && t.type !== 'home') { g.fillStyle = '#1a1410'; g.fillText(t.L, x + 1, y + s * .55 + 1); g.fillStyle = '#fff'; g.fillText(t.L, x, y + s * .55); }
  }
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}

function markIcon(g, t, x, y, s, mine) {
  const k = s / 22;
  const R = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); };
  if (t.type === 'home') { R('#1a1410', -9, -6, 18, 13); R('#e84a30', -8, -5, 16, 11); R('#1a1410', -10, -11, 20, 6); R('#ffd04a', -9, -10, 18, 4); R('#3a1a10', -2, 0, 4, 6); return; }
  if (t.type === 'lair') { R('#1a1410', -9, -10, 18, 12); R('#e3b23a', -8, -9, 16, 10); R('#e3b23a', -8, -13, 3, 4); R('#e3b23a', -2, -14, 4, 5); R('#e3b23a', 5, -13, 3, 4); R('#e8402a', -1, -6, 2, 2); return; }
  if (t.type === 'stronghold') { R('#1a1410', -7, -12, 14, 15); R('#c4ccd6', -6, -11, 12, 13); R('#1a1410', -7, -14, 3, 3); R('#1a1410', -1, -14, 3, 3); R('#1a1410', 5, -14, 3, 3); R('#3a3a4a', -2, -4, 4, 6); return; }
  if (t.type === 'outpost') { R('#1a1410', -7, -9, 14, 14); R('#fff8e0', -6, -8, 12, 12); R(RES[t.res].color, -4, -6, 8, 8); return; }
  if (!mine) { R('#1a1410', -7, -6, 12, 8); R('#f4d35e', -6, -5, 10, 6); R('#1a1410', 1, -11, 6, 7); R('#f4d35e', 2, -10, 4, 5); R('#ff8a1a', 6, -9, 3, 2); }
  else { R('#1a1410', -1, -12, 3, 14); R('#1a1410', 1, -12, 9, 7); R('#e8402a', 2, -11, 7, 5); }
}

function tap(wx, wy) {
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

function info(t) {
  const W = getWorld(), owned = S.world.owned, k = key(t.q, t.r), mine = !!owned[k], seen = mine || visible(owned, t.q, t.r);
  if (!seen) return openSheet('Unknown land', '<p>Fog. Claim land next to it to see what is out there.</p>');
  if (t.type === 'home') return openSheet('Your Yard', '<p>Home sweet home. Everything starts here.</p>', [{ label: 'Go home', cls: 'main', fn: () => { closeSheet(); go('yard'); } }]);
  const name = t.type === 'lair' ? t.name : t.type === 'outpost' ? RES[t.res].name + ' Outpost' : TILE[t.type].name;
  const nb = ownedNb(W, owned, t.q, t.r);
  let body = `<p><b>Level ${t.L}</b> · ${hexDist(t.q, t.r)} hexes from home</p><p>${TILE[t.type].desc}</p>`;
  if (t.type === 'outpost') body += `<p>Pays ${(0.3 * (1 + t.L * .08) * 60).toFixed(0)} ${RES[t.res].name} a minute while you hold it.</p>`;
  if (mine) {
    body += `<p class="hl">You hold this land.${nb.strong ? ' A Stronghold next door keeps it safe.' : ''}</p>`;
    return openSheet(name, body);
  }
  const loot = lootTotal(campFor(t));
  body += `<p>Loot inside: ${costHtml(loot, { planks: 1e9, bolts: 1e9, snacks: 1e9 })}</p>`;
  const acts = [];
  if (canRaid(W, owned, t.q, t.r)) acts.push({ label: `${icon('sword')} Raid`, cls: 'main', fn: () => { closeSheet(); go('raid', { tile: t }); } });
  else body += `<p class="sub">Too far. Claim land next to it first.</p>`;
  openSheet(name, body, acts);
}
