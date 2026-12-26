// Your Yard: build, upgrade, move, collect, clear and train.
import { B, U, UNIT_ORDER, SHOP_TABS, UNIT_MAX, cost, buildTime, researchCost, unitMul, RES, boostsFor, boostWorks, boostReach, yardTrainSpeed, PRE_VOID_MAX, siegeAmp, siegeData } from './data.js';
import { questMenu, questsDue, questOpen } from './quests.js';
import { yardSize, S, persist, hallLv, lvOf, countOf, limitOf, roomOf, crewUsed, busy, builders, startUpgrade, rush, rushCost, collect, placeNew, prodX, fx, researchSecs, clearDeco, isDeco, afford, unitLv, unitCap, startResearch, researchRush, rushResearch, isOrn, placeOrn, putAway, hallCap, upgradeLock, upJump, researchJump, JUMP_TO } from './save.js';
import { PRESETS, applyPreset, saveSlot, loadSlot } from './layouts.js';
import { storyOpen, storyDue } from './story.js';
import { loreNews } from './grimoire.js';
import { friendsMenu, friendsPick } from './friends.js';
import { ducksMenu, ducksPick, dailyDue, missionsMenu, missionsDue, setPlaceFn } from './ducks.js';
import { rankMenu, rankDue, jobsDue } from './rank.js';
import { champsMenu, champsPick, champReady } from './champs.js';
import { makeVillage, stepVillage, villagers, drawVillager, drawNight, night, tapVillager } from './village.js';
import { air } from './light.js';
import { V, T, HW, HH, rr, tileFill, drawGround, drawScene, fitYard, tileScreen, toWorld, bar, label, txt, pickAt, pickAll } from './view.js';
import { openSheet, closeSheet, toast, floatText, flyTo, costHtml, fmt, time, $, banner, HUBS, onHub, patchKids, jumpLine } from './ui.js';
import { icon, iconCanvas, buildingCard as cardArt, unitCard, heroCard, buildingSprite, drawUnit, HOL, clearKingdomArt } from './art.js';
import { KINGDOMS, KINGDOM_ORDER, kingdomId, kingdomOf, hallStage } from './kingdoms.js';
import { sfx } from './audio.js';
import { glimOn, gildStars, extraBuild, gildMenu } from './gild.js';
import { tut, tutNote, tutSheetHint } from './tut.js';
import { trainMenu } from './train.js';
import { planSheet } from './plans.js';
import { upgradesMenu, upgradesReady } from './upgrades.js';
import { merchantMenu, holidayButton, lateGifts } from './merchant.js';
import { YEAR, HOLIDAYS, activeHoliday } from './holidays.js';
import { drawCart, drawPortal } from './holidayart.js';
import { reportsMenu, reportsBtn, collectBtn, doCollectAll } from './reports.js';

let place = null; // { t, x, y, id (when moving), grab }
let selId = null, go = null, tab = 'res', pops = new Map(), edit = null;
export const yard = { enter, exit, draw, update, tap, down, move, up, refresh };
const buildingCard = (t, lv = 1, size = 64) => cardArt(t, lv, size, S.cos.kingdom);

function enter(nav) {
  go = nav; place = null; selId = null; edit = null; V.gildLook = gildStars; V.kingdom = kingdomId(S.cos.kingdom); fitYard(true, yardSize()); corner(); selbar(); makeWalkers(); if (S.tut >= 99) lateGifts(); setTimeout(loreNews, 1500);
}
function exit() { if (edit) cancelEdit(); place = null; selId = null; $('#placebar').classList.add('hidden'); $('#selbar').classList.add('hidden'); }
function refresh() { if (V.boardSize !== yardSize()) { fitYard(true, yardSize()); makeWalkers(); } corner(); selbar(); }

const occ = () => { const o = new Int32Array(yardSize() * yardSize()).fill(-1); S.yard.forEach((e, n) => { const s = B[e.t].size; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) o[(e.y + j) * yardSize() + e.x + i] = n; }); return o; };
function fits(t, x, y, ignore) {
  const s = B[t].size;
  if (x < 1 || y < 1 || x + s > yardSize() - 1 || y + s > yardSize() - 1) return false;
  for (const e of S.yard) {
    if (e.id === ignore) continue;
    const es = B[e.t].size;
    if (x < e.x + es && x + s > e.x && y < e.y + es && y + s > e.y) return false;
  }
  return true;
}
const sel = () => S.yard.find(e => e.id === selId);

