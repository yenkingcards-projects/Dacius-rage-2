// The Outposts board: every hex you hold on one sheet, what needs you first at the top, and one-tap jobs
// across all of them: train everywhere, send defenders, gather everyone at the rally point.
import { U, UNIT_ORDER, RES } from './data.js';
import { S, persist, getWorld, armyRoom, armyPower, garrisonCap, marchingTo, sendMarch, barrLv, holdPower, HOME, armyAt, marchTime, roomLeft, queueAt, isRally, rallyAll, lvOf, train, eatRate, snackRate, snackHours, overBy, postLv } from './save.js';
import { npc } from './npc.js';
import { TERRAIN } from './world.js';
import { openSheet, closeSheet, toast, time, fmt } from './ui.js';
import { icon } from './art.js';
import { sfx } from './audio.js';

export const nameOf = k => { if (k === HOME) return 'Yard'; const t = getWorld().get(k); if (!t) return 'Land'; return t.type === 'outpost' ? RES[t.res].name + ' Outpost' : t.type === 'lair' ? t.name + '\'s lair' : t.type === 'stronghold' ? 'Stronghold' : (TERRAIN[t.land] || TERRAIN.meadow).name + ' Post'; };
const mine = () => Object.keys(S.world.owned).filter(k => k !== HOME);
// War parties heading for land you hold (not the Yard: that is a duck raid).
export const threats = () => npc().parties.filter(p => p.to !== HOME && S.world.owned[p.to]);
const each = u => armyPower({ [u]: 100 }) / 100;
// A garrison 1.2x the party's strength always holds (npc.js), so that is the goal.
export const SAFE = 1.2;

// Who to send so a hex holds against party p: nearest first, strongest crew first, only those that get there in time.
export function defendPlan(k, p, now = Date.now()) {
  let need = Math.ceil(p.power * SAFE) - holdPower(k) - armyPower(marchingTo(k));
  const sends = [], gap = Math.max(0, need);
  if (need <= 0) return { gap: 0, need: 0, sends };
  const busy = new Set(threats().map(x => x.to));
  const from = [HOME, ...Object.keys(S.garrison)].filter(f => f !== k && !busy.has(f) && armyRoom(armyAt(f)) && now + marchTime(f, k) * 1000 < p.eta).sort((a, b) => isRally(a) - isRally(b) || marchTime(a, k) - marchTime(b, k)); // the big army goes last
  for (const f of from) {
    if (need <= 0) break;
    const a = armyAt(f), g = {};
    for (const u of UNIT_ORDER.filter(u => a[u] > 0).sort((x, y) => each(y) - each(x))) {
      const n = Math.min(a[u], Math.ceil(need / Math.max(.1, each(u))));
      if (n) { g[u] = n; need -= n * each(u); }
      if (need <= 0) break;
    }
    if (armyRoom(g)) sends.push({ from: f, units: g });
  }
  return { gap, need: Math.max(0, Math.ceil(need)), sends };
}
export function defend(k, p) {
  const pl = defendPlan(k, p); let n = 0;
  for (const s of pl.sends) if (sendMarch(s.from, k, s.units)) n += armyRoom(s.units);
  return { n, short: pl.need };
}

