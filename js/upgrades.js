// The upgrade manager: everything you could build or upgrade right now, best pick first, one tap each.
import { extraBuild } from './gild.js';
import { B, U, UNIT_ORDER, UNIT_MAX, SHOP_TABS, RES, POST_PAY, cost, buildTime, researchCost, skipCost, unitMul } from './data.js';
import { addTickHook, S, persist, hallLv, lvOf, countOf, limitOf, capOf, busy, builders, afford, startUpgrade, rush, rushCost, isDeco, getWorld, unitLv, unitCap, startResearch, researchSecs, fx, canSkip, skipPost, postLv, HOME, hallCap, upgradeLock, upJump, researchJump, postJump } from './save.js';
import { openSheet, closeSheet, toast, costHtml, time, jumpLine, steady } from './ui.js';
import { nameOf } from './outposts.js';
import { icon, buildingCard as cardArt, unitCard, iconUrl } from './art.js';
const buildingCard = (t, lv = 1, size = 64) => cardArt(t, lv, size, S.cos.kingdom);
import { sfx } from './audio.js';
import { tutNote } from './tut.js';

let tab = 'yard', hooks = {};
const TABS = { yard: 'Yard', crew: 'Crew', posts: 'Outposts' };
const fits = c => Object.values(c).every(v => v <= capOf());
// Why this one matters, and how much (higher = sooner).
function advice(e) {
  const h = hallLv(), d = B[e.t], behind = h - e.lv;
  const need = h < hallCap() && !fits(cost('hall', h + 1));
  if (e.t === 'shed' && need) return [95, 'Your storage is too small for the next Rage Hall'];
  if (e.t === 'hall') { const lag = S.yard.filter(x => !isDeco(x) && x.t !== 'hall' && x.t !== 'fence' && x.lv < Math.min(h, B[x.t].max)).length; return need ? [20, 'Needs more storage first'] : lag > 4 ? [45, `${lag} buildings can still catch up first`] : [90, 'Unlocks more buildings and higher levels']; }
  if (d.kind === 'prod') { const poor = Object.keys(RES).sort((a, b) => S.res[a] - S.res[b])[0] === d.res, name = RES[d.res] ? RES[d.res].name : 'Glimmer'; return [60 + behind * 8 + (poor ? 10 : 0), poor ? `You are lowest on ${name}` : `Makes more ${name}`]; }
  if (e.t === 'lawn') return [66 + behind * 8, 'New crew and a tougher army'];
  if (e.t === 'garage') return [58 + behind * 8, 'Raises the crew level cap'];
  if (e.t === 'bunk') return [56 + behind * 8, 'Room for more crew'];
  if (d.kind === 'def') return [50 + behind * 8, 'Also makes this turret stronger in Hold the Line'];
  if (e.t === 'lodge') return [60 + behind * 8, 'Better hunting gear and new grounds'];
  if (d.kind === 'boost') return [54 + behind * 8, d.boost.prod ? 'Resource buildings near it make more' : 'Turrets near it get stronger, and Hold the Line too'];
  if (e.t === 'fence') return [30 + behind * 5, 'Holds raiders up for longer'];
  return [48 + behind * 8, e.t === 'shed' ? 'Holds more of everything' : 'Better land bonuses'];
}
// img is a function: pictures are only drawn when the list is on screen, not each time the dot on the Shop button counts.
function items() {
  const out = [], free = busy() < builders(), seen = {};
  // Yard: one row per kind of building, at the lowest level you have of it, so the row keeps its place as you upgrade.
  for (const e of S.yard) {
    if (isDeco(e) || e.up || e.fresh || e.lv >= B[e.t].max) continue;
    const o = seen[e.t]; if (o && o.e.lv < e.lv) continue; if (o && o.e.lv === e.lv) { o.n++; continue; }
    seen[e.t] = { e, n: 1 };
  }
  for (const t in seen) {
    const { e, n } = seen[t], to = e.lv + 1, c = cost(e.t, to), bt = buildTime(e.t, to) * (1 - fx().build), lock = upgradeLock(e), [score, why] = advice(e), can = afford(c) && !lock && (free || !bt);
    out.push({ key: 'b' + t, g: 'yard', n, score: score + (can ? 200 : lock ? -200 : 0), can, lock, why: lock || why, img: () => buildingCard(e.t, to, 52), name: B[e.t].name, lv: `${e.lv} → ${to}`, c, bt, act: 'up:' + e.id, jump: free || !bt ? upJump(e) : null, jact: 'upj:' + e.id });
  }
  for (const t of [...Object.values(SHOP_TABS).flatMap(s => s.list), ...extraBuild()]) {
    const left = limitOf(t) - countOf(t); if (left < 1) continue;
    const c = cost(t, 1), bt = buildTime(t, 1) * (1 - fx().build), can = afford(c) && (free || !bt);
    out.push({ key: 'new' + t, g: 'yard', n: left, score: (t === 'fence' ? 35 : 72) + (can ? 200 : 0), can, why: `You can build ${left} more`, img: () => buildingCard(t, 1, 52), name: B[t].name, lv: 'New', c, bt, act: 'new:' + t });
  }
  if (lvOf('garage')) for (const u of UNIT_ORDER) {
    const to = unitLv(u) + 1; if (lvOf('lawn') < U[u].lawn || to > UNIT_MAX) continue;
    const c = researchCost(u, to), capped = to > unitCap(), busyG = !!S.research, can = afford(c) && !capped && !busyG;
    const lock = capped ? 'Upgrade the Gadget Garage or Rage Hall to go higher' : busyG ? (S.research.u === u ? 'Working on it in the Garage' : 'The Garage is busy. One upgrade at a time') : '';
    out.push({ key: 'u' + u, g: 'crew', n: 1, score: 52 + Math.min(10, S.crew[u] || 0) + (can ? 200 : lock ? -200 : 0), can, lock, why: lock || `+${Math.round((unitMul(to) / unitMul(to - 1) - 1) * 100)}% health and damage`, img: () => unitCard(u, 48), name: U[u].name, lv: `${to - 1} → ${to}`, c, bt: researchSecs(to), act: 'unit:' + u, jump: researchJump(u), jact: 'unitj:' + u });
  }
  // Outposts: one row each, with its own name, for levels you have already proven you can hold.
  const names = {};
  for (const k in S.world.owned) if (k !== HOME && canSkip(k)) {
    const L = postLv(k) + 1, c = skipCost(L), can = afford(c), base = nameOf(k), num = names[base] = (names[base] || 0) + 1;
    out.push({ key: 'post' + k, g: 'posts', n: 1, score: 64 + (can ? 200 : 0), can, why: `+${Math.round(L * POST_PAY * 100)}% income here. Skip the siege.`, img: () => iconUrl('tower'), name: base, nameN: num, lv: `${L - 1} → ${L}`, c, bt: 0, act: 'post:' + k, jump: postJump(k), jact: 'postj:' + k });
  }
  // a number only when two outposts share a name
  for (const o of out) if (o.nameN && names[o.name] > 1) o.name += ' ' + o.nameN;
  return out.sort((a, b) => b.score - a.score);
}
export const upgradesReady = () => items().filter(o => o.can).length;

