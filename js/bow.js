// The archery screen: first-person plunger bow. Rules are in archery.js.
// Press and hold to lean out and draw, drag to aim, let go to shoot. Scene `bow`,
// opts { mode: 'cart' }, { mode: 'cart', party: id } (a supply cart from the map) or { mode: 'range' }.
import { cheer } from './holidays.js';
import { cheerRow } from './merchant.js';
import { RES_KEYS } from './data.js';
import { S, persist, gain, fx as relics, findRelic } from './save.js';
import { Archery, DT, SIGHT, EYE, HEARTS, SHOTS, roundOf } from './archery.js';
import { V, shake } from './view.js';
import { openSheet, closeSheet, toast, banner, showHud, floatText, haptic, fmt, sheetOpen, $ } from './ui.js';
import { icon, drawUnit, shade, star, HOL } from './art.js';
import { once, puff, glow, noise, rnd, mix, treePic, air, caustics, calm } from './light.js';
import Glass from './glass.js';
import { relicRow } from './relicart.js';
import { cartPay, CART_WAIT } from './quests.js';
import { groupById, beat, RIVALS } from './npc.js';
import { groupReward } from './map.js';
import { hash } from './rng.js';
import { sfx } from './audio.js';

const INK = '#20140c';
let go = null, ctx = null, a = null, acc = 0, done = false, lean = 0, hurt = 0, grab = null, touch = false, aimX = 0, aimY = 0, count = 0, idle = 0;
export const bow = { enter, exit, draw, update, down, move, up, onBar, get sim() { return a; } };
// Touch aims by dragging from wherever your thumb lands; a mouse aims where it points.
addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true);
addEventListener('pointermove', e => { if (a && !a.over && !grab && e.pointerType === 'mouse') point(e.clientX, e.clientY); });

function enter(nav, o) {
  go = nav; ctx = { ...o }; a = null; acc = 0; done = false; lean = 0; hurt = 0; grab = null; idle = 0;
  ctx.group = o.party ? groupById(o.party) : null;
  if (o.party && !ctx.group) { toast('They already got where they were going.'); return go('map'); }
  $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden'); showHud(false);
  ctx.level = ctx.mode === 'range' ? S.arch.range : S.arch.cart; ctx.seed = hash(S.world.seed, ctx.mode === 'range' ? 77 + ctx.level : Date.now() / 1000 | 0);
  aimX = 0; aimY = 2; a = new Archery({ mode: ctx.mode, level: ctx.level, seed: ctx.seed, quiver: ctx.mode === 'cart' ? relics().quiver : 0 });
  count = 2.4; intro();
}
function exit() { a = null; grab = null; $('#bbar').className = 'hidden'; $('#btop').classList.add('hidden'); showHud(true); }
const leave = () => { closeSheet(); go(ctx.group ? 'map' : 'yard'); };
function intro() {
  const R = roundOf(ctx.level), cart = ctx.mode === 'cart'; let left = false; const back = () => { if (!left) { left = true; leave(); } };
  openSheet(cart ? ctx.group ? 'Ambush the supply cart' : `Cart Ambush · level ${ctx.level}` : `Duck Pond Open · round ${ctx.level}`, `
    <p><b>Hold</b> to lean out and draw. <b>Drag</b> to aim. <b>Let go</b> to shoot. Wait for the full draw: the red dot is where the plunger goes.</p>
    ${cart ? `<p>Shoot the sacks, strongboxes and lanterns off the carts. Lead them a little, they are rolling. Strongboxes take two hits.</p><p class="hl"><b>When a guard shows a !, let go and stay down</b> until the bread flies over. You can take ${HEARTS} hits.</p>`
      : `<p>${SHOTS} arrows. Score <b>${R.need}</b> to win.${R.slide ? ' The target slides, so lead it.' : ''}${R.wind ? ' The wind pushes your arrow: watch the sock.' : ''}</p><div class="list">${a.rivals.map((r, i) => `<div class="ucard"><b class="sqn">${i + 1}</b><div>${r.name}</div><div class="r"><b>${r.score}</b></div></div>`).join('')}</div>`}`,
    [{ label: 'Back', fn: back }, { label: `${icon('bow', 24)} Start!`, cls: 'main big', fn: () => { left = true; closeSheet(); begin(); } }], { onClose: back });
}
function begin() {
  ctx.on = true; banner(ctx.mode === 'cart' ? 'Here they come!' : 'Take your mark!');
  if (ctx.mode === 'cart' && !ctx.group) { S.arch.next = Date.now() + CART_WAIT; persist(); }
  $('#btop').innerHTML = `<div class="loot"><b class="t">Arrows</b><div>${icon('bow', 22)}<b class="t" id="bw-n"></b></div></div><div class="mid"><div class="pct t" id="bw-p"></div><div class="stars">${[0, 1, 2].map(i => `<span id="bw-s${i}">${icon('rduck', 26)}</span>`).join('')}</div></div><div class="tm"><small id="bw-l"></small><b class="t" id="bw-h"></b></div>`;
  $('#btop').classList.remove('hidden'); $('#bbar').className = 'bow'; $('#bbar').innerHTML = '<div class="tip" id="bw-tip">Hold anywhere to draw</div><button data-b="end" class="end t"><small>Leave</small></button>'; hud();
}
const T_ = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== v) el.textContent = v; };
function hud() {
  if (!a || !ctx.on) return; const cart = ctx.mode === 'cart';
  T_('bw-n', `${a.left}`); T_('bw-p', cart ? Math.round(a.pct * 100) + '%' : `${a.score}/${a.round.need}`);
  T_('bw-l', cart ? 'Hearts' : 'Wind'); T_('bw-h', cart ? `${Math.max(0, a.hearts)}/${HEARTS}` : a.wind ? (a.wind > 0 ? '→ ' : '← ') + Math.abs(a.wind).toFixed(1) : 'None');
  for (let i = 0; i < 3; i++) { const el = document.getElementById('bw-s' + i); if (el) el.className = i < a.stars ? 'on' : ''; }
}
function onBar(b) {
  if (b !== 'end' || !a || a.over) return;
  openSheet('Pack it in?', `<p>${ctx.mode === 'cart' ? 'You keep what you knocked off so far.' : 'You can try this round again any time.'}</p>`, [{ label: 'Keep shooting', fn: closeSheet }, { label: 'Leave', cls: 'danger', fn: () => { closeSheet(); if (a && !a.over) a.finish(); } }]);
}

