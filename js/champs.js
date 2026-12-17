// Champions: research new ones, see their levels, and take them to a Showdown skirmish.
import { HEROES, HERO_ORDER, CHAMPS } from './data.js';
import { S, persist, hallLv, hasHero, heroLv, gearLv, startChamp, champRush, rushChamp, afford, tick } from './save.js';
import { openSheet, closeSheet, toast, banner, costHtml, time } from './ui.js';
import { icon, heroCard } from './art.js';
import { sfx } from './audio.js';
import { levelUp } from './tactics.js';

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
  openSheet('Champions', `<p class="sub">Champions level up in Showdowns, Hold the Line and hunts. Each level makes them 4% stronger everywhere, and each gear level 5%.</p><div class="list">${rows}</div>`, [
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
