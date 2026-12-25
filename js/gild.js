// A late reward, kept quiet: nothing in this file shows in the game until it is earned.
// Taking every hex of the Void plays one big scene, pays once, and opens Glimmer, the Glimmer Well and gilding.
// Paying and watching are saved apart (S.glim.at and S.glim.seen), so closing the app halfway through the
// scene plays it again next time without paying twice. A save that already holds the whole Void gets it on load.
import { B, U, UNIT_ORDER } from './data.js';
import { S, persist, voidFull, addTickHook, GILD_MAX, gildMul, findRelic, unitLv } from './save.js';
import { playRift, riftPlaying } from './rift.js';
import { openSheet, toast, fmt } from './ui.js';
import { icon, buildingCard as cardArt, unitCard } from './art.js';
const buildingCard = (t, lv = 1, size = 64) => cardArt(t, lv, size, S.cos.kingdom);
import { sfx } from './audio.js';

export const LAUGH_PROD = .15, LAUGH_GOLD = 60, LAUGH_GLIM = 200, GARDEN_GLIM = 1.5; // GARDEN_GLIM: Glimmer an hour from each lit garden
export const GILD_COST = [0, 60, 140, 260, 420, 650]; // Glimmer to reach each star
export const glimOn = () => !!(S.glim && S.glim.at);
export const glimN = () => Math.floor(S.glim ? S.glim.n : 0);
export const gildStars = t => (S.glim && S.glim.b[t]) || 0;
export const extraBuild = () => glimOn() ? ['well'] : []; // the Shop and the upgrade helper add these to Resources
const RIFT_LEAD = () => S.voidChamp || S.heroes[0] || 'dacius';

// Pay once: the moment every Void hex is yours, or on load for a save that already holds them all.
export function laughPay(now = Date.now()) {
  if (glimOn()) return false;
  const g = S.glim || (S.glim = { n: 0, b: {}, u: {} });
  g.b = g.b || {}; g.u = g.u || {};
  g.at = now; g.seen = 0; g.gt = now; g.n = (g.n || 0) + LAUGH_GLIM;
  S.perm = S.perm || {}; S.perm.prod = (S.perm.prod || 0) + LAUGH_PROD;
  S.gold += LAUGH_GOLD; const r = findRelic(.8); g.relic = r ? r.id : null;
  return true;
}
addTickHook(now => {
  if (!glimOn()) { if (voidFull()) { laughPay(now); persist(); } return []; }
  // every lit garden sends a little Glimmer on its own, up to 8 hours while you are away
  const g = S.glim, lit = Object.keys(S.gardens || {}).length, h = Math.min(8, Math.max(0, now - (g.gt || now)) / 3600e3);
  g.gt = now; if (lit) g.n += lit * GARDEN_GLIM * h;
  return [];
});
export const laughOpts = () => ({ lead: RIFT_LEAD(), prod: Math.round(LAUGH_PROD * 100), glim: LAUGH_GLIM, gold: LAUGH_GOLD, gardens: Object.keys(S.gardens || {}).length });
// Play the scene once it is earned and not yet watched. main.js asks twice a second when nothing else is on screen.
export function laughCheck() {
  const g = S.glim; if (!g || !g.at || g.seen || riftPlaying()) return false;
  persist();
  playRift('laugh', laughOpts(), () => { g.seen = Date.now(); persist(); gildMenu('b', true); });
  return true;
}

// ---- gilding ----
const owned = () => [...new Set(S.yard.filter(e => !e.fresh && B[e.t].kind !== 'deco').map(e => e.t))];
const crew = () => UNIT_ORDER.filter(k => unitLv(k) > 0 && U[k]);
export const gildNext = (kind, id) => { const n = ((S.glim && S.glim[kind][id]) || 0) + 1; return n > GILD_MAX ? 0 : GILD_COST[n]; };
export function gild(kind, id) {
  const g = S.glim; if (!glimOn() || (kind !== 'b' && kind !== 'u')) return false;
  const n = (g[kind][id] || 0) + 1, c = GILD_COST[n];
  if (n > GILD_MAX || g.n < c) return false;
  g.n -= c; g[kind][id] = n; persist(); return n;
}
const pips = n => `<span class="gstars">${'★'.repeat(n)}<i>${'★'.repeat(GILD_MAX - n)}</i></span>`;
let tab = 'b';
export function gildMenu(t = tab, intro = false) {
  if (!glimOn()) return;
  tab = t;
  const list = tab === 'b' ? owned().sort((a, b) => gildStars(a) - gildStars(b) || B[a].name.localeCompare(B[b].name)) : crew().sort((a, b) => (S.glim.u[a] || 0) - (S.glim.u[b] || 0));
  const rows = list.map(id => {
    const n = (S.glim[tab][id] || 0), c = gildNext(tab, id), name = tab === 'b' ? B[id].name : U[id].name, img = tab === 'b' ? buildingCard(id, Math.max(1, ...S.yard.filter(e => e.t === id).map(e => e.lv)), 44) : unitCard(id, 44);
    const what = tab === 'b' ? (B[id].kind === 'prod' ? 'makes' : B[id].def ? 'health and damage' : 'health') : 'health and damage';
    return `<div class="ucard${n >= GILD_MAX ? ' claim' : ''}"><img src="${img}" width="44" height="44" alt=""><div><b>${name}</b> ${pips(n)}<br><small>${n ? `+${Math.round((gildMul(n) - 1) * 100)}% ${what}` : 'Not gilded yet'}</small></div>
      <div class="r">${c ? `<button class="mini ${S.glim.n >= c ? 'main' : 'off'}" data-a="p:gild:${tab}:${id}">${icon('glimmer', 14)} ${c}</button>` : '<b class="hl">Solid gold</b>'}</div></div>`;
  }).join('');
  const tabs = `<div class="tabs"><button data-a="p:gtab:b" class="${tab === 'b' ? 'on' : ''}">Buildings</button><button data-a="p:gtab:u" class="${tab === 'u' ? 'on' : ''}">Crew</button></div>`;
  const top = intro ? `<p><b>Every hex of the Void is yours.</b> Glimmer lets you gild buildings and crew, star by star. Each star makes every one of that kind ${Math.round((gildMul(1) - 1) * 100)}% better and a little more golden. Five stars is solid gold.</p>`
    : `<p class="sub">Each star: +${Math.round((gildMul(1) - 1) * 100)}% for every one of that kind. Five stars is solid gold.</p>`;
  const where = `<p><small>${icon('glimmer', 14)} Build a Glimmer Well (Shop, Resources) and tap it to collect. Each lit garden also sends ${GARDEN_GLIM} an hour.</small></p>`;
  openSheet(`${icon('glimmer', 22)} Gilding · ${fmt(glimN())}`, `${top}${tabs}<div class="list">${rows || '<p>Nothing here yet.</p>'}</div>${where}`, [], { key: 'gild:' + tab, pick: gildPick });
}
export function gildPick(v) {
  const [a, k, id] = v.split(':');
  if (a === 'gtab') { sfx('tap'); return gildMenu(k); }
  if (a === 'gild') {
    const n = gild(k, id);
    if (n) { sfx(n >= GILD_MAX ? 'cheer' : 'star'); toast(`${k === 'b' ? B[id].name : U[id].name} ${n >= GILD_MAX ? 'is solid gold!' : `is gilded: ${n} of ${GILD_MAX} stars`}`); }
    else toast('Not enough Glimmer yet.');
    return gildMenu(k);
  }
}
