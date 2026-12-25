// Champions: research new ones, see their levels, and take them to a Showdown skirmish.
import { HEROES, HERO_ORDER, CHAMPS } from './data.js';
import { S, persist, hallLv, hasHero, heroLv, gearLv, startChamp, champRush, rushChamp, afford, tick } from './save.js';
import { openSheet, closeSheet, toast, banner, costHtml, time } from './ui.js';
import { icon, heroCard } from './art.js';
import { sfx } from './audio.js';
import { levelUp } from './tactics.js';
import { ASCENSIONS, ASC_LEVELS, ascend, ascensionRank, chooseAscension } from './endgame.js';

// Champions learn outside of Showdowns too: Hold the Line and hunts.
export function champXp(id, n) {
  const up = S.hlv[id] || (S.hlv[id] = { lv: 1, xp: 0, add: {} }), was = up.lv; up.xp += n;
  while (up.xp >= 100) { up.xp -= 100; levelUp(id, up, Math.random); }
  return { id, n, up: up.lv > was };
}

let go = null;
export const champReady = () => !S.champ && S.tut >= 99 && HERO_ORDER.some(id => !hasHero(id) && hallLv() >= CHAMPS[id].hall && afford(CHAMPS[id].cost));
export function champsMenu(nav) {
  go = nav || go;
  const r = S.champ;
  const rows = HERO_ORDER.map(id => {
    const h = HEROES[id], own = hasHero(id), c = CHAMPS[id], lock = !own && hallLv() < c.hall, now = r && r.id === id;
    const xp = (S.hlv[id] && S.hlv[id].xp) || 0;
    const right = own ? `<span class="lvb">Lv ${heroLv(id)}</span>${gearLv(id) ? `<br><small>Gear ${gearLv(id)}</small>` : ''}`
      : now ? `<small>${time((r.end - Date.now()) / 1000)}</small>`
      : lock ? `${icon('lock', 24)}<br><small>Rage Hall ${c.hall}</small>`
      : `<button class="mini ${afford(c.cost) && !r ? 'main' : 'off'}" data-a="p:c:${id}">Research</button><br><small>${icon('clock', 12)} ${time(c.t)}</small>`;
    return `<div class="ucard ${lock ? 'off' : ''}"><img src="${heroCard(id, 56)}" width="56" height="56" alt=""><div><b>${h.name}</b><br><small><b>${h.pname}</b>: ${h.pdesc}</small>
      ${own ? `<div class="meter thin"><i style="width:${xp}%"></i></div>` : now ? `<div class="meter thin"><i style="width:${Math.min(100, (1 - (r.end - Date.now()) / 1000 / r.total) * 100)}%"></i></div>` : `<div>${costHtml(c.cost)}</div>`}</div><div class="r c">${right}</div></div>`;
  }).join('');
  const fin = champRush();
  const a = ascend(S), rank = ascensionRank(S);
  openSheet('Champions', `<p class="sub">Champions level up in Showdowns, Hold the Line and hunts. Each level makes them 4% stronger everywhere, and each gear level 5%.</p>${rank ? `<div class="ucard">${icon('hole', 46)}<div><b>${HEROES[S.voidChamp].name}'s ascension</b><br><small>${a ? a.name + ' · Rank ' + rank : 'Choose a path and unlock new abilities.'}</small></div></div>` : ''}<div class="list">${rows}</div>`, [
    ...(rank ? [{ label: 'Void ascension', fn: ascensionMenu }] : []),
    ...(r ? [{ label: fin ? `Finish now ${icon('gold')} ${fin}` : 'Finish (free)', cls: 'gold', fn: () => { if (!rushChamp()) return toast('Not enough Golden Ducks.'); for (const n of tick()) toast(n); joined(r.id); } }] : []),
    { label: `${icon('chess', 20)} Skirmish ${S.skirm}`, cls: r ? '' : 'main', fn: () => { closeSheet(); go('tac', { skirm: S.skirm }); } },
  ], { wide: true, hub: 'crew:champs' });
}
function joined(id) { persist(); sfx('cheer'); banner(`${HEROES[id].name} joined!`); champsMenu(); }
export function champsPick(id) {
  if (S.champ) return toast('One champion at a time.');
  if (!startChamp(id)) return toast('Not enough resources.');
  sfx('build'); persist(); champsMenu();
}

// The Void leader can change their specialization for free, even after returning home.
export function ascensionMenu() {
  const rank = ascensionRank(S), a = ascend(S); if (!rank) return champsMenu();
  const next = ASC_LEVELS[rank];
  const word = { atk: 'March strength', loss: 'Casualties reduced', spd: 'March speed bonus', foe: 'Enemy hex strength reduced', hold: 'Land defense', safe: 'Retreat losses reduced' };
  const body = Object.entries(ASCENSIONS).map(([id, p]) => `<div class="ucard ${a?.id === id ? 'claim' : ''}">${icon(id === 'vanguard' ? 'raid' : id === 'scout' ? 'world' : 'shield', 44)}<div><b>${p.name}${a?.id === id ? ' · Active' : ''}</b><br><small>${p.desc}<br><i>${p.lore}</i><br>${Object.entries(p.perks).map(([k, v]) => word[k] + ' ' + Math.round(v * rank * 100) + '%').join(' · ')} · Champion strength +${Math.round(p.hero * rank * 100)}%<br>Rank 3 signature: ${p.signature}</small></div></div>`).join('');
  openSheet('Void ascension', `<p>${HEROES[S.voidChamp].name} leads your Void campaign. <b>Ascension rank ${rank}/3</b>.</p><p class="sub">${next ? 'Next rank at champion level ' + next + '.' : 'All three ranks unlocked.'} March bonuses are Void-only. Champion strength works in all fights. Change paths any time, free.</p><div class="list">${body}</div>`, [
    ...Object.entries(ASCENSIONS).map(([id,p]) => ({ label: a?.id === id ? p.name + ' (active)' : 'Choose ' + p.name, cls: a?.id === id ? '' : 'main', off: a?.id === id, fn: () => { if (chooseAscension(S, id)) { persist(); sfx('cheer'); ascensionMenu(); } } })),
    ...(a ? [{ label: 'Clear path', fn: () => { chooseAscension(S, null); persist(); ascensionMenu(); } }] : []),
    { label: 'Back', fn: () => champsMenu() }
  ], { wide: true, hub: 'crew:champs' });
}
