// The Grimoire (Quests > Story > Grimoire): which lore pages are open, the shelf and the page you read. The words are in lore.js.
// A page once found stays found: S.lore = { got: { id: 1 }, seen: { id: 1 } }.
import { S, persist, hallLv, hasHero } from './save.js';
import { BOOKS, PAGES } from './lore.js';
import { echoProgress } from './endgame.js';
import { openSheet, backgroundNotice } from './ui.js';
import { icon } from './art.js';
import { sfx } from './audio.js';

const L = () => { const l = S.lore || (S.lore = {}); l.got = l.got || {}; l.seen = l.seen || {}; return l; };
export const isOpen = p => !!L().got[p.id];
const isNew = p => isOpen(p) && !L().seen[p.id];
export const pagesFound = () => Object.keys(L().got).length;
// Existing story and loose-page gates count exactly the original volume, not future additions.
const newVolumes = new Set(['restored', 'atlas']);
const legacyPages = PAGES.filter(p => !newVolumes.has(p.book));
export const storyPagesFound = () => { const got = L().got; return legacyPages.filter(p => !!got[p.id]).length; };
export const loreDue = () => PAGES.filter(isNew).length;

// mapStat comes in from story.js, which knows how much of each map is yours.
let mapStat = () => ({ pct: 0, lairs: 0 });
export const setMapStat = f => { mapStat = f; };
function progress() {
  const st = S.stats, home = S.mapOn === 'void' ? (S.maps.home || {}).world : S.world, hol = {};
  const echoes = echoProgress(S), voidNPC = S.mapOn === 'void' ? S.npc : S.maps?.void?.npc;
  for (const id in S.hol || {}) if (S.hol[id].xp > 0) hol[id] = 1;
  return {
    hall: hallLv(), ch: (S.story && S.story.ch) || 0, ducks: st.ducks || 0, defends: st.defends || 0, wins: st.wins || 0, parties: st.parties || 0, cleared: st.cleared || 0, carts: st.carts || 0, sieges: st.sieges || 0,
    land: home ? Object.keys(home.owned).length - 1 : 0, hole: !!S.hole, void: !!S.voidChamp, vlairs: S.voidChamp ? mapStat('void').lairs : 0,
    heroes: S.heroes.filter(hasHero), relics: Object.keys(S.relics).length, hunt: (S.huntN || 0) > 0 || Object.keys(S.hunts).length > 0, hol, events: Object.keys(hol).length, pages: storyPagesFound(),
    gardens: S.gardens || {}, rivalCrowns: Object.values(voidNPC?.crowns || {}).filter(Boolean).length,
    echoBest: Math.max(echoes.best, echoes.stage - 1, echoes.seals * 5), fractures: echoes.fractures, attuned: echoes.owned.length,
  };
}
// Opens every page whose deed is done and returns the new ones. Some pages count pages, so go round until nothing opens.
export function scanLore() {
  const got = L().got, p = progress(), out = [];
  for (let more = true; more;) { more = false; p.pages = storyPagesFound(); for (const q of PAGES) if (!got[q.id] && q.open(p)) { got[q.id] = 1; out.push(q); more = true; } }
  if (out.length) persist();
  return out;
}
// Called when you come back to the Yard: a small note, never a pop-up.
export function loreNews() {
  if (S.tut < 99) return;
  if (document.getElementById('load')) return setTimeout(loreNews, 1500); // not behind the loading screen
  const n = scanLore(); if (n.length) backgroundNotice(n.length > 1 ? `${n.length} new Grimoire pages. Quests, then Story.` : `New Grimoire page: ${n[0].title}`);
}

let back = () => {};
export const setBack = f => { back = f; };
export const storyTabs = on => `<div class="tabs"><button data-a="p:tab:story" class="${on === 'story' ? 'on' : ''}">Story</button><button data-a="p:tab:lore" class="${on === 'lore' ? 'on' : ''}">Grimoire${on !== 'lore' && loreDue() ? '<span class="tdot"></span>' : ''}</button></div>`;
const shown = () => BOOKS.filter(b => !newVolumes.has(b.id) && b.id !== 'none' || b.pages.some(isOpen)); // hidden volumes appear when their first page is found

export function shelf() {
  scanLore();
  const next = PAGES.find(isNew), visible = shown().flatMap(b => b.pages), lock = visible.find(p => !isOpen(p) && !['none', 'carts'].includes(p.book)) || visible.find(p => !isOpen(p));
  const rows = shown().map(b => { const n = b.pages.filter(isOpen).length, w = b.pages.filter(isNew).length; return `<button class="ucard gbook ${n ? '' : 'off'}" data-a="p:book:${b.id}">${icon(b.icon, 40)}<div><b>${b.name}</b><br><small>${b.sub}</small></div><div class="r">${w ? `<span class="lvb new">${w} new</span><br>` : ''}<b>${n}/${b.pages.length}</b></div></button>`; }).join('');
  openSheet('The Grimoire', `${storyTabs('lore')}<div class="gshelf">${rows}</div>${lock ? `<p class="sub c">${icon('lock', 14)} A page to find: ${lock.hint}</p>` : ''}`, next ? [{ label: `Read: ${next.title}`, cls: 'main', fn: () => read(next) }] : [], { wide: true, key: 'grim', hub: 'quest:story', pick });
}
export function read(p) {
  const b = BOOKS.find(q => q.id === p.book), i = b.pages.indexOf(p), on = isOpen(p); sfx('tick');
  if (on && !L().seen[p.id]) { L().seen[p.id] = 1; persist(); }
  const nx = b.pages.slice(i + 1).find(isOpen) || PAGES.find(isNew);
  const strip = b.pages.map((q, k) => `<button data-a="p:page:${q.id}" class="${q === p ? 'on' : ''} ${isOpen(q) ? '' : 'shut'}" aria-label="${isOpen(q) ? q.title : 'Locked page'}">${isOpen(q) ? k + 1 : icon('lock', 18)}${isNew(q) ? '<span class="tdot"></span>' : ''}</button>`).join('');
  openSheet(b.name, `<div class="gstrip">${strip}</div>${on ? `<article class="gpage"><h3>${p.title}</h3><h4>${p.who}</h4>${p.v.map((t, k) => `<p><b>${k + 1}</b>${t}</p>`).join('')}${p.crayon ? `<p class="gcray">${p.crayon}</p>` : ''}</article>` : `<article class="gpage shut">${icon('lock', 52)}<h3>This page is stuck shut</h3><p>${p.hint}</p></article>`}`,
    [{ label: 'Shelf', fn: shelf }, ...(nx ? [{ label: nx.book === p.book ? 'Next page' : `Read: ${nx.title}`, cls: 'main', fn: () => read(nx) }] : [])], { wide: true, key: 'grim:' + p.id, pick });
  const at = document.querySelector('.gstrip .on'); if (at) at.parentNode.scrollLeft = at.offsetLeft - at.parentNode.offsetLeft - 110;
}
function pick(v) {
  const [a, k] = v.split(':');
  if (a === 'tab') return k === 'story' ? back() : shelf();
  if (a === 'page') return read(PAGES.find(p => p.id === k));
  if (a === 'book') { const b = BOOKS.find(q => q.id === k); return read(b.pages.find(isNew) || b.pages.find(isOpen) || b.pages[0]); }
}
