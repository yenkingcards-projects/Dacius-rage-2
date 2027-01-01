// Battle reports: when your troops win, lose, hold or lose land (or a war party sets out), a report slides
// in at the top of the screen. Tap it to read the full write-up; every report is kept in the Reports list.
import { U, UNIT_ORDER, RES_KEYS, RES } from './data.js';
import { S, persist, unread, collectReady, collectAll } from './save.js';
import { openSheet, closeSheet, fmt, time, $, haptic, toast, flyTo } from './ui.js';
import { icon, unitCard } from './art.js';
import { sfx } from './audio.js';
import { threats, defendPlan, defend, nameOf } from './outposts.js';

let nav = null;
export const setReportNav = f => { nav = f; };

const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
const KIND = {
  win: { title: 'Victory!', ico: 'star', sfx: 'win', line: r => `Your troops took ${an(r.where)}.` },
  loss: { title: 'Pushed back', ico: 'sword', sfx: 'lose', line: r => `Your troops lost at ${an(r.where)}.` },
  held: { title: 'Land defended', ico: 'shield', sfx: 'win', line: r => `${r.foe} hit your ${r.where} and lost.` },
  lost: { title: 'Land lost', ico: 'duck', sfx: 'lose', line: r => `${r.foe} took your ${r.where}.` },
  army: { title: 'Army ready!', ico: 'flag', sfx: 'win', line: r => `Your big army at the ${r.where} is together, strength ${fmt(r.mine)}.` },
  warn: { title: 'Attack coming!', ico: 'sword', sfx: 'alarm', line: r => `Coming for your ${r.where}: ${r.foe.replace(/^A /, 'a ')}.` },
};
const ago = at => { const s = (Date.now() - at) / 1000; return s < 60 ? 'just now' : time(s).replace(/ \d+s$/, '') + ' ago'; };
const count = g => Object.values(g || {}).reduce((a, b) => a + b, 0);
const faces = g => `<div class="queue">${UNIT_ORDER.filter(u => g[u]).map(u => `<span><img src="${unitCard(u, 34)}" width="34" height="34" alt="${U[u].name}"><em>${g[u]}</em></span>`).join('')}</div>`;

// ---- the full report ----
export function reportSheet(id, back) {
  const r = S.reports.find(x => x.id === id); if (!r) return reportsMenu();
  r.read = 1; persist();
  const K = KIND[r.kind] || KIND.win, rows = [];
  if (r.sent && count(r.sent)) rows.push(r.kind === 'army' ? ['In the army', `${count(r.sent)} crew`, faces(r.sent)] : ['Your troops', `${count(r.sent)} sent`, faces(r.sent)]);
  if (r.kind !== 'warn' && r.kind !== 'army') rows.push(['Bonked', count(r.lost) ? `${count(r.lost)} lost` : 'Nobody', count(r.lost) ? faces(r.lost) : '']);
  if (r.mine && r.enemy) {
    const p = Math.round(100 * r.mine / (r.mine + r.enemy));
    rows.push(['Strength', `${fmt(r.mine)} vs ${fmt(r.enemy)}`, `<div class="vsbar"><i style="width:${p}%"></i></div>`]);
  }
  const loot = RES_KEYS.filter(k => r.loot && r.loot[k]);
  if (loot.length) rows.push(['Loot', '', `<div class="loot">${loot.map(k => `<span>${icon(k, 24)}<b>+${fmt(r.loot[k])}</b></span>`).join('')}</div>`]);
  const p = r.kind === 'warn' && r.eta > Date.now() ? threats().find(x => x.to === r.k) : null;
  const dp = p ? defendPlan(r.k, p) : null;
  if (r.kind === 'army') rows.push(['Strength', fmt(r.mine), '']);
  if (dp) rows.push(['Your side', dp.gap ? `${fmt(dp.gap)} strength short` : 'Enough troops to hold', '']);
  if (r.kind === 'warn') rows.push(['Arrives', r.eta > Date.now() ? 'in ' + time((r.eta - Date.now()) / 1000) : 'Already there', '']);
  const body = `<div class="rephead ${r.kind}">${icon(K.ico, 54)}<div><b class="t">${K.title}</b><small>${K.line(r)}</small><small class="when">${ago(r.at)}${r.void ? ' · in the Void' : ''}</small></div></div>
    <div class="repbody">${rows.map(([a, b, c]) => `<div class="stat"><span>${a}</span><b>${b}</b></div>${c}`).join('')}${r.note ? `<p class="sub">${r.note}</p>` : ''}</div>`;
  const acts = [{ label: 'All reports', fn: () => reportsMenu(back) }];
  if (dp && dp.gap > 0) acts.push({ label: `${icon('shield', 22)} Send defenders`, fn: () => { const d = defend(r.k, p); persist(); if (d.n) sfx('rally'); toast(d.n ? d.short ? `${d.n} crew on the way. Still ${d.short} strength short.` : `${d.n} crew on the way. ${nameOf(r.k)} will hold.` : 'Nobody free can get there in time.'); reportSheet(id, back); } });
  if (r.kind === 'warn' && r.eta > Date.now() && nav) acts.push({ label: `${icon('world', 22)} To the Sprawl`, cls: 'main', fn: () => { closeSheet(); nav('map'); } });
  else acts.push({ label: 'OK', cls: 'main', fn: back || closeSheet });
  openSheet('Report', body, acts, { cls: 'report' });
}