// The Manager Station, bought once in the Duck shop: every hour it starts the best Yard upgrade it can afford with a
// free builder. It leaves the Rage Hall to you (the Hall sets how hard duck raids hit), never spends more than half of
// what you hold of anything, and can be paused. Time away counts for up to 3 upgrades.
export const MGR_COST = 300, MGR_GAP = 3600e3, MGR_CATCH = 3;
export function mgrPick() {
  if (busy() >= builders()) return null;
  let best = null, bs = -1e9;
  for (const e of S.yard) {
    if (isDeco(e) || e.up || e.fresh || e.t === 'hall' || e.lv >= B[e.t].max || upgradeLock(e)) continue;
    const c = cost(e.t, e.lv + 1); if (!afford(c) || Object.entries(c).some(([k, v]) => v > (S.res[k] || 0) / 2)) continue;
    const sc = advice(e)[0] - e.lv * .01; if (sc > bs) { bs = sc; best = e; }
  }
  return best;
}
export function mgrTick(now = Date.now()) {
  const m = S.mgr; if (!m || m.off) return [];
  let n = 0;
  while (now >= m.next && n < MGR_CATCH) {
    const e = mgrPick(), to = e && e.lv + 1;
    if (!e || !startUpgrade(e)) { m.next = now + 10 * 60e3; break; } // nothing it may do yet: look again in 10 minutes
    n++; m.log.unshift({ t: e.t, to, at: now }); m.log.length = Math.min(m.log.length, 12); m.next += MGR_GAP;
  }
  if (now >= m.next) m.next = now + MGR_GAP;
  if (!n) return [];
  return [n > 1 ? `Your manager started ${n} upgrades.` : `Your manager started the ${B[m.log[0].t].name} on its way to level ${m.log[0].to}.`];
}
addTickHook(mgrTick);
export const hireMgr = () => { S.mgr = { next: Date.now(), log: [] }; };
const ago = ms => ms < 60e3 ? 'just now' : time(ms / 1000) + ' ago';
function mgrCard() {
  const m = S.mgr; if (!m) return '';
  const next = m.off ? 'Paused' : `Next pick in ${time(Math.max(0, m.next - Date.now()) / 1000)}`;
  const log = m.log.slice(0, 3).map(l => `${B[l.t].name} to ${l.to}, ${ago(Date.now() - l.at)}`).join('<br>');
  return `<div class="ucard"><span class="sico">${icon('crew', 30)}</span><div><b>Manager Station</b> <small>${next}</small><br><small>${log || 'Starts the best Yard upgrade you can afford once an hour. Skips the Rage Hall and never spends more than half of anything.'}</small></div><div class="r"><button class="mini" data-a="p:mgr">${m.off ? 'Resume' : 'Pause'}</button></div></div><p></p>`;
}