// ---- camera: from your eyes to the screen ----
const F = () => Math.min(V.W * 1.4, V.H), HY = () => V.H * (V.H > V.W ? .57 : .5);
const px = (x, z) => V.W / 2 + x / Math.max(.4, z) * F() + V.sx, py = (y, z) => HY() - (y - EYE) / Math.max(.4, z) * F() + V.sy;
const point = (sx, sy) => { aimX = (sx - V.W / 2) / F() * SIGHT; aimY = EYE - (sy - HY()) / F() * SIGHT; };
function down(wx, wy, x, y) {
  if (!a || !ctx.on || a.over || count > 1.2 || sheetOpen()) return true;
  if (!a.hold()) return true;
  grab = { x, y, ax: aimX, ay: aimY }; if (!touch) point(x, y); return true;
}
function move(wx, wy, x, y) {
  if (!grab || !a) return;
  if (!touch) return point(x, y);
  const k = SIGHT / F() * 1.35; aimX = Math.max(-9, Math.min(9, grab.ax + (x - grab.x) * k)); aimY = Math.max(-1, Math.min(11, grab.ay - (y - grab.y) * k));
}
// up(undefined) means a second finger landed: duck back without shooting.
function up(tap) { if (!grab || !a) return; grab = null; a.aim(aimX, aimY); if (tap === undefined) return a.hide(); if (a.loose()) { haptic(); lean = 1.15; } }

function update(dt) {
  if (!a || !ctx.on) return;
  if (hurt > 0) hurt -= dt;
  if (sheetOpen() && !done) return; // asking if you want to leave: hold everything
  if (count > 0) { count -= dt; if (count > 1.2) return; }
  a.aim(aimX, aimY);
  acc += Math.min(.1, dt); while (acc >= DT) { acc -= DT; a.step(); }
  if (!a.out) grab = a.over || !grab ? null : grab;
  lean += ((a.out ? 1 : 0) - lean) * Math.min(1, dt * 11);
  for (const s of a.sounds) sfx(s); a.sounds.length = 0;
  for (const e of a.ev) event(e); a.ev.length = 0;
  hud();
  const warn = a.mode === 'cart' && (a.bread.length || a.guards.some(g => !g.dead && g.tele > 0 && g.tele < .7));
  T_('bw-tip', warn ? (a.out ? 'Let go! Bread incoming!' : 'Stay down!') : a.out ? a.draw >= 1 ? 'Full draw. Let go!' : 'Drawing…' : 'Hold anywhere to draw');
  const tip = document.getElementById('bw-tip'); if (tip) tip.classList.toggle('warn', !!warn);
  if (a.over && !done) { done = true; setTimeout(results, 700); }
}
function event(e) {
  const at = () => [px(e.x, e.z), py(e.y, e.z) - 18];
  if (e.k === 'loot') floatText(...at(), `${icon('chest', 22)} +${e.n}${e.mul > 1 ? ` x${e.mul.toFixed(1)}` : ''}`, '#ffd04a');
  else if (e.k === 'crack') floatText(...at(), 'Once more!', '#fff');
  else if (e.k === 'bonk') floatText(...at(), 'Bonk!', '#ffe27a');
  else if (e.k === 'golden') { floatText(...at(), `${icon('gold', 22)} Golden goose!`, '#ffd04a'); haptic(2); }
  else if (e.k === 'goose') toast('A golden goose! Catch it if you can.');
  else if (e.k === 'score') { floatText(...at(), String(e.n), e.n >= 8 ? '#ffd04a' : '#fff'); if (e.n === 10) banner('Bullseye!'); }
  else if (e.k === 'miss') toast('Missed!');
  else if (e.k === 'ouch') { hurt = .6; shake(9); haptic(2); grab = null; banner('Bonked by bread!'); }
}