// ---- the list ----
export function reportsMenu(back) {
  const list = S.reports;
  const body = list.length ? `<div class="list">${list.map(r => { const K = KIND[r.kind] || KIND.win; return `<button class="ucard repline ${r.kind}${r.read ? '' : ' new'}" data-a="p:rep:${r.id}"><span class="sico">${icon(K.ico, 30)}</span><div><b>${K.title}</b><br><small>${K.line(r)} · ${ago(r.at)}</small></div></button>`; }).join('')}</div>`
    : '<p class="sub c">No reports yet. When your troops fight out on the map, the reports land here.</p>';
  const acts = unread() ? [{ label: 'Mark all read', fn: () => { for (const r of S.reports) r.read = 1; persist(); reportsMenu(back); } }] : [];
  acts.push({ label: back ? 'Back' : 'Close', cls: 'main', fn: back || closeSheet });
  openSheet('Reports', body, acts, { cls: 'report', pick: v => { if (v.startsWith('rep:')) reportSheet(+v.slice(4), () => reportsMenu(back)); } });
}

// ---- the slide-in: shown when a new report lands while you are in the Yard or on the map ----
let hideT = 0;
export function popNew() {
  const fresh = S.reports.filter(r => r.id > (S.repSeen || 0));
  if (!fresh.length) return;
  S.repSeen = S.reports[0].id;
  const r = fresh[0], K = KIND[r.kind] || KIND.win, more = fresh.length - 1;
  let el = $('#repop');
  if (!el) { el = document.createElement('button'); el.id = 'repop'; document.body.appendChild(el); }
  el.className = 't ' + r.kind; el.dataset.id = r.id;
  el.innerHTML = `${icon(K.ico, 40)}<div><b>${K.title}</b><small>${K.line(r)}</small><em>${more ? `+${more} more · ` : ''}Tap to read the report</em></div>`;
  el.onclick = () => { el.classList.add('out'); sfx('tap'); if (more) reportsMenu(); else reportSheet(r.id); };
  void el.offsetWidth; el.classList.add('in'); el.classList.remove('out');
  sfx(K.sfx); haptic(r.kind === 'win' || r.kind === 'held' ? 1 : 2);
  clearTimeout(hideT); hideT = setTimeout(() => el.classList.add('out'), 7000);
}
// Reports that landed while the game was closed are summed up on the welcome back sheet instead.
export function awaySummary() {
  const fresh = S.reports.filter(r => r.id > (S.repSeen || 0) && r.kind !== 'warn');
  if (S.reports.length) S.repSeen = S.reports[0].id;
  if (!fresh.length) return '';
  const n = k => fresh.filter(r => r.kind === k).length, bits = [];
  if (n('win')) bits.push(`${n('win')} won`); if (n('held')) bits.push(`${n('held')} held`);
  if (n('loss')) bits.push(`${n('loss')} pushed back`); if (n('lost')) bits.push(`${n('lost')} land lost`);
  return `<b>${fresh.length} battle report${fresh.length > 1 ? 's' : ''}</b>: ${bits.join(', ')}.`;
}

// ---- Collect all: one tap gathers every Lumber Yard, Scrap Shop and BBQ Pit. It pops up when it's ready. ----
export const collectBtn = (cls = '') => collectReady() ? `<button class="rb coll t ${cls}" data-y="collectall">${icon('sack', 38)}Collect all</button>` : '';
export const reportsBtn = (cls = '') => S.tut >= 99 ? `<button class="rb s rep t ${cls}" data-y="reports" aria-label="Reports">${icon('scroll', 30)}${unread() ? `<span class="n">${unread()}</span>` : ''}</button>` : '';
export function doCollectAll() {
  const btn = document.querySelector('[data-y="collectall"]'), r = btn && btn.getBoundingClientRect();
  const got = collectAll(), ks = Object.keys(got);
  if (!ks.length) { toast('Your storage is full. Build or upgrade a Storage Shed.', 'warn'); return false; }
  sfx('coins'); haptic(1);
  if (r) for (const k of ks) flyTo(r.left + r.width / 2, r.top + r.height / 2, k, '#res-' + k, 4);
  toast('Collected ' + ks.map(k => `${icon(k, 18)} <b>+${fmt(got[k])}</b> ${RES[k] ? RES[k].name : 'Glimmer'}`).join(' · '));
  if (btn) btn.remove();
  return true;
}