export function upgradesMenu(o = hooks) {
  hooks = o;
  const all = items(), list = steady('upgrades' + tab, all.filter(i => i.g === tab), i => i.key), best = list.find(i => i.can), nb = builders() - busy();
  const ready = g => all.filter(i => i.g === g && i.can).length;
  const now = S.yard.filter(e => e.up).map(e => { const left = (e.up.end - Date.now()) / 1000, c = rushCost(e); return `<div class="ucard"><img src="${buildingCard(e.t, e.up.to, 44)}" width="44" height="44" alt=""><div><b>${B[e.t].name}</b> <small>${e.fresh ? 'building' : 'to level ' + e.up.to}</small><div class="meter thin"><i style="width:${Math.min(100, (1 - left / e.up.total) * 100)}%"></i></div></div><div class="r"><button class="mini gold" data-a="p:fin:${e.id}">${c ? `${time(left)} · ${icon('gold')} ${c}` : 'Finish free'}</button></div></div>`; }).join('');
  const jumpBtn = i => i.jump && i.jump.ok ? `<p></p><button class="mini gold" data-a="p:${i.jact}">To ${i.jump.to}</button>` : '';
  const row = i => `<div class="ucard ${i === best ? 'claim' : ''} ${i.lock ? 'off' : ''}"><img src="${i.img()}" width="52" height="52" alt=""><div><b>${i.name}</b> <span class="lvb">${i.lv}</span>${i.n > 1 ? ` <small>x${i.n}</small>` : ''}<br><small>${i === best ? '<b class="hl">Best pick.</b> ' : ''}${i.why}</small><br>${costHtml(i.c)}${i.bt ? ` <small>${icon('clock', 12)} ${time(i.bt)}</small>` : ''}${i.lock ? '' : jumpLine(i.jump)}</div>
    <div class="r"><button class="mini ${i.can ? 'main' : 'off'}" data-a="p:${i.act}">${i.lv === 'New' ? 'Build' : i.g === 'posts' ? 'Skip' : 'Upgrade'}</button>${i.lock ? '' : jumpBtn(i)}</div></div>`;
  const empty = tab === 'posts' ? 'Win an outpost level on 4 outposts in Hold the Line, and you can pay to skip it everywhere else.' : 'Everything here is as good as it gets for now.';
  openSheet('Upgrades', `<div class="tabs">${Object.entries(TABS).map(([k, n]) => `<button data-a="p:tab:${k}" class="${tab === k ? 'on' : ''}">${n}${ready(k) ? ` <small>${ready(k)}</small>` : ''}</button>`).join('')}</div>
    ${tab === 'yard' ? `${mgrCard()}<p class="sub">${nb} of ${builders()} builders free${nb ? '' : '. Finish one to start another'}</p>${now ? `<div class="list">${now}</div><p></p>` : ''}` : ''}<div class="list">${list.map(row).join('') || `<p class="c">${empty}</p>`}</div>`, [], { wide: true, key: 'upgrades' + tab, pick, hub: 'shop:ups' });
}
function pick(v) {
  const i = v.indexOf(':'), a = v.slice(0, i), b = v.slice(i + 1), e = S.yard.find(e => e.id === +b), again = () => { persist(); upgradesMenu(); if (hooks.after) hooks.after(); };
  const poor = c => toast(fits(c) ? 'Not enough resources yet.' : 'Your storage is too small for that. Upgrade a Storage Shed.');
  if (a === 'tab') { tab = b; return upgradesMenu(); }
  if (v === 'mgr') { if (S.mgr) { S.mgr.off = !S.mgr.off; if (!S.mgr.off) S.mgr.next = Math.min(S.mgr.next, Date.now()); for (const n of mgrTick()) toast(n); } return again(); }
  if (a === 'fin') { if (!e || !e.up) return upgradesMenu(); if (!rush(e)) return toast('Not enough Golden Ducks.'); sfx('build'); return again(); }
  if (a === 'up') {
    if (!e) return; const to = e.lv + 1, c = cost(e.t, to);
    const lock = upgradeLock(e); if (lock) return toast(lock);
    if (!afford(c)) return poor(c);
    if (!startUpgrade(e)) return toast('All builders are busy.');
    sfx('build'); tutNote('up:' + e.t); return again();
  }
  if (a === 'new') { if (!afford(cost(b, 1))) return poor(cost(b, 1)); if (buildTime(b, 1) && busy() >= builders()) return toast('All builders are busy.'); closeSheet(); return hooks.place && hooks.place(b); }
  if (a === 'upj') { const p = upJump(e); if (!p || !p.ok || !startUpgrade(e, p.to)) return toast(busy() >= builders() ? 'All builders are busy.' : 'Not enough resources yet.'); sfx('build'); toast(`${B[e.t].name} is on its way to level ${p.to}.`); tutNote('up:' + e.t); return again(); }
  if (a === 'unit') { if (S.research) return toast('The Garage is busy. One upgrade at a time.'); if (unitLv(b) + 1 > unitCap()) return toast('Upgrade the Gadget Garage or Rage Hall to go higher.'); if (!startResearch(b)) return poor(researchCost(b, unitLv(b) + 1)); sfx('build'); return again(); }
  if (a === 'unitj') { const p = researchJump(b); if (!p || !p.ok || !startResearch(b, p.to)) return toast('Not enough resources yet.'); sfx('build'); return again(); }
  if (a === 'post') { if (!skipPost(b)) return poor(skipCost(postLv(b) + 1)); sfx('star'); return again(); }
  if (a === 'postj') { const p = postJump(b); if (!p || !p.ok || !skipPost(b, p.to)) return toast('Not enough resources yet.'); sfx('star'); return again(); }
}