function results() {
  if (!a) return; const cart = ctx.mode === 'cart', st = a.stars, A = S.arch; let rw = null, gold = 0, rel = null, note = '', win = a.win, up = false, full = false;
  if (cart) {
    S.stats.carts = (S.stats.carts || 0) + (win ? 1 : 0);
    rw = ctx.group ? groupReward(ctx.group) : cartPay(ctx.level); const k = a.pct * (a.hearts <= 0 ? .5 : 1) * (1 + relics().loot); for (const r in rw) rw[r] = Math.round(rw[r] * k); const all = rw; rw = gain(rw); full = RES_KEYS.some(r => (rw[r] || 0) < all[r] - 1);
    gold = a.gold + (st === 3 ? 1 : 0); const first = !A.seen; if (win) A.seen = 1;
    if (win && (first || Math.random() < (st === 3 ? .25 : st === 2 ? .12 : .04) + a.gold * .3)) rel = findRelic(Math.min(1, ctx.level / 15));
    if (ctx.group) { if (win) { beat(ctx.group.id); S.stats.parties = (S.stats.parties || 0) + 1; } } else if (st >= 2) { A.cart++; up = true; }
    note = a.hearts <= 0 ? 'Too much bread! You dropped half of it on the way out.' : up ? `Next ambush is level ${A.cart}: more guards, faster carts.` : ctx.party ? (st ? 'The road is safer already.' : 'Lead the carts a little, and wait for the full draw.') : st ? 'Earn two rubber ducks to move up a level.' : 'Lead the carts a little, and wait for the full draw.';
  } else {
    A.best = Math.max(A.best || 0, a.score);
    if (win) { const big = ctx.level % 5 === 0; gold = big ? 5 : 2; if (big) rel = findRelic(Math.min(1, ctx.level / 25)); A.range++; up = true; S.stats.bow = (S.stats.bow || 0) + 1; note = 'First place! The crowd goes quackers.'; } else note = `You needed ${a.round.need}. ${a.rivals[0].name} takes it. Try again!`;
  }
  S.gold += gold; persist();
  const table = cart ? '' : `<div class="list">${[...a.rivals, { name: S.name || 'You', score: a.score, me: 1 }].sort((x, y) => y.score - x.score || (y.me || 0) - (x.me || 0)).map((r, i) => `<div class="ucard ${r.me ? 'claim' : ''}"><b class="sqn">${i + 1}</b><div>${r.me ? 'You' : r.name}</div><div class="r"><b>${r.score}</b></div></div>`).join('')}</div>`;
  const rows = [...(rw ? RES_KEYS.map(r => `<span>${icon(r, 26)} ${fmt(rw[r] || 0)}</span>`) : []), ...(gold ? [`<span>${icon('gold', 26)} ${gold}</span>`] : [])].join('');
  $('#bbar').className = 'hidden';
  openSheet(win ? cart ? 'Cart captured!' : 'You won the round!' : cart ? 'They rolled away' : 'So close', `<div class="bigstars">${[0, 1, 2].map(i => `<span class="${i < st ? 'on' : ''}">${icon('rduck', 54)}</span>`).join('')}</div>${cart ? `<p class="c">You knocked off <b>${Math.round(a.pct * 100)}%</b> of the loot with ${a.shots} arrows.</p>` : table}${rows ? `<div class="lootrow">${rows}</div>` : ''}${cheerRow(cheer('bow', win, { tried: a.shots > 4 }))}${rel ? relicRow(rel) : ''}<p class="sub c">${note}${full ? ' Some loot did not fit in your storage.' : ''}</p>`,
    [{ label: ctx.group ? 'World map' : 'Back to Yard', cls: cart ? 'main' : '', fn: leave }, ...(cart ? [] : [{ label: up ? `Round ${A.range}` : 'Try again', cls: 'main', fn: () => { closeSheet(); go('bow', { mode: 'range' }); } }])], { cls: 'results' + (win ? '' : ' lose') });
  if (win) sfx('cheer');
}

