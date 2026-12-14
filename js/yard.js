// Your Yard: build, upgrade, move, collect, clear and train.
import { GRID, B, U, UNIT_ORDER, BUILDERS, SHOP_TABS, cost, buildTime, RES } from './data.js';
import { S, persist, hallLv, lvOf, countOf, limitOf, roomOf, crewUsed, busy, startUpgrade, rush, rushCost, train, collect, placeNew, bonus, clearDeco, isDeco, afford } from './save.js';
import { V, T, HW, drawGround, drawScene, fitYard, tileScreen, toWorld, bar, label, pickAt } from './view.js';
import { openSheet, closeSheet, toast, floatText, flyTo, costHtml, fmt, time, $ } from './ui.js';
import { icon, iconCanvas, buildingCard, unitCard, buildingSprite, drawUnit } from './art.js';
import { sfx } from './audio.js';
import { tut, tutNote } from './tut.js';

let place = null; // { t, x, y, id (when moving), grab }
let selId = null, go = null, tab = 'res', walkers = [], pops = new Map();
export const yard = { enter, exit, draw, update, tap, down, move, up, refresh };

function enter(nav) {
  go = nav; place = null; selId = null; fitYard(); corner(); selbar(); makeWalkers();
}
function exit() { place = null; selId = null; $('#placebar').classList.add('hidden'); $('#selbar').classList.add('hidden'); }
function refresh() { corner(); selbar(); }

const occ = () => { const o = new Int32Array(GRID * GRID).fill(-1); S.yard.forEach((e, n) => { const s = B[e.t].size; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) o[(e.y + j) * GRID + e.x + i] = n; }); return o; };
function fits(t, x, y, ignore) {
  const s = B[t].size;
  if (x < 1 || y < 1 || x + s > GRID - 1 || y + s > GRID - 1) return false;
  for (const e of S.yard) {
    if (e.id === ignore) continue;
    const es = B[e.t].size;
    if (x < e.x + es && x + s > e.x && y < e.y + es && y + s > e.y) return false;
  }
  return true;
}
const sel = () => S.yard.find(e => e.id === selId);

// ---- corner buttons ----
export function corner() {
  const due = Date.now() >= S.nextRaid && S.tut >= 99;
  const n = S.yard.filter(e => B[e.t].kind === 'prod' && !e.fresh && (e.buf || 0) >= B[e.t].buf(e.lv) * .9).length;
  $('#bar').innerHTML = `<button class="rb raid t" data-y="map">${icon('sword', 40)}Raid</button>
    <button class="rb duck t ${due ? 'alert' : ''}" data-y="duck">${icon('duck', 24)}${due ? 'Ducks!' : S.tut >= 99 ? time((S.nextRaid - Date.now()) / 1000) : 'Calm'}</button>
    <button class="rb crew t" data-y="crew">${icon('crew', 28)}Crew${S.queue.length ? `<span class="n">${S.queue.length}</span>` : ''}</button>
    <button class="rb shop t" data-y="build">${icon('build', 36)}Shop${n ? `<span class="n">${n}</span>` : ''}</button>
    <button class="rb menu t" data-y="menu" aria-label="Menu">${icon('gear', 24)}</button>`;
  $('#bar').classList.toggle('hidden', !!place || !!selId);
}
export function onBar(a) {
  if (a === 'build') { tutNote('shop'); return shop(); }
  if (a === 'crew') { tutNote('crew'); return crewMenu(); }
  if (a === 'map') {
    if (!lvOf('maptable')) return toast('Build a Map Table first.');
    tutNote('map'); return go('map');
  }
  if (a === 'duck') {
    if (S.tut < 99) return toast('The ducks are still regrouping. Finish Queen L\'s tips first.');
    if (Date.now() < S.nextRaid) return openSheet('Duck raid', `<p>The ducks are regrouping. Their next raid comes in about <b>${time((S.nextRaid - Date.now()) / 1000)}</b>.</p><p>When they show up you watch your defenses fight. Every duck bonked pays out, and keeping them out earns a Golden Duck.</p>`);
    return go('defend');
  }
  if (a === 'menu') return go('menu');
}