// ---- corner buttons ----
// Update buttons in place so a twice-a-second refresh never swaps the element under a finger.
const patchBar = patchKids;
export function corner() {
  // Four big buttons and a cog; everything else is nested inside them (HUBS in ui.js). Ducks show up only during a raid.
  const any = h => HUBS[h].reduce((n, [id]) => { const v = dotOf(id); return v ? n + (+v || 1) : n; }, 0), q = any('quest'), dot = v => v ? `<span class="n">${v}</span>` : '';
  patchBar($('#bar'), `<button class="rb raid t" data-y="map">${icon('world', 50)}World</button>
    <button class="rb crew t" data-y="crew">${icon('squad', 32)}Crew${dot(S.queue.length || any('crew') && '!')}</button>
    <button class="rb shop t" data-y="build">${icon('shop', 46)}Shop${dot(any('shop'))}</button>
    <button class="rb quest t ${dailyDue() ? 'ready' : ''}" data-y="quests">${icon('list', 36)}Quests${dot(q)}</button>
    <button class="rb s menu t" data-y="menu" aria-label="Menu">${icon('cog', 28)}</button>${reportsBtn()}${collectBtn()}` + (ducksHere() ? `<button class="rb duck alert t" data-y="duck">${icon('duck', 30)}Duck raid!</button>` : ''));
  $('#bar').classList.toggle('hidden', !!place || !!selId || !!edit);
}
const ducksHere = () => S.tut >= 99 && Date.now() >= S.nextRaid;
// What each nested menu has waiting for you.
function dotOf(id) {
  if (S.tut < 99) return 0;
  if (id === 'ups') return busy() < builders() ? upgradesReady() : 0;
  if (id === 'champs') return champReady() ? '!' : 0;
  if (id === 'missions') return missionsDue();
  if (id === 'ducks') return (dailyDue() ? 1 : 0) + jobsDue();
  if (id === 'rank') return rankDue();
  if (id === 'story') return storyDue() ? 1 : 0;
  if (id === 'quest') return questsDue();
  if (id === 'events') { const h = holidayButton(); return (ducksHere() ? 1 : 0) + (h && h[2] ? +h[2] || 1 : 0); }
  return 0;
}
onHub(a => onBar(a), dotOf);
// The Duck shop places a decoration you just bought.
setPlaceFn(t => { closeSheet(); startPlace(t); });
// Every event in the year, the one running now marked.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function yearRows() {
  const on = activeHoliday(), d = ([m, n]) => MON[m - 1] + ' ' + n;
  return YEAR.map(id => { const h = HOLIDAYS[id]; return `<div class="ucard ${id === on ? 'claim' : ''}">${icon(h.icon, 32)}<div><b>${h.name}</b>${id === on ? ' <small>(on now)</small>' : ''}<br><small>${d(h.from)} to ${d(h.to)}</small></div></div>`; }).join('');
}
// Things that come and go: duck raids and holidays.
function eventsSheet() {
  const here = ducksHere(), hol = holidayButton(), left = (S.nextRaid - Date.now()) / 1000;
  openSheet('Events', `<div class="list"><div class="ucard ${here ? 'claim' : ''}">${icon('duck', 48)}<div><b>Duck raid</b><br><small>${here ? 'They are right outside! Your defenses do the fighting.' : `All quiet. Expect the next one in about ${time(left)}.`} Every duck bonked pays out, and keeping them out earns a Golden Duck.</small></div>${here ? '<div class="r"><button class="mini main" data-a="p:duck">Fight</button></div>' : ''}</div>
    ${hol ? `<div class="ucard ${hol[2] ? 'claim' : ''}">${icon(hol[0], 48)}<div><b>${hol[1]}</b><br><small>Rewards, wares and the lair. Only here for a little while.</small></div><div class="r"><button class="mini main" data-a="p:holiday">Open</button></div></div>` : ''}</div>
    <h3>All year</h3><div class="list">${yearRows()}</div>`, [], { wide: true, hub: 'quest:events', pick: v => { closeSheet(); onBar(v); } });
}
export function onBar(a) {
  // the Quests button opens whatever is waiting first
  if (a === 'quests') return onBar(S.tut < 99 ? 'quest' : ['ducks', 'rank', 'missions', 'story', 'events', 'quest'].find(dotOf) || 'missions');
  if (a === 'events') return eventsSheet();
  if (a === 'rank') return rankMenu();
  if (a === 'reports') return reportsMenu();
  if (a === 'collectall') { if (doCollectAll()) corner(); return; }
  if (a === 'build') { tutNote('shop'); return shop(); }
  if (a === 'crew') { tutNote('crew'); return crewMenu(); }
  if (a === 'map') {
    if (!lvOf('maptable')) return toast('Build a Map Table first.');
    tutNote('map'); return go('map');
  }
  if (a === 'duck') {
    if (S.tut < 99) return toast('The ducks are still regrouping. Finish Queen L\'s tips first.');
    if (!ducksHere()) return openSheet('Duck raid', `<p>The ducks are regrouping. Their next raid comes in about <b>${time((S.nextRaid - Date.now()) / 1000)}</b>.</p><p>When they show up you watch your defenses fight. Every duck bonked pays out, and keeping them out earns a Golden Duck.</p>`);
    return openSheet('The ducks are here!', '<p>They want your stuff. Your defenses do the fighting either way, so watch it or jump to how it ends.</p>', [
      { label: `${icon('speed', 18)} Skip to the end`, fn: () => { closeSheet(); go('defend', { skip: 1 }); } }, { label: `${icon('shield', 18)} Watch`, cls: 'main', fn: () => { closeSheet(); go('defend'); } }]);
  }
  if (a === 'menu') return go('menu');
  if (a === 'holiday') return merchantMenu(go);
  if (a === 'quest') return S.tut < 99 ? toast('Finish Queen L\'s tips first.') : questMenu(questOpen(), go);
  if (a === 'missions') { pickFn = v => v === 'dk:story:go' ? onBar('story') : v.startsWith('dk:') && ducksPick(v.slice(3)); return missionsMenu(); }
  if (a === 'champs') { pickFn = v => v.startsWith('c:') && champsPick(v.slice(2)); return champsMenu(go); }
  if (a === 'ups') return upgradesMenu({ after: () => { corner(); selbar(); }, place: startPlace });
  if (a === 'layout') return layoutSheet();
  if (a === 'kingdom') return kingdomMenu();
  if (a === 'story') return storyOpen();
  if (a === 'ducks' || a === 'dshop') { pickFn = v => v.startsWith('dk:') && ducksPick(v.slice(3)); return ducksMenu(a === 'dshop' ? 'shop' : 'daily'); }
  if (a === 'friends') { pickFn = v => v.startsWith('f:') && friendsPick(v.slice(2)); return friendsMenu(go); }
}