// Fill the Yard bunks and every barracks with your last Troop Maker mix (or the first crew you have), as Snacks allow.
export function trainPlan() {
  const open = UNIT_ORDER.filter(u => lvOf('lawn') >= U[u].lawn), rows = [];
  if (!open.length) return { rows, n: 0, cost: 0 };
  const w = {}; for (const u of open) w[u] = (S.mix && S.mix[u]) || 0;
  if (!open.some(u => w[u])) w[open[0]] = 1;
  const use = open.filter(u => w[u]), sw = use.reduce((s, u) => s + w[u] * U[u].house, 0);
  let snacks = S.res.snacks, n = 0, cost = 0;
  for (const k of [HOME, ...mine()]) {
    if (k !== HOME && (!barrLv(k) || (S.barr[k] && S.barr[k].up))) continue;
    let left = roomLeft(k === HOME ? null : k); if (left <= 0 || snacks <= 0) continue;
    const g = {};
    for (const u of use) { const c = Math.floor(left * w[u] / sw); if (c) g[u] = c; }
    let used = use.reduce((s, u) => s + (g[u] || 0) * U[u].house, 0);
    for (const u of [...use].sort((a, b) => U[a].house - U[b].house)) while (used + U[u].house <= left) { g[u] = (g[u] || 0) + 1; used += U[u].house; }
    for (const u in g) { const c = Math.min(g[u], Math.floor(snacks / U[u].cost)); if (c) { g[u] = c; snacks -= c * U[u].cost; cost += c * U[u].cost; n += c; } else delete g[u]; }
    if (Object.keys(g).length) rows.push({ k, units: g });
  }
  return { rows, n, cost };
}
export function trainAll() {
  let n = 0;
  for (const r of trainPlan().rows) for (const u in r.units) n += train(u, r.units[u], r.k === HOME ? null : r.k);
  return n;
}
// Free crew that "Gather here" would move to the rally point.
export const freeForRally = () => { const busy = threats().map(p => p.to); return [HOME, ...Object.keys(S.garrison)].filter(f => f !== S.rally && !busy.includes(f)).reduce((n, f) => n + armyRoom(armyAt(f)), 0); };

// What a hex needs from you, most pressing first: 0 attack coming, 1 too full, 2 barracks idle, 3 fine.
function rowOf(k, P) {
  const p = P.find(x => x.to === k), g = S.garrison[k] || {}, used = armyRoom(g), rl = isRally(k), bl = barrLv(k), q = queueAt(k).length, over = overBy(k);
  const plan = p ? defendPlan(k, p) : null, idle = bl && !q && !(S.barr[k] && S.barr[k].up) && roomLeft(k) > 0;
  const tags = [];
  if (p) tags.push(`<em class="tag red">${p.kind === 'duck' ? 'Ducks' : 'Attack'} in ${time((p.eta - Date.now()) / 1000)}</em>`);
  if (rl) tags.push('<em class="tag gold">Rally point</em>');
  if (over) tags.push(`<em class="tag">Spreading out ${over}</em>`);
  if (q) tags.push(`<em class="tag">Training ${q}</em>`);
  else if (idle) tags.push('<em class="tag gold">Barracks free</em>');
  const right = p ? plan.gap > 0 ? `<button class="mini main" data-a="p:def:${k}">Defend</button>` : '<em class="tag green">Safe</em>' : '';
  const html = `<div class="ucard post" data-a="p:go:${k}">${icon(rl ? 'flag' : bl ? 'barr' : postLv(k) ? 'tower' : 'reinf', 36)}<div><b>${nameOf(k)}</b>${postLv(k) ? ` <small>Lv ${postLv(k)}</small>` : ''}<br><small>${rl ? `${used} crew` : `${used}/${garrisonCap(k)} room`} · strength <b>${holdPower(k)}</b></small><br>${tags.join(' ')}</div>${right ? `<div class="r">${right}</div>` : ''}</div>`;
  return { k, html, o: p ? 0 : over ? 1 : idle ? 2 : 3, s: holdPower(k) };
}