// ---- the action bar for the selected building ----
export function selbar() {
  const e = sel(), el = $('#selbar');
  if (!e || place) { el.classList.add('hidden'); return; }
  const d = B[e.t], btn = (a, ic, txt, cls = '') => `<button class="t ${cls}" data-s="${a}">${ic}${txt}</button>`, out = [];
  if (isDeco(e)) {
    out.push(btn('info', icon('info', 26), 'Info'));
    out.push(btn('clear', icon('axe', 26), `<small>${costHtml(d.clear)}</small>`, afford(d.clear) ? 'up' : 'off'));
  } else {
    out.push(btn('info', icon('info', 26), 'Info'));
    if (e.up) { const c = rushCost(e); out.push(btn('finish', icon(c ? 'gold' : 'clock', 26), c ? `<small>Finish ${c}</small>` : 'Free!', c ? 'gold' : 'free')); }
    else if (e.lv < d.max) {
      const nx = e.lv + 1, lock = e.t !== 'hall' && nx > hallLv();
      out.push(btn('up', icon('up', 26), lock ? '<small>Hall ' + nx + '</small>' : `<small>${costHtml(cost(e.t, nx))}</small>`, lock || !afford(cost(e.t, nx)) ? 'up off' : 'up'));
    }
    if (d.kind === 'prod' && !e.fresh) out.push(btn('collect', icon(d.res, 26), fmt(e.buf || 0)));
    if (e.t === 'lawn' && !e.fresh) out.push(btn('train', icon('crew', 26), 'Train'));
    if (e.t === 'maptable' && !e.fresh) out.push(btn('raid', icon('map', 26), 'Sprawl'));
    out.push(btn('move', icon('move', 26), 'Move'));
  }
  el.innerHTML = `<div class="ttl t">${d.name}${isDeco(e) ? '' : ' · level ' + e.lv}</div>` + out.join('');
  el.classList.remove('hidden');
  $('#bar').classList.add('hidden');
}
export function onSel(a) {
  const e = sel(); if (!e) return;
  sfx('tap');
  if (a === 'info') return info(e);
  if (a === 'up') return upgradeSheet(e);
  if (a === 'finish') { if (rush(e)) { sfx('build'); pop(e); persist(); toast(B[e.t].name + ' is done.'); tutNote('finish'); selbar(); } else toast('Not enough Golden Ducks.'); return; }
  if (a === 'collect') return doCollect(e);
  if (a === 'train') return crewMenu();
  if (a === 'raid') { tutNote('map'); return go('map'); }
  if (a === 'move') { const t = e.t, id = e.id; selId = null; return startPlace(t, id); }
  if (a === 'clear') {
    const [sx, sy] = top(e), r = clearDeco(e);
    if (!r) return toast('Not enough Snacks to clear it.');
    sfx('clear'); selId = null; selbar(); corner();
    let txt = Object.entries(r.got).filter(([, v]) => v > 0).map(([k, v]) => `${icon(k)}+${v}`).join(' ');
    if (r.gold) { txt += ` ${icon('gold')}+${r.gold}`; flyTo(sx, sy, 'gold', '#res-gold', 3); sfx('coins'); }
    if (txt) floatText(sx, sy, txt);
    persist();
  }
}

function pop(e) { pops.set(e.id, .5); }
function top(e) { const s = B[e.t].size, [x, y] = tileScreen(e.x + s / 2, e.y + s / 2); return [x, y - buildingSprite(e.t, e.lv).ay * V.cam.z * .5]; }

function doCollect(e) {
  const d = B[e.t], got = collect(e), [sx, sy] = top(e);
  if (got > 0) { sfx('coin'); floatText(sx, sy - 20, `${icon(d.res)}+${got}`, RES[d.res].color); flyTo(sx, sy, d.res, '#res-' + d.res, Math.min(7, 2 + got / 60 | 0)); pop(e); persist(); tutNote('collect'); selbar(); corner(); return true; }
  toast((e.buf || 0) < 1 ? 'Nothing to collect yet.' : 'Your storage is full. Build or upgrade a Storage Shed.');
  return false;
}