// ---- the action bar for the selected building ----
let barKey = '';
export function selbar() {
  const e = sel(), el = $('#selbar');
  if (!e || place) { el.classList.add('hidden'); return; }
  const d = B[e.t], out = [], btn = (a, ic, txt, cls = '') => ({ a, cls, html: ic + txt });
  if (isOrn(e)) {
    out.push(btn('info', icon('info', 26), 'Info'), btn('move', icon('move', 26), 'Move'), btn('away', icon('chest', 26), 'Put away'));
  } else if (isDeco(e)) {
    out.push(btn('info', icon('info', 26), 'Info'));
    out.push(btn('clear', icon('axe', 26), `<small>${costHtml(d.clear)}</small>`, afford(d.clear) ? 'up' : 'off'));
  } else {
    out.push(btn('info', icon('info', 26), 'Info'));
    if (e.up) { const c = rushCost(e); out.push(btn('finish', icon(c ? 'gold' : 'clock', 26), c ? `<small>Finish ${c}</small>` : 'Free!', c ? 'gold' : 'free')); }
    else if (e.lv < d.max) {
      const nx = e.lv + 1, lock = upgradeLock(e);
      out.push(btn('up', icon('up', 26), lock ? '<small>' + (e.t === 'hall' ? 'Void locked' : 'Hall ' + nx) + '</small>' : `<small>${costHtml(cost(e.t, nx))}</small>`, lock || !afford(cost(e.t, nx)) ? 'up off' : 'up'));
    }
    if (e.t === 'hall') out.push(btn('kingdom', icon('flag', 26), 'Kingdom'));
    if (d.kind === 'prod' && !e.fresh) out.push(btn('collect', icon(d.res, 26), fmt(e.buf || 0)));
    if (e.t === 'lawn' && !e.fresh) out.push(btn('train', icon('squad', 28), 'Train'));
    if (e.t === 'maptable' && !e.fresh) out.push(btn('raid', icon('world', 28), 'World'));
    if (e.t === 'garage' && !e.fresh) out.push(btn('garage', icon('gear', 26), S.research ? time((S.research.end - Date.now()) / 1000) : 'Gadgets', S.research ? '' : 'up'));
    if (e.t === 'lodge' && !e.fresh) out.push(btn('hunt', icon('hunt', 28), 'Hunts', 'up'));
    if (glimOn() && !e.fresh && !isDeco(e)) out.push(btn('gild', icon('gild', 26), gildStars(e.t) ? gildStars(e.t) + '★' : 'Gild', gildStars(e.t) >= 5 ? '' : 'gold'));
    out.push(btn('move', icon('move', 26), 'Move'));
  }
  // Only rebuild the buttons when the set of buttons changes. This runs twice a second, and replacing
  // the buttons every time replays their pop-in (a flash) and eats taps on phones.
  const ttl = `${d.name}${isDeco(e) ? '' : ' · level ' + e.lv}`, key = e.id + '|' + ttl + '|' + out.map(b => b.a + ':' + b.cls).join(',');
  if (key === barKey && !el.classList.contains('hidden')) {
    out.forEach((b, i) => { const lb = el.querySelectorAll('button .lb')[i]; if (lb && lb.innerHTML !== b.html) lb.innerHTML = b.html; });
  } else {
    barKey = key;
    el.innerHTML = `<div class="ttl t">${ttl}</div>` + out.map(b => `<button class="t ${b.cls}" data-s="${b.a}"><span class="lb">${b.html}</span></button>`).join('');
  }
  el.classList.remove('hidden');
  $('#bar').classList.add('hidden');
}
export function onSel(a) {
  const e = sel(); if (!e) return;
  sfx('tap');
  if (a === 'info') return info(e);
  if (a === 'kingdom' && e.t === 'hall') return kingdomMenu();
  if (a === 'up') return upgradeSheet(e);
  if (a === 'finish') { if (!e.up) return; if (rush(e)) { sfx('build'); pop(e); persist(); toast(B[e.t].name + ' is done.'); tutNote('finish'); selbar(); } else toast('Not enough Golden Ducks.'); return; }
  if (a === 'collect') return doCollect(e);
  if (a === 'gild') return gildMenu('b');
  if (a === 'train') return crewMenu();
  if (a === 'garage') return garageMenu();
  if (a === 'hunt') return questMenu('hunt', go);
  if (a === 'raid') { tutNote('map'); return go('map'); }
  if (a === 'move') { const t = e.t, id = e.id; selId = null; return startPlace(t, id); }
  if (a === 'away') { if (putAway(e)) { selId = null; selbar(); corner(); persist(); makeWalkers(); toast(`${B[e.t].name} put away. Place it again from the Duck shop.`); } return; }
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
function top(e) { const s = B[e.t].size, [x, y] = tileScreen(e.x + s / 2, e.y + s / 2); return [x, y - buildingSprite(e.t, e.lv, V.kingdom).ay * V.cam.z * .5]; }

function doCollect(e) {
  const d = B[e.t], got = collect(e), [sx, sy] = top(e);
  if (got > 0) { sfx(d.res === 'glimmer' ? 'chime' : 'coin'); floatText(sx, sy - 20, `${icon(d.res)}+${got}`, d.res === 'glimmer' ? '#ffe68a' : RES[d.res].color); flyTo(sx, sy, d.res, '#res-' + d.res, Math.min(7, 2 + got / 60 | 0)); pop(e); persist(); tutNote('collect'); selbar(); corner(); return true; }
  toast((e.buf || 0) < 1 ? 'Nothing to collect yet.' : 'Your storage is full. Build or upgrade a Storage Shed.');
  return false;
}

// ---- shop ----
function shop() {
  closeSheet();
  if (tut().shopTab) tab = tut().shopTab;
  const h = hallLv(), list = tab === 'res' ? [...SHOP_TABS[tab].list, ...extraBuild()] : SHOP_TABS[tab].list, glow = tut().glow;
  const tabs = Object.entries(SHOP_TABS).map(([k, v]) => `<button data-a="p:tab:${k}" class="${tab === k ? 'on' : ''}">${v.name}</button>`).join('');
  const cards = list.map(t => {
    const n = countOf(t), lim = limitOf(t), c = cost(t, 1), next = (B[t].limit || []).findIndex(v => v > n), bt = buildTime(t, 1) * (1 - fx().build);
    const why = n >= lim ? (next >= 0 ? `Needs Rage Hall ${next + 1}` : 'All built') : '';
    return `<button class="bcard ${why ? 'off' : ''} ${glow === 'p:' + t ? 'tutglow' : ''}" data-a="p:${t}"><span class="cnt">${n}/${lim}</span>
      <img src="${buildingCard(t)}" width="64" height="64" alt=""><b>${B[t].name}</b>
      <div>${why ? `<small>${why}</small>` : costHtml(c)}</div>${!why && bt ? `<div class="tm">${icon('clock', 12)} ${time(bt)}</div>` : ''}</button>`;
  }).join('');
  openSheet('Shop', `<div class="tabs">${tabs}</div><p class="sub">${builders() - busy()} of ${builders()} builders free · Rage Hall level ${h}</p>${tutSheetHint('pick:gerald')}<div class="grid">${cards}</div>`, [], { wide: true, hub: 'shop:build' });
  pickFn = t => {
    if (t.startsWith('tab:')) { tab = t.slice(4); return shop(); }
    if (countOf(t) >= limitOf(t)) return toast('Upgrade your Rage Hall to build more.');
    if (!afford(cost(t, 1))) return toast('Not enough resources.');
    if (buildTime(t, 1) && busy() >= builders()) return toast('All builders are busy. Finish a build, or get a Builder Hut in the Golden Duck shop.');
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
  for (let r = 0; r < yardSize() && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    if (fits(t, cx + dx, cy + dy, id)) { best = [cx + dx, cy + dy]; break; }
  }
  if (!best) return toast('No room left in the Yard. Clear some rocks or trees.');
  place = { t, x: best[0], y: best[1], id };
  $('#placebar').innerHTML = `<button class="no t" data-pl="no" aria-label="Cancel">✕</button><button class="ok t" data-pl="ok" aria-label="${id ? 'Move here' : 'Place'}">✓</button>`;
  $('#placebar').classList.remove('hidden'); $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden');
}
export function onPlace(a) {
  if (edit) {
    if (a === 'no') { cancelEdit(); sfx('tap'); return; }
    if (a === 'lay') { sfx('tap'); return layoutSheet(); }
    if (a === 'ok') { sfx('build'); persist(); endEdit(); banner('Layout saved!'); return; }
    return;
  }
  if (!place) return;
  if (a === 'no') { place = null; $('#placebar').classList.add('hidden'); corner(); return; }
  if (!fits(place.t, place.x, place.y, place.id)) { sfx('crack'); return toast('It does not fit there.'); }
  if (place.id) { const e = S.yard.find(e => e.id === place.id); e.x = place.x; e.y = place.y; sfx('thud'); pop(e); place = null; $('#placebar').classList.add('hidden'); corner(); persist(); makeWalkers(); return; }
  const t = place.t, e = B[t].orn ? placeOrn(t, place.x, place.y) : placeNew(t, place.x, place.y);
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
  if (edit) {
    const e = px === undefined ? null : pickAt(S.yard.filter(e => !isDeco(e)), px, py);
    if (!e) return false;
    edit.grab = { e, off: [wx / T - e.x, wy / T - e.y], from: [e.x, e.y] }; sfx('tap');
    return true;
  }
  if (!place) return false;
  const tx = wx / T, ty = wy / T, s = B[place.t].size;
  if (tx >= place.x - .7 && ty >= place.y - .7 && tx < place.x + s + .7 && ty < place.y + s + .7) { place.grab = [tx - place.x, ty - place.y]; return true; }
  return false;
}
function move(wx, wy) {
  if (edit && edit.grab) {
    const g = edit.grab, s = B[g.e.t].size;
    g.e.x = Math.max(1, Math.min(yardSize() - 1 - s, Math.round(wx / T - g.off[0]))); g.e.y = Math.max(1, Math.min(yardSize() - 1 - s, Math.round(wy / T - g.off[1])));
    return;
  }
  if (!place || !place.grab) return;
  const s = B[place.t].size;
  const nx = Math.max(1, Math.min(yardSize() - 1 - s, Math.round(wx / T - place.grab[0]))), ny = Math.max(1, Math.min(yardSize() - 1 - s, Math.round(wy / T - place.grab[1])));
  if (nx !== place.x || ny !== place.y) { place.dx = Math.sign(nx - place.x); place.dy = Math.sign(ny - place.y); if (place.dx && place.dy) place.dy = 0; place.x = nx; place.y = ny; }
}
function up() {
  if (edit && edit.grab) {
    const g = edit.grab; edit.grab = null;
    if (!fits(g.e.t, g.e.x, g.e.y, g.e.id)) { g.e.x = g.from[0]; g.e.y = g.from[1]; sfx('crack'); } else { sfx('thud'); pops.set(g.e.id, .4); }
    return;
  }
  if (place) place.grab = null;
}

let lastTap = null;
function tap(wx, wy, px, py) {
  if (edit) return;
  if (place) {
    const s = B[place.t].size;
    place.x = Math.max(1, Math.min(yardSize() - 1 - s, Math.floor(wx / T) - Math.floor(s / 2))); place.y = Math.max(1, Math.min(yardSize() - 1 - s, Math.floor(wy / T) - Math.floor(s / 2)));
    return;
  }
  if (px !== undefined && (tapDucks(px, py) || tapVillager(px, py) || tapStall(px, py))) return;
  let e;
  if (px === undefined) e = S.yard.find(e => { const s = B[e.t].size, x = wx / T, y = wy / T; return x >= e.x && y >= e.y && x < e.x + s && y < e.y + s; });
  else {
    // tap the same spot again to step through buildings that overlap there
    const all = pickAll(S.yard, px, py), i = all.findIndex(b => b.id === selId);
    e = i >= 0 && all.length > 1 && lastTap && Math.hypot(px - lastTap[0], py - lastTap[1]) < 24 ? all[(i + 1) % all.length] : all[0];
    lastTap = [px, py];
  }
  if (!e) { if (selId) { selId = null; selbar(); corner(); } return; }
  if (B[e.t].kind === 'prod' && !e.fresh && (e.buf || 0) >= Math.min(30, B[e.t].buf(e.lv) * .1) && selId !== e.id) { if (doCollect(e)) return; }
  sfx('tap'); selId = e.id; pop(e); selbar();
  if (e.t === 'hall') tutNote('tap:hall');
}

// ---- sheets ----
function stats(e, lv) {
  const d = B[e.t], gm = 1 + .06 * gildStars(e.t), out = [['Health', fmt(d.hp(lv) * gm)]];
  if (gildStars(e.t)) out.push(['Gilded', `${'★'.repeat(gildStars(e.t))} +${Math.round((gm - 1) * 100)}%`]);
  if (d.kind === 'prod') out.push(['Makes', d.res === 'glimmer' ? `${(d.rate(lv) * 3600 * prodX(e)).toFixed(0)} Glimmer an hour` : `${(d.rate(lv) * 60 * prodX(e)).toFixed(0)} ${RES[d.res].name} a minute`], ['Holds', fmt(d.buf(lv))]);
  if (d.def) { const k = boostsFor(S.yard, e), f = fx(); out.push(['Damage', `${(d.def.dmg(lv) * gm / d.def.rate * (1 + k.dmg) * (1 + k.rate) * (1 + f.dmg) * (1 + f.rate)).toFixed(0)} a second`], ['Range', `${(d.def.range * (1 + f.range)).toFixed(1).replace('.0', '')} tiles${d.def.air ? '' : ', ground only'}`]); }
  if (d.boost) {
    const P = v => `+${Math.round(v * 1000) / 10}%`, n = S.yard.filter(b => boostWorks(e.t, b.t) && Math.hypot(b.x + B[b.t].size / 2 - e.x - d.size / 2, b.y + B[b.t].size / 2 - e.y - d.size / 2) <= boostReach(e.t, lv) + B[b.t].size / 2).length;
    if (d.boost.prod) out.push(['Resources made in reach', P(d.boost.prod(lv))], ['Repairs during duck raids', `${(d.mend(lv) * 100).toFixed(1)}% a second`]);
    if (d.boost.dmg) out.push(['Turret damage in reach', P(d.boost.dmg(lv))], ['Hold the Line damage', P(siegeAmp(lv))]);
    if (d.boost.rate) out.push(['Turret speed in reach', P(d.boost.rate(lv))], ['Hold the Line turret speed', P(siegeData(lv))], ['Garage research', `${4 * lv}% quicker`]);
    out.push(['Boost radius', boostReach(e.t, lv).toFixed(1) + ' tiles'], [d.boost.prod ? 'Resource buildings in reach' : 'Turrets in reach', n]);
  }
  if (d.cap) out.push(['Stores', '+' + fmt(d.cap(lv)) + ' of each']);
  if (d.room) out.push(['Crew room', '+' + d.room(lv)]);
  if (e.t === 'hall') out.push(['Stores', fmt(800 + 700 * lv) + ' of each'], ['Architecture', hallStage(lv)[0]]);
  if (e.t === 'lawn') out.push(['Crew bonus', `+${(lv - 1) * 6}% health and damage`], ['Yard training speed', `+${Math.round((yardTrainSpeed(lv) - 1) * 100)}%`]);
  if (e.t === 'garage') out.push(['Crew level cap', Math.min(UNIT_MAX, Math.max(PRE_VOID_MAX, hallLv()), 1 + lv)]);
  return out;
}
function statRows(e, lv, nx) {
  const a = stats(e, lv), b = nx ? stats(e, nx) : null;
  return a.map(([k, v], i) => `<div class="stat"><span>${k}</span><b>${v}${b && b[i][1] !== v ? ` <span class="nx">→ ${b[i][1]}</span>` : ''}</b></div>`).join('');
}
function info(e) {
  const d = B[e.t];
  if (isOrn(e)) return openSheet(d.name, `<div class="row"><img src="${buildingCard(e.t)}" width="64" height="64" alt=""><p>${d.desc}</p></div><p>A decoration from the Duck shop. Move it anywhere, or put it away to place it later.</p>`);
  if (isDeco(e)) return openSheet(d.name, `<div class="row"><img src="${buildingCard(e.t)}" width="64" height="64" alt=""><p>${d.desc}</p></div><p>Clearing costs ${costHtml(d.clear)}${d.back ? ' and gives back ' + costHtml(d.back, { planks: 1e9, snacks: 1e9 }) : ''}. Sometimes you find a Golden Duck.</p>`);
  let body = `<div class="row"><img src="${buildingCard(e.t, e.lv)}" width="72" height="72" alt=""><div><b>Level ${e.lv}</b> of ${d.max}<br><small>${d.desc}</small></div></div>${statRows(e, e.lv)}`;
  if (e.t === 'hall') body += `<div class="kingdom-note"><b>${kingdomOf(S.cos.kingdom).name}</b><p>${hallStage(e.lv)[1]}</p><button class="mini main" data-a="p:kingdom">Choose kingdom skin</button></div>`;
  if (e.t === 'hall' && e.lv < d.max) body += `<p class="sub">Rage Hall up to level ${hallCap()} unlocked. ${upgradeLock(e)}</p>`;
  if (e.up) body += `<p class="hl">${e.fresh ? 'Building' : 'Upgrading to level ' + e.up.to}: ${time((e.up.end - Date.now()) / 1000)} left.</p>`;
  openSheet(d.name, body, [], { pick: v => { if (v === 'kingdom') kingdomMenu(); } });
}
// Cosmetic choices are independent of the champion fighting or hunting.
export function kingdomMenu() {
  const now=kingdomId(S.cos.kingdom), lv=hallLv();
  const cards=KINGDOM_ORDER.map(id=>{
    const k=KINGDOMS[id], active=id===now;
    return `<button class="hcard kingdom-card ${active?'on':''}" data-a="p:${id}" aria-pressed="${active}"><span class="kingdom-scene" style="--kingdom:${k.grass?k.grass[0]:'#91bc64'}"><img class="kingdom-hall" src="${cardArt('hall',lv,104,id)}" alt="" width="104" height="104">${id==='classic'?'':`<img class="kingdom-hero" src="${heroCard(k.hero,42)}" alt="" width="42" height="42">`}</span><b>${k.name}</b><small>${active?'Equipped':k.desc}</small></button>`;
  }).join('');
  openSheet('Kingdom skins',`<p class="sub">Your home, your champion's style. All seven looks are free, work at every Hall level, and never change your troops, layout or stats.</p><div class="grid kingdoms">${cards}</div><p class="sub">Your Hall grows with every upgrade. Winter and seasonal events still visit your kingdom.</p>`,[],{wide:true,hub:'shop:kingdom',pick:id=>{
    if(!KINGDOM_ORDER.includes(id))return;
    const k=kingdomId(id);
    if(k!==now){S.cos.kingdom=k;V.kingdom=k;clearKingdomArt();persist();sfx('build');}
    closeSheet();toast(kingdomOf(k).name+' equipped.');selbar();corner();
  }});
}
function hallPreview(lv,nx){
  const gains=Object.entries(B).filter(([t,b])=>t!=='hall'&&b.limit&&(b.limit[nx-1]||0)>(b.limit[lv-1]||0)).map(([t,b])=>`+${(b.limit[nx-1]||0)-(b.limit[lv-1]||0)} ${b.name}`);
  return `<div class="hall-preview"><div><img src="${buildingCard('hall',lv,96)}" width="96" height="96" alt=""><small>Lv ${lv} · ${hallStage(lv)[0]}</small></div><span class="hall-arrow">→</span><div><img src="${buildingCard('hall',nx,96)}" width="96" height="96" alt=""><small>Lv ${nx} · ${hallStage(nx)[0]}</small></div></div><div class="kingdom-note"><b>${hallStage(nx)[0]}</b><p>${hallStage(nx)[1]}</p>${gains.length?`<b>More room to build</b><p>${gains.join(' · ')}</p>`:''}</div>`;
}
function upgradeSheet(e) {
  const d = B[e.t], nx = e.lv + 1;
  if (nx > d.max) return toast('Already max level.');
  const lock = upgradeLock(e);
  if (e.t === 'hall' && lock) return openSheet('Void technology', `<p class="hl">${lock}</p><p>The Void unlocks more room, higher building levels and advanced crew research. Once unlocked, a tier is yours for good.</p>`);
  if (lock) return openSheet('Upgrade ' + d.name, `<p>Upgrade your Rage Hall to level ${nx} first. The Hall's level caps everything else.</p>`, [{ label: 'Show me the Hall', fn: () => { closeSheet(); const h = S.yard.find(x => x.t === 'hall'); selId = h.id; selbar(); } }]);
  if (e.up) return info(e);
  const c = cost(e.t, nx), bt = buildTime(e.t, nx) * (1 - fx().build), jp = S.tut >= 99 ? upJump(e) : null, full = busy() >= builders();
  const why = jp && jp.top < JUMP_TO ? e.t === 'hall' ? `Level ${jp.top + 1} needs more of the Void first.` : `Your Rage Hall is level ${hallLv()}, so this stops at ${jp.top}.` : '';
  const preview = e.t === 'hall' ? hallPreview(e.lv, nx) : '';
  const body = `<div class="row">${e.t === 'hall' ? '' : `<img src="${buildingCard(e.t, nx)}" width="72" height="72" alt="">`}<div><b>Level ${e.lv} → ${nx}</b><br><small>${e.t === 'hall' ? 'Unlocks more buildings and higher levels for everything.' : d.desc}</small></div></div>${preview}${statRows(e, e.lv, nx)}
    <p class="c">${costHtml(c)} ${bt ? `· ${icon('clock')} ${time(bt)}` : ''}</p>${jumpLine(jp, why)}${full && bt ? '<p class="sub c">All builders are busy. A Builder Hut in the Golden Duck shop adds one.</p>' : ''}`;
  const go = to => { if (startUpgrade(e, to)) { sfx('build'); pop(e); persist(); closeSheet(); tutNote('up:' + e.t); selbar(); corner(); if (to > nx) toast(`${d.name} is on its way to level ${to}.`); } else toast(full ? 'All builders are busy.' : 'Not enough resources.'); };
  openSheet('Upgrade ' + d.name, body, [
    ...(jp && jp.ok ? [{ label: `To level ${jp.to}`, cls: 'gold', off: full && jp.t > 0, fn: () => go(jp.to) }] : []),
    { label: 'Upgrade', cls: 'main', off: !afford(c) || (full && bt > 0), fn: () => go(nx) }]);
}

export function crewMenu() {
  trainMenu(null, { after: corner, acts: S.tut < 99 ? [] : [{ label: `${icon('plan', 20)} Battle plan`, fn: () => planSheet(null) }] });
}

// ---- Gadget Garage: crew levels ----
function garageMenu() {
  const cap = unitCap(), r = S.research, lawn = lvOf('lawn'), pipsMax = hallCap() > PRE_VOID_MAX ? UNIT_MAX : PRE_VOID_MAX;
  const rows = UNIT_ORDER.filter(k => lawn >= U[k].lawn).map(k => {
    const lv = unitLv(k), to = lv + 1, c = researchCost(k, to), maxed = lv >= UNIT_MAX, capped = to > cap, busyNow = !!r;
    const why = maxed ? 'Max level' : capped ? (to > Math.max(PRE_VOID_MAX, hallLv()) ? 'Upgrade the Hall' : 'Upgrade the Garage') : busyNow ? (r.u === k ? 'Working on it' : 'Garage busy') : '';
    const pips = Array.from({ length: pipsMax }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
    const jp = why ? null : researchJump(k), jwhy = jp && jp.top < JUMP_TO ? `Crew can reach level ${cap} for now. A higher Garage or Rage Hall lifts it.` : '';
    return `<div class="ucard ${why ? 'off' : ''}"><img src="${unitCard(k, 48)}" width="48" height="48" alt="">
      <div><b>${U[k].name}</b><div class="pips ${pipsMax > PRE_VOID_MAX ? 'void' : ''}">${pips}</div><small>${maxed ? 'Fully upgraded.' : `Level ${to}: +${Math.round((unitMul(to) - 1) * 100)}% health and damage`}</small>${why ? '' : `<br>${costHtml(c)} <small>${icon('clock', 12)} ${time(researchSecs(to))}</small>`}${jumpLine(jp, jwhy)}</div>
      <div class="r">${why ? `<small>${why}</small>` : `<button class="mini ${afford(c) ? 'main' : 'off'}" data-a="p:${k}">Upgrade</button>${jp && jp.ok ? `<p></p><button class="mini gold" data-a="p:j:${k}">To ${jp.to}</button>` : ''}`}</div></div>`;
  }).join('');
  const now = r ? `<div class="ucard"><img src="${unitCard(r.u, 48)}" width="48" height="48" alt=""><div><b>${U[r.u].name} → level ${r.to}</b>
      <div class="meter"><i style="width:${Math.min(100, (1 - (r.end - Date.now()) / 1000 / r.total) * 100)}%"></i></div><small>${time((r.end - Date.now()) / 1000)} left</small></div></div>` : '';
  const fin = r ? researchRush() : 0;
  openSheet('Gadget Garage', `<p class="sub">Crew can reach level ${cap} right now. One upgrade at a time.</p>${now}<div class="list">${rows}</div>`,
    r ? [{ label: fin ? `Finish now ${icon('gold')} ${fin}` : 'Finish (free)', cls: 'gold', fn: () => { if (rushResearch()) { sfx('build'); persist(); banner(`${icon('up', 36)} Level up!`); garageMenu(); } else toast('Not enough Golden Ducks.'); } }] : [], { wide: true });
  pickFn = v => {
    const jump = v.startsWith('j:'), k = jump ? v.slice(2) : v, p = jump ? researchJump(k) : null;
    if (S.research) return toast('The Garage is busy. One upgrade at a time.');
    if (unitLv(k) >= UNIT_MAX) return toast('Already max level.');
    if (unitLv(k) + 1 > unitCap()) return toast('Upgrade the Rage Hall and Gadget Garage to go higher.');
    if (!startResearch(k, p && p.ok ? p.to : undefined)) return toast('Not enough resources.');
    sfx('build'); persist(); garageMenu(); selbar();
  };
}

// ---- base layouts ----
function layoutSheet() {
  const slot = i => { const L = S.layouts[i]; return `<div class="ucard"><div><b>${L ? L.name : 'Empty slot ' + (i + 1)}</b><br><small>${L ? 'Saved ' + new Date(L.at).toLocaleDateString() : 'Save your current layout here.'}</small></div>
    <div class="r row" style="gap:6px"><button class="mini" data-a="p:save:${i}">Save</button>${L ? `<button class="mini main" data-a="p:load:${i}">Use</button>` : ''}</div></div>`; };
  const pre = Object.entries(PRESETS).map(([k, p]) => `<button class="ucard" data-a="p:pre:${k}"><div><b>${p.name}</b><br><small>${p.desc}</small></div><div class="r">${icon('build', 22)}</div></button>`).join('');
  openSheet('Base layout', `<p class="sub">Your Yard is ${yardSize()} × ${yardSize()} tiles. It grows permanently in the Void. Duck raids hit your Yard as it is laid out. Drag things around, or start from a ready-made plan.</p>
    <div class="list">${pre}</div><p><b>Your saved layouts</b></p><div class="list">${[0, 1, 2].map(slot).join('')}</div>`,
    [{ label: `${icon('plan', 20)} Edit layout`, cls: 'main', fn: () => { closeSheet(); startEdit(); } }], { wide: true, hub: 'shop:layout' });
  pickFn = v => {
    const [a, b] = v.split(':');
    if (a === 'save') { saveSlot(+b); persist(); sfx('pop'); toast('Layout saved.'); return layoutSheet(); }
    if (a === 'load') { startEdit(); loadSlot(+b); afterShuffle(); return; }
    if (a === 'pre') { startEdit(); applyPreset(b); afterShuffle(); return; }
  };
}
function afterShuffle() { closeSheet(); sfx('whoosh'); for (const e of S.yard) pops.set(e.id, .4); toast('Here is the plan. Drag anything you like, then tap the check.'); }
function startEdit() {
  if (edit) return;
  edit = { snap: new Map(S.yard.map(e => [e.id, [e.x, e.y]])), grab: null };
  place = null; selId = null; selbar();
  $('#placebar').innerHTML = `<button class="no t" data-pl="no" aria-label="Cancel">✕</button><button class="mid t" data-pl="lay" aria-label="Layouts">${icon('build', 26)}</button><button class="ok t" data-pl="ok" aria-label="Save layout">✓</button>`;
  $('#placebar').classList.remove('hidden'); $('#bar').classList.add('hidden');
  $('#tip').classList.add('hidden');
}
function endEdit() { edit = null; $('#placebar').classList.add('hidden'); corner(); makeWalkers(); }
function cancelEdit() { for (const e of S.yard) { const p = edit.snap.get(e.id); if (p) { e.x = p[0]; e.y = p[1]; } } endEdit(); }

// ---- the people of the Yard live in village.js ----
const makeWalkers = () => makeVillage();
function update(dt) {
  if (V.boardSize !== yardSize()) { fitYard(true, yardSize()); makeWalkers(); }
  for (const [k, v] of pops) { if (v - dt <= 0) pops.delete(k); else pops.set(k, v - dt); }
  stepVillage(dt);
}

// The holiday cart and the portal to its lair stand just outside the lawn, so they never need a free tile.
const CART = () => [yardSize() + 4, yardSize() - 3], PORTAL = () => [yardSize() + 4, yardSize() - 8.4], stall = () => HOL.on && S.tut >= 99;
function tapStall(px, py) {
  if (!stall()) return false; const z = V.cam.z, near = ([x, y], w, h) => { const [a, b] = tileScreen(x, y); return Math.abs(px - a) < w * z && py < b + 14 * z && py > b - h * z; };
  const t = near(CART(), 88, 125) ? 'shop' : near(PORTAL(), 52, 110) ? 'lair' : null; if (t === null) return false; sfx('tap'); merchantMenu(go, t); return true;
}

// During a duck raid a little flock waits on the grass outside the Yard. Tap them to start it.
const yardOffset = () => yardSize() - 24;
const FLOCK = ['waddler', 'waddler', 'honker', 'waddler', 'gunner', 'waddler'].map((type, i) => ({ type, side: 'duck', x: 13.5 + i * 1.5, y: 25.1 + (i % 2) * .9, hp: 1, max: 1, ox: i * .13, walk: 0, hit: 0, dead: false }));
function tapDucks(px, py) { if (!ducksHere() || !FLOCK.some(u => { const [x, y] = tileScreen(u.x + yardOffset(), u.y + yardOffset()); return Math.abs(px - x) < 26 * V.cam.z + 6 && py < y + 12 && py > y - 50 * V.cam.z; })) return false; sfx('quack'); onBar('duck'); return true; }

// ---- drawing ----
function draw() {
  drawGround();
  const g = V.g, z = V.cam.z, cur = sel();
  const list = viewList();
  if (edit) for (const b of list) { if (edit.grab && b.ref === edit.grab.e) { b.ghost = 1; b.ok = fits(b.t, b.x, b.y, b.id); } else b.ghost = 0; }
  if (place) {
    const ok = fits(place.t, place.x, place.y, place.id);
    let lv = 1;
    if (place.id) { const i = list.findIndex(b => b.id === place.id); if (i >= 0) { lv = list[i].lv; list.splice(i, 1); } }
    list.push({ t: place.t, lv, x: place.x, y: place.y, s: B[place.t].size, ghost: 1, ok });
  }
  if (edit) {
    // show the whole grid while editing
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath();
    for (let i = 1; i < yardSize(); i++) { const [a, b] = tileScreen(i, 1), [c, d] = tileScreen(i, yardSize() - 1), [e1, f1] = tileScreen(1, i), [g1, h1] = tileScreen(yardSize() - 1, i); g.moveTo(a, b); g.lineTo(c, d); g.moveTo(e1, f1); g.lineTo(g1, h1); }
    g.stroke();
  }
  const rg = place && B[place.t].reach ? place : edit && edit.grab && B[edit.grab.e.t].reach ? edit.grab.e : place ? null : cur;
  if (rg && (B[rg.t].def || B[rg.t].reach)) {
    // range ring for a selected defense, or the reach of a booster with everything it helps lit up
    const d = B[rg.t], s = d.size, r = boostReach(rg.t, rg.lv) || d.def.range * (1 + fx().range), [cx, cy] = tileScreen(rg.x + s / 2, rg.y + s / 2);
    if (d.reach) for (const b of S.yard) { const o = B[b.t].size / 2; if (b.id !== rg.id && boostWorks(rg.t, b.t) && Math.hypot(b.x + o - rg.x - s / 2, b.y + o - rg.y - s / 2) <= r + o) tileFill([[b.x, b.y], [b.x + 1, b.y], [b.x, b.y + 1], [b.x + 1, b.y + 1]], 'rgba(255,226,122,.55)'); }
    g.fillStyle = 'rgba(255,255,255,.08)'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, cy, r * HW * 1.414 * z, r * HW * .707 * z, 0, 0, 7); g.fill(); g.stroke();
  }
  drawScene(list, villagers(), w => { const [x, y] = tileScreen(w.x, w.y); if (w.job) drawVillager(g, w, x, y, z); else drawUnit(g, w, x, y, z, null, V.t); });
  if (stall()) { const [cx, cy] = tileScreen(...CART()), [px, py] = tileScreen(...PORTAL()); drawPortal(g, px, py, z, V.t); drawCart(g, cx, cy, z, V.t); }
  if (ducksHere()) { for (const u of FLOCK) { u.walk = V.t * 5 + u.ox * 20; const [x, y] = tileScreen(u.x + yardOffset() + Math.sin(V.t * .8 + u.ox * 9) * .4, u.y + yardOffset()); drawUnit(g, u, x, y, z, null, V.t); } }
  air(g, V.W, V.H, V.t, { snow: HOL.snow, sun: 1 - night(), night: night() });
  drawNight(g, list, z);
  for (const b of list) overlay(b, b.sx, b.sy, z);
}

// One view object per building, reused every frame (no garbage while drawing).
const views = new Map(), vlist = [];
function viewList() {
  vlist.length = 0;
  for (const e of S.yard) {
    let v = views.get(e.id);
    if (!v) { v = { ref: e }; views.set(e.id, v); }
    v.id = e.id; v.t = e.t; v.lv = e.lv; v.x = e.x; v.y = e.y; v.s = B[e.t].size; v.up = e.up; v.fresh = e.fresh; v.buf = e.buf; v.ref = e;
    v.sel = e.id === selId; v.pop = pops.get(e.id) || 0; v.ghost = 0; v.ok = 0; v.dead = false;
    vlist.push(v);
  }
  if (views.size > vlist.length + 40) { const ids = new Set(S.yard.map(e => e.id)); for (const k of views.keys()) if (!ids.has(k)) views.delete(k); }
  return vlist;
}

function overlay(b, sx, sy, z) {
  if (b.ghost) return;
  // everything sits on the building itself: topY is the first painted row of its picture, not the picture's edge
  const g = V.g, s = b.s, cx = sx, sp = buildingSprite(b.fresh ? 'site' : b.t, b.fresh ? s : b.lv, V.kingdom), topY = sy - (sp.ay - roof(sp)) * z;
  const d = B[b.t];
  if (b.up) {
    const left = Math.max(0, (b.up.end - Date.now()) / 1000), p = 1 - left / b.up.total, w = Math.max(54, s * 26) * z;
    bar(cx - w / 2, topY, w, 8 * z, p, '#6ad04a');
    label(time(left), cx, topY - 10 * z, Math.max(10, 12 * z));
    return;
  }
  if (d.kind === 'prod' && (b.buf || 0) >= Math.min(30, d.buf(b.lv) * .1)) {
    // a little sign on the front of the building: what is waiting and how much
    const full = b.buf >= d.buf(b.lv) * .9, word = full ? 'Full' : fmt(b.buf), f = Math.max(10, 13 * z), h = f * 1.55, w = h + word.length * f * .62 + f * .5, x = cx - w / 2, y = sy + s * HH * 1.25 * z - h / 2 + (full ? Math.sin(V.t * 5) * 1.5 * z : 0);
    g.fillStyle = '#20140c'; rr(g, x - 2, y - 2, w + 4, h + 4, h * .4); g.fill();
    g.fillStyle = full ? '#ffd04a' : '#fff8e6'; rr(g, x, y, w, h, h * .34); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(iconCanvas(d.res), x + h * .1, y + h * .06, h * .88, h * .88); g.imageSmoothingEnabled = true;
    txt(word, x + h * 1.05, y + h * .54, f, full ? '#9a2416' : '#3a2614', { align: 'left' });
  }
  else if (b.t === 'lawn' && !b.fresh && S.queue.length && !place) { // crew in training
    label(`${S.queue.length} in training`, cx, sy + s * HH * z - 7 * z, Math.max(10, 12 * z)); label(time((S.queue[S.queue.length - 1].end - Date.now()) / 1000), cx, sy + s * HH * z + 8 * z, Math.max(9, 11 * z), '#ffe27a');
  }
  if (b.sel && !place) label(B[b.t].name + (isDeco(b) ? '' : '  Lv ' + b.lv), cx, topY - 10 * z, Math.max(12, 15 * z), '#fff6c0');
}
// How far down a building's picture starts (its canvas has empty room on top).
const roofs = new WeakMap();
function roof(sp) {
  if (roofs.has(sp)) return roofs.get(sp);
  const k = sp.width / sp.w, d = sp.getContext('2d').getImageData(0, 0, sp.width, sp.height).data; let i = 3; while (i < d.length && d[i] < 120) i += 4;
  const r = Math.floor((i >> 2) / sp.width) / k; roofs.set(sp, r); return r;
}