// o: { onGo(k) } opens a hex on the map.
export function outpostsMenu(o = {}) {
  const P = threats(), list = mine(), again = () => outpostsMenu(o);
  const rows = list.map(k => rowOf(k, P)).sort((a, b) => a.o - b.o || b.s - a.s);
  const army = armyPower(S.crew) + list.reduce((n, k) => n + armyPower(S.garrison[k]), 0) + S.marches.reduce((n, m) => n + armyPower(m.units), 0);
  const eat = eatRate(), inc = snackRate(), net = inc - eat, tp = trainPlan(), free = S.rally ? freeForRally() : 0;
  const need = P.filter(p => defendPlan(p.to, p).gap > 0);
  const jobs = [
    need.length ? `<div class="ucard row2 job red">${icon('shield', 36)}<div><b>Defend all</b><br><small>${need.length} ${need.length > 1 ? 'places are' : 'place is'} under threat. Sends the nearest crew that gets there in time.</small></div><div class="r"><button class="mini main" data-a="p:defall">Defend</button></div></div>` : '',
    `<div class="ucard row2 job">${icon('crew', 36)}<div><b>Train everywhere</b><br><small>${tp.n ? `${tp.n} crew across ${tp.rows.length} ${tp.rows.length > 1 ? 'places' : 'place'} · ${icon('snacks', 12)} ${fmt(tp.cost)}` : S.res.snacks < 20 ? 'Not enough Snacks right now.' : 'Every bunk and barracks is full or busy.'}</small></div><div class="r"><button class="mini ${tp.n ? 'main' : 'off'}" data-a="p:trainall">Train</button></div></div>`,
    S.rally ? `<div class="ucard row2 job">${icon('flag', 36)}<div><b>Gather at ${nameOf(S.rally)}</b><br><small>${free ? `${free} crew free to join your big army.` : 'Everyone free is already there.'}</small></div><div class="r"><button class="mini ${free ? 'main' : 'off'}" data-a="p:gather">Gather</button></div></div>` : '',
  ].join('');
  const head = `<div class="stats3"><div><small>Land</small><b>${list.length + 1}</b></div><div><small>Army</small><b>${fmt(army)}</b></div><div class="${net < 0 ? 'bad' : 'good'}"><small>Snacks/hr</small><b>${net < 0 ? '' : '+'}${fmt(net)}</b></div></div>
    <p class="sub c">Make ${fmt(inc)} · troops out here eat ${fmt(eat)}${net < 0 ? ` · <b>Snacks last about ${time(snackHours() * 3600)}.</b>` : ''}<br><small>Crew at home eat free. Full BBQ Pits feed the army first.</small></p>`;
  openSheet('Outposts', `${head}${jobs}${rows.length ? `<p><b>Your land</b> <small>needs you first at the top</small></p><div class="list">${rows.map(r => r.html).join('')}</div>` : '<p class="sub">Take some land on the Sprawl and it shows up here.</p>'}`, [], {
    wide: true, key: 'posts', pick: v => {
      if (v.startsWith('go:')) { closeSheet(); return o.onGo && o.onGo(v.slice(3)); }
      if (v.startsWith('def:')) {
        const k = v.slice(4), p = P.find(x => x.to === k); if (!p) return again();
        const r = defend(k, p); persist();
        if (r.n) { sfx('rally'); toast(r.short ? `${r.n} crew on the way. Still ${r.short} strength short, so Hold the Line there too.` : `${r.n} crew on the way. ${nameOf(k)} will hold.`); }
        else toast('Nobody free can get there in time. Hold the Line there.');
        return again();
      }
      if (v === 'defall') {
        let n = 0, short = 0; for (const p of need) { const r = defend(p.to, p); n += r.n; short += r.short ? 1 : 0; }
        persist(); if (n) sfx('rally');
        toast(n ? `${n} crew sent to defend.${short ? ` ${short} still need you to Hold the Line.` : ' Every place will hold.'}` : 'Nobody free can get there in time.');
        return again();
      }
      if (v === 'trainall') { const n = trainAll(); if (!n) return toast('No room or not enough Snacks.'); persist(); sfx('pop'); toast(`${n} crew in training across your land.`); return again(); }
      if (v === 'gather') { const n = rallyAll(S.rally, P.map(p => p.to)); persist(); if (n) sfx('rally'); toast(n ? `Rally! ${n} crew marching to ${nameOf(S.rally)}.` : 'Nobody free to move.'); return again(); }
    },
  });
}