// ---- shop ----
function shop() {
  closeSheet();
  if (tut().shopTab) tab = tut().shopTab;
  const h = hallLv(), list = SHOP_TABS[tab].list, glow = tut().glow;
  const tabs = Object.entries(SHOP_TABS).map(([k, v]) => `<button data-a="p:tab:${k}" class="${tab === k ? 'on' : ''}">${v.name}</button>`).join('');
  const cards = list.map(t => {
    const n = countOf(t), lim = limitOf(t), c = cost(t, 1), next = (B[t].limit || []).findIndex(v => v > n), bt = buildTime(t, 1);
    const why = n >= lim ? (next >= 0 ? `Needs Rage Hall ${next + 1}` : 'All built') : '';
    return `<button class="bcard ${why ? 'off' : ''} ${glow === 'p:' + t ? 'tutglow' : ''}" data-a="p:${t}"><span class="cnt">${n}/${lim}</span>
      <img src="${buildingCard(t)}" width="64" height="64" alt=""><b>${B[t].name}</b>
      <div>${why ? `<small>${why}</small>` : costHtml(c)}</div>${!why && bt ? `<div class="tm">${icon('clock', 12)} ${time(bt)}</div>` : ''}</button>`;
  }).join('');
  openSheet('Shop', `<div class="tabs">${tabs}</div><p class="sub">${BUILDERS - busy()} of ${BUILDERS} builders free · Rage Hall level ${h}</p><div class="grid">${cards}</div>`, [], { wide: true });
  pickFn = t => {
    if (t.startsWith('tab:')) { tab = t.slice(4); return shop(); }
    if (countOf(t) >= limitOf(t)) return toast('Upgrade your Rage Hall to build more.');
    if (!afford(cost(t, 1))) return toast('Not enough resources.');
    if (buildTime(t, 1) && busy() >= BUILDERS) return toast('Both builders are busy. Finish a build first.');
    closeSheet(); tutNote('pick:' + t); startPlace(t);
  };
}
let pickFn = null;
export const yardPick = v => pickFn && pickFn(v);

// ---- placing and moving ----
function startPlace(t, id) {
  const s = B[t].size, [wx, wy] = toWorld(V.W / 2, V.H / 2);
  const cx = Math.round(wx / T - s / 2), cy = Math.round(wy / T - s / 2);
  let best = null;
  for (let r = 0; r < GRID && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    if (fits(t, cx + dx, cy + dy, id)) { best = [cx + dx, cy + dy]; break; }
  }
  if (!best) return toast('No room left in the Yard. Clear some rocks or trees.');
  place = { t, x: best[0], y: best[1], id };
  $('#placebar').innerHTML = `<button class="no t" data-pl="no" aria-label="Cancel">✕</button><button class="ok t" data-pl="ok" aria-label="${id ? 'Move here' : 'Place'}">✓</button>`;
  $('#placebar').classList.remove('hidden'); $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden');
}
export function onPlace(a) {
  if (!place) return;
  if (a === 'no') { place = null; $('#placebar').classList.add('hidden'); corner(); return; }
  if (!fits(place.t, place.x, place.y, place.id)) { sfx('crack'); return toast('It does not fit there.'); }
  if (place.id) { const e = S.yard.find(e => e.id === place.id); e.x = place.x; e.y = place.y; sfx('thud'); pop(e); place = null; $('#placebar').classList.add('hidden'); corner(); persist(); makeWalkers(); return; }
  const t = place.t, e = placeNew(t, place.x, place.y);
  if (!e) { toast('Can not build that right now.'); return; }
  sfx('thud'); pop(e); persist(); tutNote('placed:' + t); makeWalkers();
  if (t === 'fence' && countOf('fence') < limitOf('fence') && afford(cost('fence', 1))) {
    // keep placing fences: hop to the next free tile along the line
    const nx = place.x + (place.dx || 1), ny = place.y + (place.dy || 0);
    if (fits('fence', nx, ny)) { place.x = nx; place.y = ny; } else { place = null; startPlace('fence'); }
    return;
  }
  place = null; $('#placebar').classList.add('hidden'); selId = e.id; selbar();
}