// ---- drawing ----
let back = null, backK = '';
const WATER = [19.4, 29.5]; // the pond behind the cart road, from the near bank to the far one, in metres
// Sky, hills, water, trees and the road are painted once per screen size.
function scenery() {
  const snow = !!HOL.snow, k = `${V.W}x${V.H}${V.dpr}${ctx.mode}${snow}`; if (k === backK) return back; backK = k;
  back = document.createElement('canvas'); back.width = V.W * V.dpr; back.height = V.H * V.dpr; const g = back.getContext('2d'); g.scale(V.dpr, V.dpr);
  const W = V.W, H = V.H, hy = HY(), f = F(), r = rnd(7), X = (x, z) => W / 2 + x / z * f, Y = (y, z) => hy - (y - EYE) / z * f, cart = ctx.mode === 'cart';
  const lin = (y0, y1, ...c) => { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
  g.fillStyle = snow ? lin(0, hy, '#4f8fd0', '#9cc4e8', '#f6e4d8') : lin(0, hy, '#3f97dc', '#86c8ec', '#fbeed0'); g.fillRect(0, 0, W, hy);
  // the sun sits upper left, where the light on everything comes from
  const sx = W * .2, sy = hy * .24; puff(g, sx, sy, hy * .42, '#ffe9b0', .42); puff(g, sx, sy, hy * .16, '#fff2c8', .6); g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(sx, sy, 24, 0, 7); g.fill();
  for (const [cx, cy, q] of [[.72, .2, 1.15], [.32, .5, .8], [1, .5, .95], [.02, .12, .7]]) for (const [c, o, a] of [['#7f9cc4', 9, .5], ['#e8eef8', 0, .75], ['#ffffff', -7, .85]]) for (let i = 0; i < 9; i++) { const t = (i - 4) / 4; puff(g, W * cx + t * 58 * q - o * .5, hy * cy + o * q - (1 - t * t) * 13 * q * (i % 2 ? 1.3 : .7), (17 + (1 - t * t) * 19) * q, c, a); }
  // hills fade into the haze
  for (const [c, h, n, o] of [[snow ? '#b8cce4' : '#a9cdd0', .25, 3.1, 0], [snow ? '#9db8d6' : '#86b99c', .17, 5.3, 1], [snow ? '#86a4c4' : '#679f74', .1, 8.1, 2]]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, hy + 4); for (let x = 0; x <= W; x += 4) g.lineTo(x, hy - hy * h * (.55 + .32 * Math.sin(x / W * n + n) + .08 * Math.sin(x * .07 + o) + .03 * Math.sin(x * .31))); g.lineTo(W, hy + 4); g.fill();
    g.fillStyle = lin(hy * (1 - h), hy, 'rgba(255,240,214,0)', 'rgba(255,240,214,.5)'); g.fillRect(0, hy * (1 - h), W, hy * h);
  }
  g.fillStyle = snow ? lin(hy, H, '#c4d6ec', '#e6eefa', '#b4c6e2') : lin(hy, H, '#8fbf62', '#63a63e', '#3a7a28'); g.fillRect(0, hy, W, H - hy);
  // the ground gets blotches of light and dark, longer the nearer they are
  for (let i = 0; i < 90; i++) { const z = 3.5 + r() * r() * 26, u = f / z; g.save(); g.translate(r() * W, Y(0, z)); g.scale(1, .13); puff(g, 0, 0, u * (.8 + r() * 1.6), snow ? (i % 3 ? '#ffffff' : '#8aa4d0') : i % 3 ? '#c8e86a' : '#1f5c22', .22); g.restore(); }
  const tuft = (x, y, q) => { g.lineWidth = Math.max(1, q * .12); for (let j = -2; j < 3; j++) { g.strokeStyle = snow ? '#a8946a' : j < 0 ? '#a8dc5a' : '#3f8a30'; g.beginPath(); g.moveTo(x + j * q * .12, y); g.quadraticCurveTo(x + j * q * .2, y - q * .5, x + j * q * .42, y - q * (1 - Math.abs(j) * .16)); g.stroke(); } };
  const tree = (x, z, k, v, kind = 'oak', shadow = 1) => { const u = f / z, h = 6.4 * u * k, bx = X(x, z), by = Y(0, z); if (shadow) { g.save(); g.translate(bx, by); g.transform(1, 0, 1.5, .16, 0, 0); puff(g, h * .12, h * .1, h * .36, '#14243c', .55); g.restore(); puff(g, bx, by, h * .07, '#0c1828', .5); } g.drawImage(treePic(kind, v, snow, false, z < 24 ? 5 : 2), bx - h * .4, by - h * .925, h * .8, h); };
  const line = []; for (let i = 0; i < 26; i++) line.push([-26 + i * 2.1 + r() * 1.2, 31 + r() * 9, .85 + r() * .4, i % 4, r() < .42 ? 'pine' : 'oak']); line.sort((p, q) => q[1] - p[1]); for (const t of line) tree(...t);
  g.fillStyle = lin(Y(5, 31), Y(0, 29), 'rgba(255,238,206,0)', `rgba(255,238,206,${snow ? .3 : .24})`); g.fillRect(0, Y(5, 31), W, Y(0, 29) - Y(5, 31));
  if (cart) {
    // the pond: a mirror of the far trees, cool and deep toward you
    const a0 = Y(0, WATER[1]), a1 = Y(0, WATER[0]); g.fillStyle = lin(a0, a1, snow ? '#a8c4e4' : '#9ad0d8', '#4a94c4', '#1f64a4'); g.fillRect(0, a0, W, a1 - a0);
    g.save(); g.beginPath(); g.rect(0, a0, W, a1 - a0); g.clip(); g.globalAlpha = .55; g.translate(0, a0 * 2); g.scale(1, -1); for (const t of line) tree(...t, 0); g.restore();
    g.fillStyle = lin(a0, a1, 'rgba(20,70,130,.05)', 'rgba(20,80,150,.6)'); g.fillRect(0, a0, W, a1 - a0);
    for (const [y, h] of [[a0, 3], [a1, 7]]) { g.fillStyle = snow ? '#f2f7ff' : '#c9a86a'; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 6) g.lineTo(x, y - h * .5 + Math.sin(x * .05 + y) * h * .3); for (let x = W; x >= 0; x -= 6) g.lineTo(x, y + h * .5 + Math.sin(x * .04) * h * .2); g.fill(); }
    // the road
    const y0 = Y(0, 15.5), y1 = Y(0, 10.4), e = (y, n) => { for (let x = n > 0 ? 0 : W; n > 0 ? x <= W : x >= 0; x += 5 * n) g.lineTo(x, y + Math.sin(x * .09 + y) * 1.6 + Math.sin(x * .031) * 2); };
    g.fillStyle = snow ? '#7f8aa8' : '#7a5a34'; g.beginPath(); e(y0 - 2, 1); e(y1 + 3, -1); g.fill(); g.fillStyle = snow ? lin(y0, y1, '#b8b4b4', '#c4b8aa', '#a89888') : lin(y0, y1, '#b48a54', '#d8b070', '#b08850'); g.beginPath(); e(y0 + 1.5, 1); e(y1 - 1, -1); g.fill();
    for (const z of [11.8, 13.6]) { g.fillStyle = 'rgba(60,34,16,.42)'; g.beginPath(); e(Y(0, z) - 2, 1); e(Y(0, z) + 2.5, -1); g.fill(); g.fillStyle = 'rgba(255,236,190,.4)'; g.beginPath(); e(Y(0, z) + 2.5, 1); e(Y(0, z) + 4, -1); g.fill(); }
    for (let i = 0; i < 46; i++) { const z = 10.8 + r() * 4.3, x = r() * W, q = (1.5 + r() * 3.5) * 13 / z; g.fillStyle = 'rgba(50,30,20,.4)'; g.beginPath(); g.ellipse(x + 1.5, Y(0, z) + 1, q, q * .5, 0, 0, 7); g.fill(); g.fillStyle = i % 2 ? '#c8b494' : '#a08a70'; g.beginPath(); g.ellipse(x, Y(0, z) - .5, q * .9, q * .5, 0, 0, 7); g.fill(); }
    tree(.4, 18.6, .8, 2); tree(-6.2, 17.5, .95, 1); tree(5.6, 17.8, 1, 3, 'pine');
  } else {
    // the shooting lane: mown grass in stripes
    const z = 5; for (let i = 0; i < 14; i++) { const a = z + (32 - z) * (i / 14) ** 1.8, b = z + (32 - z) * ((i + 1) / 14) ** 1.8, w = q => 1.6 + (q - z) / 27; g.fillStyle = snow ? i % 2 ? '#eef4fd' : '#d6e2f4' : i % 2 ? '#a6d868' : '#8cc650'; g.beginPath(); g.moveTo(X(-w(a), a), Y(0, a)); g.lineTo(X(w(a), a), Y(0, a)); g.lineTo(X(w(b), b), Y(0, b) - .5); g.lineTo(X(-w(b), b), Y(0, b) - .5); g.fill(); }
    // bunting and a crowd of ducks behind a rope
    for (const side of [-1, 1]) for (let i = 6; i >= 0; i--) { const z2 = 11 + i * 3, u = f / z2, bx = X(side * (3.6 + z2 * .05), z2), by = Y(0, z2), c = ['#e8402a', '#3a8ae0', '#ffd04a'][i % 3]; puff(g, bx + .1 * u, by, .3 * u, '#0c1828', .5); g.fillStyle = INK; g.fillRect(bx - .06 * u, by - 1.1 * u, .12 * u, 1.1 * u); g.fillStyle = '#a87a4a'; g.fillRect(bx - .045 * u, by - 1.08 * u, .05 * u, 1.06 * u); const q = g.createLinearGradient(bx, 0, bx + side * .7 * u, 0); q.addColorStop(0, mix(c, '#ffffff', .3)); q.addColorStop(.35, c); q.addColorStop(1, shade(c, -.25)); g.fillStyle = q; g.beginPath(); g.moveTo(bx, by - 1.1 * u); g.lineTo(bx + side * .7 * u, by - .9 * u); g.lineTo(bx, by - .65 * u); g.fill(); }
    tree(-7.4, 17.5, 1.05, 1); tree(8.2, 19, 1.1, 2);
  }
  for (let i = 0; i < 70; i++) { const z = 3.4 + r() * 6.6, x = r() * W; if (!cart && Math.abs(x - W / 2) < 2.2 / z * f) continue; tuft(x, Y(0, z), 34 / z * 1.7); }
  if (!snow) for (let i = 0; i < 40; i++) { const z = 3.6 + r() * 6.4, x = r() * W, q = 9 / z; g.fillStyle = ['#ffffff', '#ffd84a', '#ff9ac0'][i % 3]; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + Math.cos(j * 1.26) * q, Y(0, z) + Math.sin(j * 1.26) * q * .6, q * .7, 0, 7); g.fill(); } g.fillStyle = '#e88a1a'; g.beginPath(); g.arc(x, Y(0, z), q * .5, 0, 7); g.fill(); }
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .2; g.scale(.6, .3); g.fillStyle = g.createPattern(noise(256, 3), 'repeat'); g.fillRect(0, hy / .3, W / .6, (H - hy) / .3); g.restore();
  return back;
}
// Moving light on the pond.
function water(g) {
  const y0 = py(0, WATER[1]), y1 = py(0, WATER[0]), t = calm ? 0 : V.t; g.save(); g.beginPath(); g.rect(0, y0 + 2, V.W, y1 - y0 - 6); g.clip(); if (Glass.gear < 3) caustics(g, -10, y0, V.W + 20, y1 - y0, t, .3, 92, .24);
  for (let i = 0; i < 16; i++) { const x = (i * 97 + Math.sin(t * .4 + i) * 14) % V.W, y = y0 + 3 + (i * 37 % 100) / 100 * (y1 - y0 - 6), a = Math.max(0, Math.sin(t * 1.7 + i * 2.1)); g.fillStyle = `rgba(255,250,225,${a * .8})`; g.beginPath(); g.ellipse(x, y, 7 * a + 1, .9, 0, 0, 7); g.fill(); } g.restore();
}
const duckU = []; // pretend units so the normal duck art can be used
function duckAt(g, i, type, x, y, z, o = {}) { const u = duckU[i] || (duckU[i] = { side: 'duck', nobar: 1, ox: i * .37, hp: 1, max: 1, x: 0, y: 0 }); u.type = type; u.walk = o.walk || 0; u._f = o.face || 1; u.hit = 0; u.stun = 0; drawUnit(g, u, px(x, z), py(y, z), F() / z * (o.h || 1.35) / 30, null, V.t); }
function cartArt(g, c) {
  const u = F() / c.z, x = px(c.x, c.z), y = py(0, c.z), col = ['#c8432c', '#3a6ab0', '#7a4ab0'][c.col], r = (a1, b1, w, h, f, lw = 3) => { g.fillStyle = f; g.fillRect(x + a1 * u, y - (b1 + h) * u, w * u, h * u); if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.strokeRect(x + a1 * u, y - (b1 + h) * u, w * u, h * u); } };
  g.save(); g.translate(x + .35 * u, y + .03 * u); g.scale(1, .13); for (const q of [-1.3, 0, 1.3]) puff(g, q * u, 0, 1.7 * u, '#101a30', .5); g.restore();
  g.strokeStyle = INK; g.lineWidth = .16 * u; g.beginPath(); g.moveTo(x + c.dir * 1.9 * u, y - .7 * u); g.lineTo(x + c.dir * 2.7 * u, y - .6 * u); g.stroke();
  r(-1.9, .55, 3.8, .85, col); for (let i = 1; i < 6; i++) r(-1.9 + i * .63, .57, .05, .81, shade(col, -.3), 0); { const q = g.createLinearGradient(0, y - 1.4 * u, 0, y - .55 * u); q.addColorStop(0, 'rgba(255,240,200,.3)'); q.addColorStop(.4, 'rgba(255,240,200,0)'); q.addColorStop(1, 'rgba(16,10,50,.5)'); g.fillStyle = q; g.fillRect(x - 1.88 * u, y - 1.38 * u, 3.76 * u, .81 * u); } r(-1.98, 1.32, 3.96, .14, shade(col, .25), 2);
  if (c.i >= 1) r(1.7, 1.4, .1, .75, '#6a4426', 2);
  for (const w of [-1.15, 1.15]) { const wx = x + w * u, wy = y - .5 * u, R = .52 * u; g.beginPath(); g.arc(wx, wy, R, 0, 7); g.fillStyle = '#8a5a32'; g.fill(); g.lineWidth = .13 * u; g.strokeStyle = INK; g.stroke(); g.lineWidth = .07 * u; g.strokeStyle = '#e8c890'; g.beginPath(); for (let i = 0; i < 4; i++) { const q = c.x * 2 + i * Math.PI / 4; g.moveTo(wx - Math.cos(q) * R * .8, wy - Math.sin(q) * R * .8); g.lineTo(wx + Math.cos(q) * R * .8, wy + Math.sin(q) * R * .8); } g.stroke(); }
}
function lootArt(g, t) {
  const u = F() / t.z, x = px(t.x, t.z), y = py(t.y, t.z), r = t.r * u; g.lineWidth = 3; g.strokeStyle = INK;
  if (t.kind === 'sack') { g.beginPath(); g.ellipse(x, y + r * .15, r, r * .9, 0, 0, 7); g.fillStyle = '#d8b070'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - r * .4, y - r * 1.05); g.lineTo(x + r * .4, y - r * 1.05); g.lineTo(x + r * .22, y - r * .62); g.lineTo(x - r * .22, y - r * .62); g.closePath(); g.fillStyle = '#e8c890'; g.fill(); g.stroke(); puff(g, x - r * .35, y - r * .15, r * .5, '#fff4d0', .6); puff(g, x + r * .35, y + r * .45, r * .5, '#5a2c1c', .35); star(g, x, y + r * .15, r * .42, '#8a5a32'); }
  else if (t.kind === 'box') { g.fillStyle = t.hp > 1 ? '#a0582a' : '#7a3a1a'; g.fillRect(x - r, y - r * .8, r * 2, r * 1.7); g.strokeRect(x - r, y - r * .8, r * 2, r * 1.7); g.fillStyle = '#f2c03a'; g.fillRect(x - r, y - r * .15, r * 2, r * .22); g.fillRect(x - r * .25, y - r * .3, r * .5, r * .6); g.strokeRect(x - r * .25, y - r * .3, r * .5, r * .6); if (t.hp < 2) { g.beginPath(); g.moveTo(x - r * .7, y - r * .7); g.lineTo(x - r * .3, y - r * .3); g.lineTo(x - r * .6, y + r * .2); g.stroke(); } }
  else { glow(g, x, y, r * 3.4, '#ffb040', .65 + .12 * Math.sin(V.t * 5)); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#ffb03a'; g.fill(); g.stroke(); g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.fillStyle = '#fff4c0'; g.fill(); }
}
function plunger(g, x, y, s, ang, back) { // a flying or stuck plunger, s = screen px per metre
  g.save(); g.translate(x, y); g.rotate(ang); const L = back ? .9 * s : .75 * s; g.lineCap = 'round';
  g.lineWidth = Math.max(3, .13 * s); g.strokeStyle = INK; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L); g.stroke(); g.lineWidth = Math.max(1.5, .07 * s); g.strokeStyle = '#e8b860'; g.stroke();
  g.beginPath(); g.arc(0, 0, Math.max(2.5, .17 * s), Math.PI, 0); g.closePath(); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = Math.max(1, .04 * s); g.strokeStyle = INK; g.stroke(); g.restore(); g.lineCap = 'butt';
}
function boardArt(g) {
  const b = a.board, u = F() / b.z, x = px(b.x, b.z), y = py(b.y, b.z), r = b.r * u, gy = py(0, b.z);
  if (a.round.slide) { g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(px(-a.round.slide - 1, b.z), gy); g.lineTo(px(a.round.slide + 1, b.z), gy); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = .2 * u; g.beginPath(); g.moveTo(x - r * .5, y); g.lineTo(x - r * .8, gy); g.moveTo(x + r * .5, y); g.lineTo(x + r * .8, gy); g.stroke(); g.strokeStyle = '#8a5a32'; g.lineWidth = .11 * u; g.stroke();
  g.save(); g.translate(x + r * .35, gy); g.scale(1, .16); puff(g, 0, 0, r * 1.5, '#101a30', .65); g.restore();
  for (const [k, c] of [[1.08, INK], [1, '#f4ece0'], [.8, '#2a2a30'], [.58, '#3a8ae0'], [.36, '#e8402a'], [.16, '#ffd04a']]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fillStyle = c; g.fill(); }
  // rounded by the light: warm upper left, cool lower right, a thin sky edge, and straw rings pressed in
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.strokeStyle = 'rgba(40,20,20,.12)'; g.lineWidth = Math.max(1, r * .012); for (let i = 1; i < 14; i++) { g.beginPath(); g.arc(x, y, r * i / 14, 0, 7); g.stroke(); }
  puff(g, x - r * .45, y - r * .5, r * 1.1, '#fff6dc', .5); puff(g, x + r * .75, y + r * .8, r * 1.15, '#1a1450', .5); g.strokeStyle = 'rgba(170,220,255,.55)'; g.lineWidth = r * .07; g.beginPath(); g.arc(x, y, r * .97, -.1, 1.7); g.stroke(); g.restore();
}
// Three rows of leaves, each painted once. The top edge lets the sun through, so it glows yellow green.
function leaves(q, w, h) {
  const snow = !!HOL.snow; return once(`bush${q}${w | 0}${h | 0}${snow}`, (w + 80) * 2, h * 2, g => {
    g.scale(2, 2); const R = rnd(31 + q * 17), n = 11, st = (w + 80) / n, C = [['#0f3018', '#1c5226', '#3a8a34', '#a8d850'], ['#134020', '#23662c', '#48a03a', '#b8e45c'], ['#0e3218', '#1a5024', '#327a30', '#6cb040']][q], top = [];
    for (let i = -1; i <= n + 1; i++) top.push([(i + (q % 2) * .5) * st, 46 + Math.sin(i * 2.3 + q) * 13, st * (.62 + R() * .2)]);
    g.fillStyle = C[0]; g.beginPath(); for (const [x, y, r] of top) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.rect(0, 52, w + 80, h); g.fill(); g.globalCompositeOperation = 'source-atop';
    const leaf = (x, y, r, a, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * .55, a, 0, 7); g.fill(); };
    for (const [x0, y0, r0] of top) for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r0 * 1.02, x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d, lit = (-(x - x0) * .5 - (y - y0)) / r0 + R() * .5; leaf(x, y, 5 + R() * 5, R() * 3, lit > .95 ? C[3] : lit > .45 ? C[2] : lit > -.1 ? C[1] : C[0]); }
    for (let i = 0; i < 260; i++) { const x = R() * (w + 80), y = 70 + R() * (h - 70), k = 1 - (y - 70) / (h - 70), t = R(); if (t > k * .95) continue; leaf(x, y, 6 + R() * 6, R() * 3, t < .16 * k ? C[2] : C[1]); }
    if (snow) for (const [x, y, r] of top) for (let i = 0; i < 8; i++) { const a = (i - 3.5) / 7; g.fillStyle = i % 3 ? '#ffffff' : '#c8daf2'; g.beginPath(); g.ellipse(x + a * r * 1.5, y - r * (.92 - a * a * 1.3), r * .24, r * .13, a, 0, 7); g.fill(); }
    for (let i = 0; i < 9; i++) { const x = (i + .3 + R() * .5) * (w + 80) / 9, y = 74 + R() * Math.min(120, h * .4), r = 5.5; g.fillStyle = 'rgba(10,8,30,.5)'; g.beginPath(); g.arc(x + 2, y + 3, r, 0, 7); g.fill(); g.fillStyle = '#c0203a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#ff6a6a'; g.beginPath(); g.arc(x - 1.2, y - 1.3, r * .62, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 2, y - 2.3, 1.3, 0, 7); g.fill(); }
    const k = g.createLinearGradient(0, 60, 0, h); k.addColorStop(0, 'rgba(6,16,30,0)'); k.addColorStop(1, 'rgba(6,16,30,.7)'); g.fillStyle = k; g.fillRect(0, 60, w + 80, h); g.globalCompositeOperation = 'source-over';
  });
}
function bushArt(g) { // what you hide behind: rises when you duck down
  const W = V.W, H = V.H, top = H - H * (.36 - .2 * Math.min(1, lean)), t = calm ? 0 : V.t, h = H * .42 + 60;
  { const k = g.createLinearGradient(0, top - 60, 0, top + 20); k.addColorStop(0, 'rgba(8,20,30,0)'); k.addColorStop(1, 'rgba(8,20,30,.4)'); g.fillStyle = k; g.fillRect(0, top - 60, W, 100); }
  for (let q = 0; q < 3; q++) g.drawImage(leaves(q, W, h), -40 + Math.sin(t * (1.1 + q * .25) + q * 2) * (3 + q * 2), top - 14 + q * 46 + Math.sin(t * 1.5 + q) * 2, W + 80, h);
}
function bowArt(g) { // your bow, held up in front of you
  if (lean < .05) return; const k = Math.min(1, lean), W = V.W, H = V.H, d = a.out ? a.draw : 0, s = Math.min(W, H) * .36, sh = a.out && a.draw >= 1 ? Math.sin(V.t * 40) * .8 : 0;
  const tx = px(aimX, SIGHT), ty = py(aimY, SIGHT), x = W / 2 + (tx - W / 2) * .35 + s * .3 + sh, y = H * (1.5 - .62 * k) + (ty - HY()) * .18;
  g.save(); g.translate(x, y); const ang = Math.atan2(ty - y, tx - x) + Math.PI / 2; g.rotate(ang); g.lineCap = 'round';
  // limbs run left to right, string behind (toward you)
  const bend = s * (.1 + d * .08), span = s * (.62 - d * .06), pull = s * .46 * d; g.beginPath(); g.moveTo(-span, bend * 1.6); g.quadraticCurveTo(-span * .45, -bend, 0, 0); g.quadraticCurveTo(span * .45, -bend, span, bend * 1.6); g.lineWidth = s * .09; g.strokeStyle = INK; g.stroke(); g.lineWidth = s * .055; g.strokeStyle = '#c88a50'; g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = '#f4ece0'; g.beginPath(); g.moveTo(-span, bend * 1.6); g.lineTo(0, bend * 1.6 + pull); g.lineTo(span, bend * 1.6); g.stroke();
  if (a.left || a.out) { const b0 = bend * 1.6 + pull; g.lineWidth = s * .06; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, b0); g.lineTo(0, b0 - s * .98); g.stroke(); g.lineWidth = s * .034; g.strokeStyle = '#e8b860'; g.stroke(); g.beginPath(); g.arc(0, b0 - s * .98, s * .09, Math.PI, 0); g.closePath(); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
  for (const [hx, hy] of [[0, s * .06], [s * .03, bend * 1.6 + pull + s * .05]]) { g.beginPath(); g.arc(hx, hy, s * .085, 0, 7); g.fillStyle = '#eba57c'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
  g.restore(); g.lineCap = 'butt';
}
function draw() {
  const g = V.g; g.drawImage(scenery(), 0, 0, V.W, V.H); if (!a) return;
  if (a.mode === 'cart') water(g);
  const cart = a.mode === 'cart', arrow = q => { const s = F() / Math.max(1.2, q.z); plunger(g, px(q.x, q.z), py(q.y, q.z), s, q.stuck ? .25 : 0, !q.stuck); };
  if (cart) {
    if (!a.goose.dead) { const o = a.goose, u = duckU[30] || (duckU[30] = { side: 'duck', type: 'waddler', nobar: 1, ox: .3, hp: 1, max: 1, x: 0, y: 0, fly: 1, pal: 1, hit: 0, stun: 0 }), s = F() / o.z; u._f = o.dir; const k = s * 1.7 / 30; drawUnit(g, u, px(o.x, o.z), py(o.y, o.z) + 34 * k, k, null, V.t); for (let i = 0; i < 3; i++) star(g, px(o.x, o.z) + Math.cos(V.t * 4 + i * 2.1) * s * .9, py(o.y, o.z) + Math.sin(V.t * 5 + i * 2.1) * s * .6, s * .14, '#fff4a0'); }
    const gd = (q, i) => { if (q.dead || Math.abs(q.x) > 11) return; const tl = q.tele > 0; duckAt(g, i, q.type, q.x, 0, q.z, { walk: q.x * 4, face: tl ? (q.x > 0 ? -1 : 1) : q.c.dir, h: 1.5 }); if (tl) { const s = F() / q.z, x = px(q.x, q.z), y = py(2.3, q.z), n = .8 + .2 * Math.sin(V.t * 18); g.beginPath(); g.arc(x, y, .34 * s * n, 0, 7); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - .05 * s, y - .2 * s, .1 * s, .24 * s); g.fillRect(x - .05 * s, y + .09 * s, .1 * s, .1 * s); } };
    a.guards.forEach((q, i) => { if (q.z > 12.5) gd(q, i); });
    for (const c of a.carts) { if (Math.abs(c.x) > 12) continue; duckAt(g, 10 + c.i, 'knight', c.x + c.dir * 3.3, 0, c.z, { walk: c.x * 5, face: c.dir, h: 1.3 }); for (const t of a.targets) if (t.c === c && !t.dead) lootArt(g, t); cartArt(g, c); }
    a.guards.forEach((q, i) => { if (q.z <= 12.5) gd(q, i); });
  } else {
    for (let i = 0; i < 6; i++) duckAt(g, 20 + i, ['waddler', 'honker', 'drake'][i % 3], (i % 2 ? 1 : -1) * (4.1 + i * .35), Math.max(0, Math.sin(V.t * 5 + i * 2)) * .12, 14 + i * 1.6, { face: i % 2 ? -1 : 1, h: 1.2 });
    boardArt(g);
    if (a.wind) { const z = 12, s = F() / z, x = px(-2.6, z), y = py(3, z), L = Math.sign(a.wind) * (.35 + Math.abs(a.wind) * .35) * s, w = Math.sin(V.t * 7) * .06 * s; g.fillStyle = INK; g.fillRect(x - 2, y, 4, 3 * s); g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + .1 * s + w); g.lineTo(x + L, y + .26 * s + w); g.lineTo(x, y + .4 * s); g.closePath(); g.fillStyle = '#ff7a1a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); }
  }
  for (const q of a.arrows) arrow(q);
  for (const f of a.fx) { const p = 1 - f.ttl / f.max, s = F() / f.z, x = px(f.x, f.z), y = py(f.y, f.z); g.globalAlpha = 1 - p; for (let i = 0; i < 8; i++) { const q = i * .785; g.fillStyle = f.c || '#e8dcc0'; g.beginPath(); g.arc(x + Math.cos(q) * p * .9 * s, y + Math.sin(q) * p * .9 * s, (f.c ? .13 : .08) * s * (1 - p * .6), 0, 7); g.fill(); } g.globalAlpha = 1; }
  air(g, V.W, V.H, V.t, { snow: !!HOL.snow, sun: .4, corner: .3, fog: .12, relief: .25 });
  // the sight: a ring that closes as you draw, and a dot where the plunger will really go
  if (a.out) {
    const x = px(aimX, SIGHT), y = py(aimY, SIGHT), z = a.mode === 'cart' ? 12 : a.board.z, [hx, hy] = (() => { const w = a.wind; a.wind = 0; a.aim(aimX, aimY); const p = a.path(z); a.wind = w; return p; })(), R = 34 - 18 * a.draw, on = a.draw >= 1;
    g.lineWidth = 5; g.strokeStyle = 'rgba(32,20,12,.6)'; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.lineWidth = 2.5; g.strokeStyle = on ? '#ffd04a' : '#fff'; g.stroke();
    if (a.draw >= .25) { g.beginPath(); g.arc(px(hx, z), py(hy, z), 4.5, 0, 7); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
  }
  bushArt(g); bowArt(g);
  for (const b of a.bread) { const s = F() / Math.max(.8, b.z), x = px(b.x, b.z), y = py(b.y, b.z); g.save(); g.translate(x, y); g.rotate(b.t * 9); g.beginPath(); g.ellipse(0, 0, .3 * s, .19 * s, 0, 0, 7); g.fillStyle = '#d8a058'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#f2d8a0'; g.fillRect(-.16 * s, -.05 * s, .32 * s, .06 * s); g.restore(); }
  if (hurt > 0) { g.fillStyle = `rgba(232,64,42,${hurt * .5})`; g.fillRect(0, 0, V.W, V.H); }
}
