// Battle plans: squads of up to 10 crew, dropped one whole squad at a time, in the order you set.
// S.plans holds three plans ({ sq: [{ hooper: 6, sniper: 4 }, ...] }); S.planOn is the one in use, or -1 for none.
import { U, UNIT_ORDER } from './data.js';
import { S, persist } from './save.js';
import { openSheet, closeSheet, toast } from './ui.js';
import { icon, unitCard } from './art.js';
import { sfx } from './audio.js';

export const SQUAD = 10, MAX_SQ = 8;
const size = q => Object.values(q).reduce((a, n) => a + n, 0);
const FRONT = ['tank', 'bruiser', 'gearbot', 'hooper', 'skater', 'monarch', 'kite', 'sniper', 'balloon', 'medic']; // who should go in first
// Split a crew into squads: tough ones first, shooters and medics behind them.
export function autoPlan(crew) {
  const line = FRONT.flatMap(u => Array(crew[u] || 0).fill(u)), out = [];
  for (let i = 0; i < line.length && out.length < MAX_SQ; i += SQUAD) { const q = {}; for (const u of line.slice(i, i + SQUAD)) q[u] = (q[u] || 0) + 1; out.push(q); }
  return out;
}
// The plan in use, filled with the crew you really have. Short squads stay short; empty ones drop out.
export function squadsFor(crew) {
  const p = S.plans[S.planOn]; if (!p) return [];
  const left = { ...crew };
  return p.sq.map(q => { const o = {}; for (const u in q) { const n = Math.min(q[u], left[u] || 0); if (n > 0) { o[u] = n; left[u] -= n; } } return o; }).filter(size);
}
export const squadSize = size;
export const planName = i => i < 0 ? 'No plan' : 'Plan ' + 'ABC'[i];
export const faces = (q, s = 30) => UNIT_ORDER.filter(u => q[u]).map(u => `<span><img src="${unitCard(u, s)}" width="${s}" height="${s}" alt="${U[u].name}"><em>${q[u]}</em></span>`).join('');

export function planSheet(back) {
  const p = S.plans[S.planOn], again = () => { persist(); planSheet(back); };
  const tabs = `<div class="tabs">${[-1, 0, 1, 2].map(i => `<button data-a="p:t:${i}" class="${S.planOn === i ? 'on' : ''}">${i < 0 ? 'Off' : planName(i)}</button>`).join('')}</div>`;
  const rows = p ? p.sq.map((q, i) => `<div class="ucard"><b class="sqn">${i + 1}</b><div><div class="queue">${faces(q) || '<small>Empty squad. Tap Edit.</small>'}</div></div>
    <div class="r row sqb"><button class="mini" data-a="p:up:${i}" ${i ? '' : 'disabled'} aria-label="Earlier">▲</button><button class="mini" data-a="p:dn:${i}" ${i < p.sq.length - 1 ? '' : 'disabled'} aria-label="Later">▼</button><button class="mini main" data-a="p:ed:${i}">Edit</button></div></div>`).join('') : '';
  openSheet('Battle plan', `${tabs}<p class="sub">${p ? 'Squad 1 drops first. In a battle, each tap on the grass drops the next whole squad.' : 'With a plan on, crew drop in squads of 10, in your order. Pick Plan A, B or C to make one.'}</p><div class="list">${rows}</div>`, [
    ...(p ? [{ label: 'Auto-fill', fn: () => { const a = autoPlan(S.crew); if (!a.length) return toast('No crew at home. Train some first.'); p.sq = a; sfx('rally'); again(); } },
      { label: 'Add squad', off: p.sq.length >= MAX_SQ, fn: () => { p.sq.push({}); persist(); editSquad(p, p.sq.length - 1, back); } }] : []),
    { label: 'Done', cls: 'main', fn: closeSheet }], {
    wide: true, onClose: back, pick: v => {
      const [a, b] = v.split(':'), i = +b;
      if (a === 't') { S.planOn = i; if (i >= 0 && !S.plans[i].sq.length) S.plans[i].sq = autoPlan(S.crew); }
      else if (a === 'ed') return editSquad(p, i, back);
      else { const j = a === 'up' ? i - 1 : i + 1; [p.sq[i], p.sq[j]] = [p.sq[j], p.sq[i]]; }
      again();
    } });
}
function editSquad(p, i, back) {
  const q = p.sq[i], n = size(q), used = u => p.sq.reduce((a, s) => a + (s[u] || 0), 0);
  const rows = UNIT_ORDER.filter(u => S.crew[u] || q[u]).map(u => `<div class="ucard"><img src="${unitCard(u, 44)}" width="44" height="44" alt=""><div><b>${U[u].name}</b><br><small>${Math.max(0, (S.crew[u] || 0) - used(u))} not in a squad</small></div>
    <div class="r step"><button data-a="p:-:${u}" data-hold="-:${u}" aria-label="One less">−</button><b>${q[u] || 0}</b><button data-a="p:+:${u}" data-hold="+:${u}" aria-label="One more">+</button></div></div>`).join('');
  const change = v => { const [op, u] = v.split(':'); if (op === '+') { if (size(q) >= SQUAD) return toast('A squad holds 10.'), false; q[u] = (q[u] || 0) + 1; } else if (q[u]) { if (!--q[u]) delete q[u]; } else return false; sfx('tap'); };
  const again = () => { persist(); editSquad(p, i, back); };
  openSheet(`Squad ${i + 1}`, `<div class="meter"><i style="width:${n * 10}%"></i></div><p class="sub">${n}/${SQUAD} in this squad. You can plan for crew you have not trained yet.</p><div class="list">${rows || '<p>No crew at home. Train some first.</p>'}</div>`,
    [{ label: 'Remove squad', cls: 'danger', fn: () => { p.sq.splice(i, 1); persist(); planSheet(back); } }, { label: 'Done', cls: 'main', fn: () => { if (!size(q)) p.sq.splice(i, 1); persist(); planSheet(back); } }],
    { wide: true, key: 'squad', onClose: back, pick: v => { change(v); again(); }, hold: v => { if (change(v) === false) return false; const e = document.querySelector(`#sheet [data-hold="${v}"]`); if (e) e.parentElement.querySelector('b').textContent = q[v.slice(2)] || 0; }, held: again });
}