function down(wx, wy, px, py) {
  if (!place) return false;
  const tx = wx / T, ty = wy / T, s = B[place.t].size;
  if (tx >= place.x - .7 && ty >= place.y - .7 && tx < place.x + s + .7 && ty < place.y + s + .7) { place.grab = [tx - place.x, ty - place.y]; return true; }
  return false;
}
function move(wx, wy) {
  if (!place || !place.grab) return;
  const s = B[place.t].size;
  const nx = Math.max(1, Math.min(GRID - 1 - s, Math.round(wx / T - place.grab[0]))), ny = Math.max(1, Math.min(GRID - 1 - s, Math.round(wy / T - place.grab[1])));
  if (nx !== place.x || ny !== place.y) { place.dx = Math.sign(nx - place.x); place.dy = Math.sign(ny - place.y); if (place.dx && place.dy) place.dy = 0; place.x = nx; place.y = ny; }
}
function up() { if (place) place.grab = null; }

function tap(wx, wy, px, py) {
  if (place) {
    const s = B[place.t].size;
    place.x = Math.max(1, Math.min(GRID - 1 - s, Math.floor(wx / T) - Math.floor(s / 2))); place.y = Math.max(1, Math.min(GRID - 1 - s, Math.floor(wy / T) - Math.floor(s / 2)));
    return;
  }
  const e = px === undefined ? S.yard.find(e => { const s = B[e.t].size, x = wx / T, y = wy / T; return x >= e.x && y >= e.y && x < e.x + s && y < e.y + s; }) : pickAt(S.yard, px, py);
  if (!e) { if (selId) { selId = null; selbar(); corner(); } return; }
  if (B[e.t].kind === 'prod' && !e.fresh && (e.buf || 0) >= Math.min(30, B[e.t].buf(e.lv) * .1) && selId !== e.id) { if (doCollect(e)) return; }
  sfx('tap'); selId = e.id; pop(e); selbar();
  if (e.t === 'hall') tutNote('tap:hall');
}

// ---- sheets ----
function stats(e, lv) {
  const d = B[e.t], out = [['Health', fmt(d.hp(lv))]];
  if (d.kind === 'prod') out.push(['Makes', `${(d.rate(lv) * 60 * (1 + bonus().prod)).toFixed(0)} ${RES[d.res].name} a minute`], ['Holds', fmt(d.buf(lv))]);
  if (d.def) out.push(['Damage', `${(d.def.dmg(lv) / d.def.rate).toFixed(0)} a second`], ['Range', `${d.def.range} tiles${d.def.air ? '' : ', ground only'}`]);
  if (d.cap) out.push(['Stores', '+' + fmt(d.cap(lv)) + ' of each']);
  if (d.room) out.push(['Crew room', '+' + d.room(lv)]);
  if (e.t === 'hall') out.push(['Stores', fmt(800 + 700 * lv) + ' of each']);
  if (e.t === 'lawn') out.push(['Crew bonus', `+${(lv - 1) * 12}% health and damage`]);
  return out;
}
function statRows(e, lv, nx) {
  const a = stats(e, lv), b = nx ? stats(e, nx) : null;
  return a.map(([k, v], i) => `<div class="stat"><span>${k}</span><b>${v}${b && b[i][1] !== v ? ` <span class="nx">→ ${b[i][1]}</span>` : ''}</b></div>`).join('');
}
function info(e) {
  const d = B[e.t];
  if (isDeco(e)) return openSheet(d.name, `<div class="row"><img src="${buildingCard(e.t)}" width="64" height="64" alt=""><p>${d.desc}</p></div><p>Clearing costs ${costHtml(d.clear)}${d.back ? ' and gives back ' + costHtml(d.back, { planks: 1e9, snacks: 1e9 }) : ''}. Sometimes you find a Golden Duck.</p>`);
  let body = `<div class="row"><img src="${buildingCard(e.t, e.lv)}" width="72" height="72" alt=""><div><b>Level ${e.lv}</b> of ${d.max}<br><small>${d.desc}</small></div></div>${statRows(e, e.lv)}`;
  if (e.up) body += `<p class="hl">${e.fresh ? 'Building' : 'Upgrading to level ' + e.up.to}: ${time((e.up.end - Date.now()) / 1000)} left.</p>`;
  openSheet(d.name, body);
}
function upgradeSheet(e) {
  const d = B[e.t], nx = e.lv + 1;
  if (nx > d.max) return toast('Already max level.');
  if (e.t !== 'hall' && nx > hallLv()) return openSheet('Upgrade ' + d.name, `<p>Upgrade your Rage Hall to level ${nx} first. The Hall's level caps everything else.</p>`, [{ label: 'Show me the Hall', fn: () => { closeSheet(); const h = S.yard.find(x => x.t === 'hall'); selId = h.id; selbar(); } }]);
  if (e.up) return info(e);
  const c = cost(e.t, nx), bt = buildTime(e.t, nx);
  const body = `<div class="row"><img src="${buildingCard(e.t, nx)}" width="72" height="72" alt=""><div><b>Level ${e.lv} → ${nx}</b><br><small>${e.t === 'hall' ? 'Unlocks more buildings and higher levels for everything.' : d.desc}</small></div></div>${statRows(e, e.lv, nx)}
    <p class="c">${costHtml(c)} ${bt ? `· ${icon('clock')} ${time(bt)}` : ''}</p>${busy() >= BUILDERS && bt ? '<p class="sub c">Both builders are busy.</p>' : ''}`;
  openSheet('Upgrade ' + d.name, body, [{ label: 'Upgrade', cls: 'main', off: !afford(c) || (busy() >= BUILDERS && bt > 0), fn: () => {
    if (startUpgrade(e)) { sfx('build'); pop(e); persist(); closeSheet(); tutNote('up:' + e.t); selbar(); corner(); } else toast('Not enough resources.');
  } }]);
}

export function crewMenu() {
  const lawn = lvOf('lawn'), used = crewUsed(), room = roomOf(), glow = tut().glow;
  const rows = UNIT_ORDER.map(k => {
    const u = U[k], locked = lawn < u.lawn;
    return `<button class="ucard ${locked ? 'off' : ''} ${glow === 'p:' + k ? 'tutglow' : ''}" data-a="p:${k}"><img src="${unitCard(k, 48)}" width="48" height="48" alt="">
      <div><b>${u.name}</b> <span class="have">${S.crew[k] || 0}</span><br><small>${locked ? 'Training Lawn level ' + u.lawn + ' unlocks' : u.desc}</small></div>
      <div class="r">${locked ? '' : costHtml({ snacks: u.cost }) + `<br><small>${icon('crew', 12)} ${u.house} · ${u.time}s</small>`}</div></button>`;
  }).join('');
  const q = S.queue.length ? `<div class="queue">${S.queue.slice(0, 12).map(q => `<span><img src="${unitCard(q.u, 28)}" width="28" height="28" alt=""></span>`).join('')}${S.queue.length > 12 ? `<b>+${S.queue.length - 12}</b>` : ''}</div><p class="sub">All trained in ${time((S.queue[S.queue.length - 1].end - Date.now()) / 1000)}</p>` : '';
  openSheet('Crew', `<div class="meter"><i style="width:${Math.min(100, used / room * 100)}%"></i></div><p class="sub">Room ${used}/${room}. Tap to train. Crew that make it home come back; bonked crew are gone.</p>${q}<div class="list">${rows}</div>`, [], { wide: true });
  pickFn = k => {
    if (lawn < U[k].lawn) return toast('Upgrade the Training Lawn to unlock them.');
    if (crewUsed() + U[k].house > roomOf()) return toast('No room. Build or upgrade a Bunkhouse.');
    if (!train(k)) return toast('Not enough Snacks.');
    sfx('pop'); persist(); tutNote('train'); crewMenu(); corner();
  };
}

// ---- crew wandering around the Yard ----
function makeWalkers() {
  const homes = S.yard.filter(e => (e.t === 'lawn' || e.t === 'bunk') && !e.fresh);
  walkers = [];
  if (!homes.length) return;
  const kinds = UNIT_ORDER.flatMap(k => Array(Math.min(4, S.crew[k] || 0)).fill(k)).slice(0, 10);
  kinds.forEach((type, i) => {
    const h = homes[i % homes.length], s = B[h.t].size;
    walkers.push({ type, side: 'crew', home: h, x: h.x + s + .3, y: h.y + (i % s) + .5, tx: 0, ty: 0, wait: Math.random() * 3, walk: 0, hit: 0, hp: 1, max: 1, ox: i, fly: !!U[type].fly });
  });
}
function update(dt) {
  for (const [k, v] of pops) { if (v - dt <= 0) pops.delete(k); else pops.set(k, v - dt); }
  if (!walkers.length) return;
  const o = occ();
  for (const w of walkers) {
    if (w.wait > 0) { w.wait -= dt; continue; }
    const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy);
    if (d < .1 || !w.tx) {
      const h = w.home, s = B[h.t].size;
      for (let k = 0; k < 8; k++) {
        const tx = h.x + s / 2 + (Math.random() - .5) * (s + 5), ty = h.y + s / 2 + (Math.random() - .5) * (s + 5), i = tx | 0, j = ty | 0;
        if (i > 0 && j > 0 && i < GRID - 1 && j < GRID - 1 && (w.fly || o[j * GRID + i] < 0)) { w.tx = tx; w.ty = ty; break; }
      }
      w.wait = d < .1 ? 1 + Math.random() * 3 : 0; continue;
    }
    const sp = Math.min(d, .9 * dt), nx = w.x + dx / d * sp, ny = w.y + dy / d * sp;
    if (!w.fly && o[(ny | 0) * GRID + (nx | 0)] >= 0) { w.tx = 0; w.wait = .5; continue; }
    w.x = nx; w.y = ny; w.walk += dt * 9;
  }
}

// ---- drawing ----
function draw() {
  drawGround();
  const g = V.g, z = V.cam.z, cur = sel();
  const list = S.yard.map(e => ({ ...e, s: B[e.t].size, sel: e.id === selId, pop: pops.get(e.id) || 0, ref: e }));
  if (place) {
    const ok = fits(place.t, place.x, place.y, place.id);
    let lv = 1;
    if (place.id) { const i = list.findIndex(b => b.id === place.id); if (i >= 0) { lv = list[i].lv; list.splice(i, 1); } }
    list.push({ t: place.t, lv, x: place.x, y: place.y, s: B[place.t].size, ghost: 1, ok });
  }
  if (cur && B[cur.t].def && !place) {
    // range ring for a selected defense
    const s = B[cur.t].size, r = B[cur.t].def.range, [cx, cy] = tileScreen(cur.x + s / 2, cur.y + s / 2);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, cy, r * HW * 1.414 * z, r * HW * .707 * z, 0, 0, 7); g.fill(); g.stroke();
  }
  drawScene(list, walkers, w => { const [x, y] = tileScreen(w.x, w.y); drawUnit(g, w, x, y, z, null, V.t); }, { extra: (b, sx, sy) => overlay(b, sx, sy, z) });
}

function overlay(b, sx, sy, z) {
  if (b.ghost) return;
  const g = V.g, s = b.s, cx = sx, sp = buildingSprite(b.fresh ? 'site' : b.t, b.fresh ? s : b.lv), topY = sy - (sp.ay - 4) * z;
  const d = B[b.t];
  if (b.up) {
    const left = Math.max(0, (b.up.end - Date.now()) / 1000), p = 1 - left / b.up.total, w = Math.max(54, s * 26) * z;
    bar(cx - w / 2, topY - 10 * z, w, 8 * z, p, '#6ad04a');
    label(time(left), cx, topY - 20 * z, Math.max(10, 12 * z));
    return;
  }
  if (d.kind === 'prod' && (b.buf || 0) >= Math.min(30, d.buf(b.lv) * .1)) {
    const full = b.buf >= d.buf(b.lv) * .9, bob = Math.sin(V.t * 4 + b.x) * 3 * z, by = topY - 14 * z + bob, r = 15 * z;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx, topY + 4 * z, r * .8, r * .3, 0, 0, 7); g.fill();
    g.fillStyle = '#20140c'; g.beginPath(); g.arc(cx, by, r + 2 * z, 0, 7); g.fill();
    g.fillStyle = full ? '#ffe27a' : '#fff8e6'; g.beginPath(); g.arc(cx, by, r, 0, 7); g.fill();
    g.beginPath(); g.moveTo(cx - 5 * z, by + r - 1); g.lineTo(cx + 5 * z, by + r - 1); g.lineTo(cx, by + r + 7 * z); g.closePath(); g.fillStyle = '#20140c'; g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(iconCanvas(d.res), cx - 10 * z, by - 10 * z, 20 * z, 20 * z); g.imageSmoothingEnabled = true;
  }
  if (b.sel && !place) label(B[b.t].name + (isDeco(b) ? '' : '  Lv ' + b.lv), cx, topY - 18 * z, Math.max(12, 15 * z), '#fff6c0');
}
