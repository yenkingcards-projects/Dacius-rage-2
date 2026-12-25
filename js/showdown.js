// Showdown: the turn-based screen. Tap one of yours, tap where to go, then Attack or Wait.
// Boss lairs on the Sprawl are won here, and skirmishes (Champions menu) are for practice and levels.
import { cheer } from './holidays.js';
import { cheerRow } from './merchant.js';
import { HERO_ORDER, UNIT_ORDER, LAIRS, VOID_LAIRS, RES_KEYS } from './data.js';
import { S, persist, gain, gainReward, heroX, fx as relics, findRelic, hasHero, heroLv, unitLv, lvOf, getWorld, nextSpeed, capOf } from './save.js';
import { Tactics, heroUnit, crewUnit, levelUp, GROUND, KINDS, BW, BH, MAX_TEAM, STATS, STAT_NAME, BRACE, dist } from './tactics.js';
import { V, toScreen, shake, label, edgeTint } from './view.js';
import { openSheet, closeSheet, toast, banner, showHud, floatText, fmt, sheetOpen, $, setHtml } from './ui.js';
import { icon, iconCanvas, drawUnit, heroCard, unitCard, duckCard, star, HOL } from './art.js';
import { puff, noise, rnd, mix, treePic, caustics, air, calm } from './light.js';
import Glass from './glass.js';
import { sfx } from './audio.js';
import { key, surround } from './world.js';
import { campFor, claimHex } from './conquer.js';
import { lootTotal } from './camp.js';
import { hash } from './rng.js';
import { VOID_BOSSES, finishExpedition, ascensionTactic, ECHO_ATTUNEMENTS } from './endgame.js';
import { relicRow } from './relicart.js';
import { questMenu } from './quests.js';

const TS = 48;
let go = null, ctx = null, tk = null, team = [], phase = 'me', sel = null, stops = [], from = null, aim = null, danger = null, look = null, q = [], wait = 0, barKey = '', done = false, anim = null, xpGot = {}, risky = new Set(), can = [];
export const showdown = { enter, exit, draw, update, tap, onBar, resize: fit, pick, get tk() { return tk; } };

function enter(nav, o) {
  go = nav; ctx = { ...o }; tk = null; done = false; q = []; wait = 0; anim = null; clear(); danger = null; look = null; barKey = ''; xpGot = {};
  if (o.tile) { const v = VOID_LAIRS.indexOf(o.tile.name), n = Math.max(0, LAIRS.indexOf(o.tile.name)); ctx.level = v >= 0 ? [9, 12, 14, 15][v] : [4, 7, 11, 15][n]; ctx.boss = o.tile.name; ctx.seed = o.tile.seed; } else if (o.expedition) { ctx.level = o.expedition.level; ctx.boss = o.expedition.boss; ctx.seed = o.expedition.seed; } else { ctx.level = o.skirm; ctx.boss = null; ctx.seed = hash(S.world.seed, 61, o.skirm); }
  $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden'); showHud(false);
  // start from a sensible team: your champions, then one of each of your strongest crew
  team = HERO_ORDER.filter(hasHero).sort((a, b) => heroLv(b) - heroLv(a)).slice(0, 4).map(id => 'h:' + id);
  const pool = UNIT_ORDER.filter(k => S.crew[k]).reverse();
  for (let n = 0; n < 3; n++) for (const k of pool) if (team.length < MAX_TEAM && S.crew[k] > n && count(k) === n && !(k === 'medic' && n)) team.push('c:' + k);
  fit(); prep();
}
function exit() { tk = null; $('#bbar').className = 'hidden'; $('#btop').classList.add('hidden'); showHud(true); }
const count = k => team.filter(t => t === 'c:' + k).length;
function fit() { V.iso = false; const W = BW * TS, H = BH * TS; V.cam.z = Math.min(V.W / (W + 12), (V.H - 260) / H); V.zmin = V.cam.z * .9; V.zmax = V.cam.z * 2; V.cam.x = W / 2; V.cam.y = H / 2 + Math.max(0, V.H / 2 - 78 - H * V.cam.z / 2) / V.cam.z; V.bounds = { x0: 0, y0: 0, x1: W, y1: H + 60 }; }
function prep() {
  const card = (v, img, name, lv, kind, n, have) => `<button class="hcard ${n ? 'on' : ''}" data-a="p:${v}"><img src="${img}" width="48" height="48" alt=""><b>${name}</b><small><b style="color:${KINDS[kind].col}">${KINDS[kind].name}</b> Lv ${lv}${have ? ` · ${n}/${Math.min(3, have)}` : ''}</small></button>`;
  const heroes = HERO_ORDER.filter(hasHero).map(id => { const u = heroUnit(id, S.hlv[id]); return card('h:' + id, heroCard(id, 48), u.name, u.lv, u.kind, team.includes('h:' + id) ? 1 : 0); }).join('');
  const crew = UNIT_ORDER.filter(k => S.crew[k]).map(k => { const u = crewUnit(k, unitLv(k), lvOf('lawn') || 1); return card('c:' + k, unitCard(k, 48), u.name, u.lv, u.kind, count(k), S.crew[k]); }).join('');
  let left = false; const back = () => { if (!left) { left = true; closeSheet(); leave(); } };
  openSheet(ctx.expedition ? `Echo Expedition ${ctx.expedition.stage}` : ctx.boss ? `Showdown: ${ctx.boss}` : `Skirmish ${ctx.level}`, `<p>${ctx.expedition ? `<b>${ctx.expedition.realm.name} · ${ctx.expedition.objective.title}</b> (level ${ctx.level}). ${ctx.expedition.objective.desc}` : ctx.boss ? `Beat <b>${ctx.boss}</b> (level ${ctx.level}) to win.` : `Beat every duck (level ${ctx.level}).`} Take your time, it's turn by turn.</p>
    ${VOID_BOSSES[ctx.boss] ? `<p class="hl">${VOID_BOSSES[ctx.boss].desc}</p>` : ''}
    ${ctx.expedition ? `<p class="hl"><b>${ctx.expedition.route === 'fracture' ? 'Fractured Path · ' : ''}${ctx.expedition.rule.name}</b>: ${ctx.expedition.rule.desc}${ctx.expedition.extra ? `<br><b>${ctx.expedition.extra.name}</b>: ${ctx.expedition.extra.desc}` : ''}</p>${ctx.expedition.attune ? `<p class="sub">Attuned: <b>${ECHO_ATTUNEMENTS[ctx.expedition.attune].name}</b> · ${ECHO_ATTUNEMENTS[ctx.expedition.attune].desc}</p>` : ''}` : ''}
    <p class="sub"><b>1.</b> Tap one of yours. <b>2.</b> Tap a blue tile to move, or tap a duck to walk up to it. <b>3.</b> Pick who to attack. You always see the result first.</p>
    <p class="sub"><b>Gang up:</b> each friend next to a duck makes your hits on it stronger. <b>Brace:</b> anyone who waits takes less damage. The ducks know these tricks too.</p>
    <p class="c"><b style="color:${KINDS.muscle.col}">Muscle</b> beats <b style="color:${KINDS.gadget.col}">Gadget</b> beats <b style="color:${KINDS.trick.col}">Trick</b> beats <b style="color:${KINDS.muscle.col}">Muscle</b></p>
    <p><b>Your team ${team.length}/${MAX_TEAM}</b> <small class="sub">Bonked champions recover. Bonked crew are gone.</small></p><div class="grid heroes">${heroes}${crew}</div>`,
    [{ label: 'Back', fn: back }, { label: `${icon('chess', 24)} Start!`, cls: 'main big', off: !team.length, fn: () => { left = true; closeSheet(); begin(); } }], { wide: true, onClose: back });
}
function leave(atlas = true) { const echo = !!ctx.expedition; go(ctx.tile ? 'map' : 'yard'); if (echo && atlas) questMenu('echo', go); }
function pick(v) {
  if (tk) return;
  const k = v.slice(2), full = team.length >= MAX_TEAM, drop = () => { team = team.filter(t => t !== v); };
  if (v[0] === 'h') { if (team.includes(v)) drop(); else if (full) return toast('Team is full. Tap someone to leave them home.'); else team.push(v); }
  else { const n = count(k); if (n >= Math.min(3, S.crew[k]) || (full && n)) drop(); else if (full) return toast('Team is full. Tap someone to leave them home.'); else team.push(v); }
  prep();
}
function begin() {
  const units = team.map(t => t[0] === 'h' ? heroUnit(t.slice(2), S.hlv[t.slice(2)]) : crewUnit(t.slice(2), unitLv(t.slice(2)), lvOf('lawn') || 1));
  for (const u of units) { if (u.hero) ascensionTactic(S, u); const k = u.hero ? heroX(u.hid || u.hero) : 1 + relics().crew; if (k > 1) { const n = Math.round(u.max * (k - 1) * .5); u.hp += n; u.max += n; if (!u.heal) u.pow += Math.round(u.pow * (k - 1) * .25); } }
  tk = new Tactics({ seed: ctx.seed, level: ctx.level, boss: ctx.boss, team: units, expedition: ctx.expedition });
  // a lair you have surrounded is easier: your whole side is stronger
  const sr = ctx.tile ? surround(getWorld(), S.world.owned, ctx.tile.q, ctx.tile.r) : { k: 0 };
  if (sr.k > 1) { for (const u of tk.side('crew')) { const b = sr.k - 1; if (!u.heal) u.pow += b; u.hp += b * 2; u.max += b * 2; } toast(`Lair surrounded ${sr.n}/${sr.of}: +${sr.k - 1} Power and +${(sr.k - 1) * 2} health for everyone.`); }
  for (const u of tk.units) { u.px = u.x; u.py = u.y; u.hit = 0; u.walk = 0; u.face = 1; }
  phase = 'me'; banner('Your turn'); $('#btop').classList.remove('hidden'); bar();
}
function clear() { sel = null; stops = []; from = null; aim = null; can = []; }

// ---- playing things out: a queue of small steps, one at a time ----
const say = (u, txt, col) => { const [x, y] = at(u.x, u.y); floatText(x, y - 46 * V.cam.z, txt, col); };
const at = (x, y) => toScreen((x + .5) * TS, (y + .86) * TS);
const walkTo = (u, x, y) => { const p = tk.path(u, x, y); u.x = x; u.y = y; if (p.length > 1) q.unshift({ t: p.length * .085, u, p }); };
function playFight(a, b) {
  const stage = tk.bossStage, log = tk.fight(a, b);
  // the log already holds the result; show health as each blow lands
  const start = new Map([[a, a.hp], [b, b.hp]]); for (const l of log) start.set(l.b, start.get(l.b) + l.dmg);
  for (const [u, hp] of start) { u.show = hp; u.keep = true; }
  for (const l of log) q.push({ t: .42, blow: l });
  if (stage !== tk.bossStage) q.push({ t: .85, start: () => { sfx('rally'); banner(tk.bossTitle() + '!'); } });
  q.push({ t: .12, fn: () => { for (const u of [a, b]) { u.keep = false; delete u.show; if (u.dead) u.hit = .4; } for (const u of [a, b]) if (u.hero && !u.dead) giveXp(u, tk.xpFor(u, log)); } });
}
function giveXp(u, n) {
  const up = S.hlv[u.hid] || (S.hlv[u.hid] = { lv: 1, xp: 0, add: {} }); up.xp += n; xpGot[u.hid] = (xpGot[u.hid] || 0) + n; say(u, `+${n} XP`, '#9adfff');
  while (up.xp >= 100) {
    up.xp -= 100; const got = levelUp(u.hid, up, Math.random);
    for (const s in got) { u[s] += got[s]; if (s === 'hp') u.max += got[s]; } u.lv = up.lv;
    q.push({ t: 1.5, start: () => { sfx('star'); banner(`${u.name} level ${up.lv}!<br><small style="font-size:18px">${STATS.filter(s => got[s]).map(s => STAT_NAME[s] + ' +1').join(' · ')}</small>`); } });
  }
  persist();
}
function act(u, t) { // after moving: hit, heal or wait
  if (!t) tk.wait(u);
  else if (u.heal && t.side === u.side) { const n = tk.mend(u, t); sfx('pop'); say(t, '+' + n, '#7aff8a'); if (u.hero) giveXp(u, 12); }
  else playFight(u, t);
}
function update(dt) {
  if (!tk) return; dt *= S.speed || 1;
  for (const u of tk.units) { if (u.hit > 0) u.hit -= dt; }
  if (q.length) {
    const s = q[0];
    if (!s.on) { s.on = true; s.max = s.t; if (s.start) s.start(); if (s.fn) s.fn(); if (s.blow) sfx('drop'); }
    s.t -= dt; const k = 1 - Math.max(0, s.t) / s.max;
    if (s.p) { const f = k * (s.p.length - 1), i = Math.min(s.p.length - 2, Math.floor(f)), a = s.p[i], b = s.p[i + 1]; s.u.px = a[0] + (b[0] - a[0]) * (f - i); s.u.py = a[1] + (b[1] - a[1]) * (f - i); s.u.walk += dt * 14; }
    if (s.blow && !s.hitDone && k > .4) { const l = s.blow; s.hitDone = true; if (l.hit) { l.b.show = l.hp; l.b.hit = .15; sfx(l.ko ? (l.b.side === 'duck' ? 'quack' : 'oof') : 'thud'); say(l.b, l.crit ? `RAGE ${l.dmg}!` : String(l.dmg), l.crit ? '#ff8a3a' : '#fff'); if (l.crit || l.ko) shake(6); } else { sfx('whoosh'); say(l.b, 'Miss', '#c8d0d8'); } }
    anim = s.blow ? { a: s.blow.a, b: s.blow.b, k: Math.sin(Math.min(1, k * 1.3) * Math.PI) } : null;
    if (s.t <= 0) { if (s.p) { s.u.px = s.u.x; s.u.py = s.u.y; } q.splice(q.indexOf(s), 1); anim = null; bar(); }
    return;
  }
  if (tk.over) { if (!done) { done = true; setTimeout(results, 700); } return; }
  if (phase === 'me') { if (!sel && !sheetOpen() && tk.side('crew').every(u => u.acted)) endTurn(); return; }
  if ((wait -= dt) > 0) return;
  const u = tk.side('duck').find(u => !u.acted);
  if (!u) { const before = tk.reinforcements, anchor = tk.anchor?.progress; tk.begin('crew'); phase = 'me'; if (danger) danger = threats();
    banner(tk.reinforcements > before ? 'Echo reinforcements!' : tk.anchor?.progress > anchor ? tk.objectiveStatus() : `Turn ${tk.turn}`); sfx('rally'); return bar(); }
  const a = tk.think(u), moved = a.x !== u.x || a.y !== u.y;
  if (moved) { walkTo(u, a.x, a.y); u.x = a.x; u.y = a.y; }
  if (a.t) q.push({ t: .01, fn: () => act(u, a.t) }); else tk.wait(u);
  wait = moved || a.t ? .18 : 0;
}
function endTurn() { clear(); phase = 'duck'; wait = .7; tk.begin('duck'); banner('Ducks\' turn'); bar(); }
const threats = () => { const s = new Set(); for (const u of tk.side('duck')) for (const k of tk.threat(u)) s.add(k); return s; };

// ---- input ----
function tap(wx, wy) {
  if (!tk || q.length || phase !== 'me' || tk.over) return;
  const x = Math.floor(wx / TS), y = Math.floor(wy / TS); if (x < 0 || y < 0 || x >= BW || y >= BH) { undo(); return bar(); }
  const o = tk.at(x, y); sfx('tap'); look = o;
  if (aim) { if (o === aim) return strike(); if (o && tk.targets(sel).includes(o)) { aim = o; return bar(); } if (o !== sel) undo(); return bar(); }
  if (sel && from) { // already moved: pick a target, or tap elsewhere to take the move back
    if (o && o !== sel && tk.targets(sel).includes(o)) { aim = o; return bar(); }
    if (o === sel) return bar();
    undo(); return bar();
  }
  if (sel) {
    if (o === sel) { move(x, y); return bar(); } // stay put and choose
    const heals = sel.heal && o && o.side === 'crew' && o.hp < o.max;
    if (o && (o.side === 'duck' && !sel.heal || heals)) { // tap a target: walk to the best spot in reach and line it up
      const p = stops.filter(p => tk.targets(sel, p).includes(o)).sort((a, b) => spot(b, o) - spot(a, o))[0];
      if (p) { move(p.x, p.y); aim = o; return bar(); }
    }
    if (!o && stops.some(p => p.x === x && p.y === y)) { move(x, y); return bar(); }
  }
  clear(); if (o && o.side === 'crew' && !o.acted) { pickUnit(o); }
  bar();
}
const spot = (p, o) => { const f = tk.forecast(sel, o, p), g = GROUND[tk.m[p.y][p.x]]; return (f.foe ? -f.foe.dmg * f.foe.hit / 100 : 8) + g.def * 2 + g.avo / 10 - dist(p, sel) * .1; };
function pickUnit(u) {
  sel = u; stops = tk.stops(u); risky = threats();
  // everyone this unit could reach and hit this turn, with the best result
  can = []; if (!u.heal) for (const o of tk.side('duck')) { const p = stops.filter(p => tk.targets(u, p).includes(o)).sort((a, b) => spot(b, o) - spot(a, o))[0]; if (p) can.push({ o, f: tk.forecast(u, o, p) }); }
}
// How good an attack is: the damage it should do against what comes back.
const worth = f => { const s = o => o ? Math.min(99, o.dmg * (o.twice ? 2 : 1)) * o.hit / 100 : 0; return s(f.me) - s(f.foe) * .8; };
const kills = (f, o) => !(o.boss && tk.bossStage === 1) && f.me && f.me.dmg * (f.me.twice ? 2 : 1) >= o.hp;
// After a move, anyone in reach is lined up right away, best target first.
function move(x, y) {
  from = [sel.x, sel.y]; if (x !== sel.x || y !== sel.y) walkTo(sel, x, y);
  const l = tk.targets(sel), v = o => sel.heal ? o.max - o.hp : worth(tk.forecast(sel, o)) + (kills(tk.forecast(sel, o), o) ? 50 : 0);
  aim = l.sort((a, b) => v(b) - v(a))[0] || null;
}
function undo() { if (sel && from) { [sel.x, sel.y] = from; sel.px = sel.x; sel.py = sel.y; } clear(); }
function strike() { const u = sel, t = aim; clear(); act(u, t); if (danger) danger = threats(); bar(); }
function onBar(a) {
  if (!tk || tk.over) return; sfx('tap');
  if (a === 'end') return openSheet('Leave the Showdown?', '<p>You keep the XP you earned, but the fight starts over next time.</p>', [{ label: 'Keep fighting', cls: 'main', fn: closeSheet }, { label: 'Leave', cls: 'danger', fn: () => { settle(); closeSheet(); leave(); } }]);
  if (a === 'danger') { danger = danger ? null : threats(); return bar(); }
  if (a === 'speed') { nextSpeed(); return bar(); }
  if (q.length || phase !== 'me') return;
  if (a.startsWith('t:')) { const o = tk.units[+a.slice(2)]; if (sel && tk.targets(sel).includes(o)) aim = look = o; return bar(); }
  if (a === 'next') { const l = tk.side('crew').filter(u => !u.acted); if (l.length) { clear(); pickUnit(l[0]); look = l[0]; } return bar(); }
  if (a === 'turn') { undo(); for (const u of tk.side('crew')) if (!u.acted) tk.wait(u); return endTurn(); }
  if (a === 'hit' && aim) return strike();
  if (a === 'no') { undo(); return bar(); }
  if (a === 'wait' && sel) { const u = sel; clear(); tk.wait(u); say(u, 'Brace!', '#9adfff'); if (danger) danger = threats(); return bar(); }
}

function bar() {
  if (!tk) return;
  const bb = $('#bbar'), name = (u, c) => `<b class="${c}">${u.name}</b>`, left = tk.side('crew').filter(u => !u.acted).length; let h = '';
  const btn = (a, txt, cls = '', ic = '') => `<button data-b="${a}" class="wide t ${cls}">${ic}<small style="font-size:13px">${txt}</small></button>`;
  const who = o => o.hero ? heroCard(o.hid, 34) : o.side === 'duck' ? duckCard(o.type, 34) : unitCard(o.type, 34);
  // more than one in reach: a button for each, with what would happen
  const picks = () => { const l = tk.targets(sel); return l.length < 2 ? '' : l.slice(0, 5).map(o => { const f = sel.heal ? null : tk.forecast(sel, o); return `<button data-b="t:${o.id}" class="foe t ${o === aim ? 'on' : ''}"><img src="${who(o)}" width="34" height="34" alt="${o.name}"><small>${f ? kills(f, o) ? 'KO!' : `${f.me.dmg}${f.me.twice ? ' x2' : ''} dmg` : `+${Math.min(sel.heal, o.max - o.hp)}`}</small></button>`; }).join(''); };
  if (aim && sel && sel.heal) h = `<div class="panel c">${name(sel, '')} heals ${name(aim, '')} for <b>${Math.min(sel.heal, aim.max - aim.hp)}</b></div>` + picks() + btn('hit', 'Heal', 'go') + btn('wait', 'Brace') + btn('no', 'Undo');
  else if (aim && sel) {
    const f = tk.forecast(sel, aim), ko = kills(f, aim), dies = f.foe && !(ko && f.me.hit > 80) && f.foe.dmg * (f.foe.twice ? 2 : 1) >= sel.hp, w = worth(f), [cls, word] = ko ? ['good', f.me.hit > 80 ? 'Knock-out!' : 'Could knock it out'] : dies ? ['bad', 'Risky! You could get bonked'] : w > 1 ? ['good', 'Good attack'] : w > -.6 ? ['ok', 'Even trade'] : ['bad', 'Bad trade'];
    const dm = o => `<b>${o.dmg}${o.twice ? ' x2' : ''}</b> damage, <b>${o.hit}%</b> to hit`;
    const tips = [f.me.tri > 0 ? `${KINDS[sel.kind].name} beats ${KINDS[aim.kind].name}` : f.me.tri < 0 ? `${KINDS[aim.kind].name} beats ${KINDS[sel.kind].name}. Try someone else` : '', f.me.gang ? `Gang up: +${f.me.gang * 10}% hit, +${f.me.gang} damage` : '', f.me.brace ? 'It is braced' : '', f.me.crit ? `${f.me.crit}% chance of a triple Rage hit` : ''].filter(Boolean).join(' · ');
    h = `<div class="panel duel"><span class="v ${cls}">${word}</span><br>${name(sel, 'me')} (${sel.hp} HP) hits ${name(aim, 'foe')} (${aim.hp} HP): ${dm(f.me)}<br>${f.foe ? `It hits back: ${dm(f.foe)}` : '<b>It can\'t hit back from here.</b>'}${tips ? `<br><small>${tips}</small>` : ''}</div>` + picks() + btn('hit', 'Attack!', 'go', icon('raid', 24)) + btn('wait', 'Brace') + btn('no', 'Undo');
  } else if (sel && from) h = `<div class="panel c"><b>Nobody in reach from here.</b> Brace to take ${BRACE} less damage a hit until your next turn. <br><small>${ground(sel)}</small></div>` + btn('wait', 'Brace here', 'go') + btn('no', 'Undo');
  else {
    const u = sel || (look && !look.dead ? look : null);
    const tip = sel ? can.length ? `<b>Tap a marked duck to attack it</b>, or a blue tile to move. Tiles with a red corner are in duck reach.` : sel.heal ? 'Tap a hurt friend to heal, or a blue tile to move.' : 'Nobody in reach this turn. Tap a blue tile to move. Tiles with a red corner are in duck reach.' : phase !== 'me' ? 'The ducks are moving.' : u && u.side === 'duck' ? 'Red tiles are where this duck can hit.' : left ? '<b>Tap one of your crew</b> with a gold ring.' : '';
    h = `<div class="panel">${u ? `<div class="row"><img src="${who(u)}" width="40" height="40" alt=""><div><b>${u.name}</b> Lv ${u.lv} · <b style="color:${KINDS[u.kind].col}">${KINDS[u.kind].name}</b> · ${u.hp}/${u.max} HP${u.brace ? ' · <b>Braced</b>' : ''}<br><small>Power ${u.heal ? 'heals ' + u.heal : u.pow} · Skill ${u.skl} · Speed ${u.spd} · Guard ${u.def} · Range ${u.rng[0] === u.rng[1] ? u.rng[0] : u.rng.join('–')}${u.fly ? ' · Flies' : ''}</small><br><small>${ground(u)}</small></div></div>` : ''}<div class="c">${tip}</div></div>`
      + (left && !sel ? btn('next', 'Next crew', 'go') : '') + (sel ? btn('wait', 'Brace') + btn('no', 'Back') : btn('turn', `End turn${left ? ` (${left})` : ''}`, left ? '' : 'go') + btn('danger', danger ? 'Hide danger' : 'Danger') + `<button data-b="speed" class="sp t">${icon('speed', 20)}<small>x${S.speed || 1}</small></button>` + btn('end', 'Leave', 'end'));
  }
  if (h !== barKey) { barKey = h; bb.innerHTML = h; bb.className = 'wrap tac'; }
  setHtml($('#btop'), `<div class="loot"><b>${ctx.expedition ? ctx.expedition.objective.title : tk.boss ? (tk.bossTitle() || 'Beat the boss') : 'Beat every duck'}</b><div><small>${tk.objectiveStatus()}</small></div></div><div class="mid"><div class="pct t">Turn ${tk.turn}</div><small class="t">3 ducks: ${tk.par} turns, 0 lost</small></div><div class="tm"><small>Phase</small><b class="t" style="color:${phase === 'me' ? '#8fd0ff' : '#ff9a7a'}">${phase === 'me' ? 'You' : 'Ducks'}</b></div>`);
}
const ground = u => { const g = GROUND[tk.m[u.y][u.x]]; return u.fly ? 'Flying: no ground bonus' : `${g.name}${g.avo ? `: ${g.avo}% harder to hit, +${g.def} Guard${g.heal ? ', heals each turn' : ''}` : ''}`; };

// ---- results ----
function settle() { for (const u of tk.lost) if (!u.hero) S.crew[u.type] = Math.max(0, (S.crew[u.type] || 0) - 1); tk.lost = []; persist(); }
function results() {
  if (!tk) return;
  const win = tk.win, t = ctx.tile, lost = tk.lost.map(u => u.name), stars = !win ? 0 : 1 + (lost.length ? 0 : 1) + (tk.turn <= tk.par ? 1 : 0); let loot = {}, gold = 0, extra = '';
  settle(); $('#bbar').className = 'hidden';
  if (win) {
    S.stats.shows = (S.stats.shows || 0) + 1; S.stats.ducks += tk.units.filter(u => u.side === 'duck' && u.dead).length;
    if (t) { const k = key(t.q, t.r); claimHex(k); S.stats.wins++; S.stats.raids++; S.stats.lairs = (S.stats.lairs || 0) + 1; S.stats.stars += stars; loot = lootTotal(campFor(t)); for (const r in loot) loot[r] = Math.round(loot[r] * (1 + relics().loot)); loot = gain(loot); gold = 5 + stars; extra = `${relicRow(findRelic(.5))}<p class="hl c">Lair claimed!</p><p class="c">${t.name} waddles off in a huff. "This is not over!"</p>`; }
    else if (ctx.expedition) {
      const reward = finishExpedition(S, ctx.expedition.stage, stars, ctx.expedition.route);
      if (reward) {
        const v = Math.round(capOf() * reward.crate);
        loot = gainReward({ planks: v, bolts: v, snacks: v });
        // finishExpedition applies gold and Rank points exactly once.
        gold = reward.gold;
        extra = `<p class="hl c">Echo Expedition ${ctx.expedition.stage} cleared!</p><p class="c">+${reward.rxp} Rage Rank points · <b style="color:#d5b7ff">+${reward.shards} Echo Shards</b>${reward.seal ? ' · ♛ Warden Seal!' : ''}. The next expedition awaits.</p>${reward.relic ? relicRow(findRelic(.75)) : ''}`;
      } else extra = '<p class="sub c">Already cleared. No duplicate expedition reward.</p>';
    }
    else { const v = Math.round(80 * Math.pow(ctx.level, 1.2)); loot = gain({ planks: v, bolts: v, snacks: v }); gold = stars === 3 ? 1 : 0; S.skirm = Math.max(S.skirm, ctx.level + 1); }
    if (!ctx.expedition) S.gold += gold;
  } else if (ctx.expedition) extra = '<p class="sub c">The Echo Atlas remembers your progress. Retry this route, or choose the other path.</p>';
  else extra = '<p class="sub c">Forests and forts make you harder to hit. Let the ducks come to you, and check Danger before you move.</p>';
  persist();
  const xp = Object.entries(xpGot).map(([id, n]) => `<span><img src="${heroCard(id, 36)}" width="36" height="36" alt=""><em>Lv ${heroLv(id)}</em></span>`).join('');
  openSheet(win ? 'Showdown won!' : 'Beaten back', `<div class="bigstars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">${icon('rduck', 54)}</span>`).join('')}</div>${win ? `<div class="lootrow">${RES_KEYS.map(r => `<span>${icon(r, 26)} ${fmt(loot[r] || 0)}</span>`).join('')}${gold ? `<span>${icon('gold', 26)} ${gold}</span>` : ''}</div>` : ''}${cheerRow(cheer('show', win, { tried: tk.turn > 3 }))}${extra}
    <div class="queue" style="justify-content:center">${xp}</div><p class="sub c">${lost.length ? 'Bonked: ' + lost.join(', ') + '.' : 'Everyone made it home.'}</p>`,
    [{ label: ctx.expedition ? 'Echo Atlas' : t ? 'World map' : 'Back to Yard', cls: t || ctx.expedition && win ? 'main' : '', fn: () => { closeSheet(); leave(); } }, ...(t && win || ctx.expedition && win ? [] : [{ label: win ? `Skirmish ${ctx.level + 1}` : 'Try again', cls: 'main', fn: () => { closeSheet(); go('tac', t ? { tile: t } : ctx.expedition ? { expedition: ctx.expedition } : { skirm: win ? ctx.level + 1 : ctx.level }); } }])], { cls: 'results' + (win ? '' : ' lose') });
  if (win) sfx('cheer');
}

// ---- drawing ----
// The whole board is painted once per match: grass with grain, trees and hills with height and soft shadows, one joined-up lake.
const PX = 96, MX = 1, MY = 5; // pixels per tile, and the tiles of woods painted round the board
let board = null, boardK = '', lake = null;
function boardPic() {
  const echo = ctx.expedition, tint = echo?.realm.col, snow = !echo && !!HOL.snow, k = (echo?.realm.id || '') + tk.m.map(r => [...r].join('')).join('') + snow; if (k === boardK) return board; boardK = k;
  const W = (BW + MX * 2) * PX, H = (BH + MY * 2) * PX, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rnd(hash(BW, k.length, k.charCodeAt(5), k.charCodeAt(17)) || 5), at = (x, y) => (tk.m[y] || [])[x], inB = (x, y) => x >= 0 && y >= 0 && x < BW && y < BH;
  board = c; g.fillStyle = tint ? mix(tint, '#16132d', .76) : snow ? '#8ea6c8' : '#2f5a26'; g.fillRect(0, 0, W, H); g.translate(MX * PX, MY * PX);
  puff(g, BW * PX / 2, BH * PX / 2, BW * PX, tint || (snow ? '#c4d4ec' : '#5a9a3a'), .5);
  g.fillStyle = 'rgba(10,20,40,.35)'; g.fillRect(4, 4, BW * PX + 6, BH * PX + 10); g.fillStyle = snow ? '#7f95bc' : '#6a4a28'; g.fillRect(-5, -5, BW * PX + 10, BH * PX + 14); g.fillStyle = snow ? '#ffffff' : '#a8dc60'; g.fillRect(-5, -5, BW * PX + 10, 5);
  const each = f => { for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) f(x, y, at(x, y), x * PX, y * PX); };
  const near = (x, y, t) => [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([a, b]) => at(x + a, y + b) === t).length;
  // grass: a soft checker so squares still count, blotches, then tufts and flowers
  const G = echo ? ({ garden:['#4d916f','#418664'], shard:['#73618a','#69577f'], mirror:['#5a8297','#50788f'], cinder:['#8d6457','#82594e'] }[echo.realm.id]) : snow ? ['#e4edf9', '#d6e2f3'] : ['#8ccb58', '#7fbf4e']; each((x, y, t, X, Y) => { g.fillStyle = G[(x + y) & 1]; g.fillRect(X, Y, PX, PX); });
  g.save(); g.beginPath(); g.rect(0, 0, BW * PX, BH * PX); g.clip();
  for (let i = 0; i < 90; i++) puff(g, r() * BW * PX, r() * BH * PX, 50 + r() * 90, tint ? (i%2 ? tint : '#211d40') : snow ? (i % 2 ? '#ffffff' : '#9db6dc') : i % 2 ? '#c4ea68' : '#2f8038', .2);
  each((x, y, t, X, Y) => { if (t === 'F') { puff(g, X + PX / 2, Y + PX / 2, PX * .85, snow ? '#7f9cc0' : '#1f5a28', .5); } if (t === 'M') puff(g, X + PX / 2, Y + PX * .55, PX * .8, snow ? '#a8b4cc' : '#a88f58', .8); if (t === '#' || t === 'T') puff(g, X + PX / 2, Y + PX * .6, PX * .75, '#3a4a2a', .4); });
  for (let i = 0; i < 520; i++) { const x = r() * BW, y = r() * BH, q = 6 + r() * 6, t = at(x | 0, y | 0); if (t === 'W' || t === 'T' || t === '#') continue; const X = x * PX, Y = y * PX; g.lineWidth = 1.6; for (let j = -1; j < 2; j++) { g.strokeStyle = snow ? 'rgba(130,150,190,.55)' : j < 0 ? 'rgba(196,240,110,.75)' : 'rgba(40,110,44,.6)'; g.beginPath(); g.moveTo(X + j * 2, Y); g.quadraticCurveTo(X + j * 3, Y - q * .6, X + j * 5, Y - q); g.stroke(); } if (!snow && i % 9 === 0) { g.fillStyle = ['#fff', '#ffd84a', '#ffa0c4'][i % 3]; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(X + 9 + Math.cos(j * 1.26) * 3.4, Y - 4 + Math.sin(j * 1.26) * 3, 2.5, 0, 7); g.fill(); } g.fillStyle = '#e88a1a'; g.beginPath(); g.arc(X + 9, Y - 4, 2, 0, 7); g.fill(); } }
  // the lake: sandy bank, wet edge, deep middle, and the light that lies on it later in draw()
  lake = null; const wet = []; each((x, y, t) => { if (t === 'W') wet.push([x, y]); });
  if (wet.length) {
    const shape = (q, pad) => { q.beginPath(); for (const [x, y] of wet) {
      const w = (a, b) => at(x + a, y + b) === 'W' || !inB(x + a, y + b), l = w(-1, 0) ? 0 : pad, R = w(1, 0) ? 0 : pad, t = w(0, -1) ? 0 : pad, b = w(0, 1) ? 0 : pad, X0 = x * PX + l, Y0 = y * PX + t, X1 = (x + 1) * PX - R + (R ? 0 : .6), Y1 = (y + 1) * PX - b + (b ? 0 : .6);
      // each corner: rounded off where two banks meet, nibbled where only the slanted neighbour is land
      const cn = (p, o, a, d) => p && o ? [26, 0] : !p && !o && !w(a, d) ? [pad, pad] : [0, 0], A = cn(l, t, -1, -1), B = cn(R, t, 1, -1), C = cn(R, b, 1, 1), D = cn(l, b, -1, 1);
      q.moveTo(X0 + A[0], Y0); q.lineTo(X1 - B[0], Y0); q.quadraticCurveTo(X1 - B[1], Y0 + B[1], X1, Y0 + B[0]); q.lineTo(X1, Y1 - C[0]); q.quadraticCurveTo(X1 - C[1], Y1 - C[1], X1 - C[0], Y1); q.lineTo(X0 + D[0], Y1); q.quadraticCurveTo(X0 + D[1], Y1 - D[1], X0, Y1 - D[0]); q.lineTo(X0, Y0 + A[0]); q.quadraticCurveTo(X0 + A[1], Y0 + A[1], X0 + A[0], Y0);
    } };
    g.fillStyle = snow ? '#8ba0c4' : '#7a5c30'; shape(g, 2); g.fill(); g.fillStyle = snow ? '#f4f8ff' : '#dcbc78'; shape(g, 5); g.fill(); g.fillStyle = '#16406e'; shape(g, 11); g.fill();
    const m = document.createElement('canvas'); m.width = BW * PX; m.height = BH * PX; const q = m.getContext('2d'); q.fillStyle = '#2c86c4'; shape(q, 12); q.fill(); q.globalCompositeOperation = 'source-atop';
    for (const [x, y] of wet) { const n = near(x, y, 'W'); puff(q, (x + .5) * PX, (y + .55) * PX, PX * (.5 + n * .09), '#0f4a8a', .6); if (at(x, y - 1) !== 'W') { const e = q.createLinearGradient(0, y * PX + 10, 0, y * PX + 46); e.addColorStop(0, 'rgba(6,20,50,.6)'); e.addColorStop(1, 'rgba(6,20,50,0)'); q.fillStyle = e; q.fillRect(x * PX, y * PX, PX, 50); } puff(q, (x + .3 + r() * .4) * PX, (y + .8) * PX, PX * .4, '#7fd8f0', .5); }
    // what stands right behind the water hangs upside down in it
    for (const [x, y] of wet) if (at(x, y - 1) === 'F' || y === 0) { q.save(); q.globalAlpha = .4; q.translate((x + .5) * PX, y * PX + 8); q.scale(1, -.8); q.drawImage(treePic('oak', x % 4, snow, false, 2), -PX * .5, -PX * 1.12, PX, PX * 1.25); q.restore(); }
    q.globalCompositeOperation = 'source-over'; g.drawImage(m, 0, 0);
    lake = document.createElement('canvas'); lake.width = m.width / 2; lake.height = m.height / 2; const lq = lake.getContext('2d'); lq.scale(.5, .5); lq.fillStyle = '#fff'; shape(lq, 13); lq.fill(); lake.wet = wet;
  }
  g.restore();
  // paving, and grain over everything flat
  const slab = (X, Y, w, h, c1, R = 6) => { const q = g.createLinearGradient(X, Y, X + w * .5, Y + h); q.addColorStop(0, mix(c1, '#fff4d8', .4)); q.addColorStop(.5, c1); q.addColorStop(1, mix(c1, '#1a1440', .32)); g.fillStyle = 'rgba(16,14,40,.75)'; g.beginPath(); g.roundRect(X - 1.5, Y - 1.5, w + 3, h + 3, R + 1); g.fill(); g.fillStyle = q; g.beginPath(); g.roundRect(X, Y, w, h, R); g.fill(); g.fillStyle = 'rgba(255,250,230,.4)'; g.fillRect(X + R, Y + 1, w - R * 2, 2); };
  each((x, y, t, X, Y) => { if (t !== 'T') return; puff(g, X + PX / 2 + 6, Y + PX / 2 + 8, PX * .7, '#101a30', .5); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) slab(X + 7 + i * 28, Y + 7 + j * 28, 26, 26, (i + j) % 2 ? '#b8ac9a' : '#cabfae', 4); for (const [a, b] of [[4, 4], [68, 4], [4, 68], [68, 68]]) { puff(g, X + a + 18, Y + b + 20, 20, '#101a30', .6); slab(X + a, Y + b - 6, 24, 26, '#9a90a0', 5); g.fillStyle = '#3a8ae0'; g.beginPath(); g.moveTo(X + a + 12, Y + b - 2); g.lineTo(X + a + 19, Y + b + 6); g.lineTo(X + a + 12, Y + b + 14); g.lineTo(X + a + 5, Y + b + 6); g.fill(); } if (snow) { g.fillStyle = '#fff'; for (const [a, b] of [[4, 4], [68, 4], [4, 68], [68, 68]]) { g.beginPath(); g.ellipse(X + a + 12, Y + b - 5, 12, 5, 0, 0, 7); g.fill(); } } });
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .26; g.fillStyle = g.createPattern(noise(256, 3), 'repeat'); g.fillRect(-MX * PX, -MY * PX, W, H); g.restore();
  // a hint of the squares
  g.strokeStyle = snow ? 'rgba(60,80,130,.16)' : 'rgba(20,50,10,.2)'; g.lineWidth = 2; g.beginPath(); for (let x = 1; x < BW; x++) { g.moveTo(x * PX, 0); g.lineTo(x * PX, BH * PX); } for (let y = 1; y < BH; y++) { g.moveTo(0, y * PX); g.lineTo(BW * PX, y * PX); } g.stroke();
  // everything that stands up, back to front, each with a long soft shadow to the lower right
  const lay = (X, Y, w, h) => { g.save(); g.translate(X, Y); g.transform(1, 0, 1.1, .32, 0, 0); puff(g, 0, -h * .1, w, '#0c1630', .62); puff(g, h * .28, h * .5, w * .8, '#0c1630', .4); g.restore(); };
  const tree = (kind, v, X, Y, h) => { lay(X, Y, h * .3, h * .6); g.drawImage(treePic(kind, v, snow, false, 2), X - h * .4, Y - h * .925, h * .8, h); };
  const peak = (X, Y, w, h, v) => { lay(X, Y - 2, w * 1.05, h); const L = [[-w, 0], [-w * .62, -h * .4], [-w * .3, -h * .66], [0, -h]], M2 = [[w * .16, -h * .62], [-w * .06, -h * .34], [w * .14, 0]], Rr = [[w * .34, -h * .6], [w * .66, -h * .34], [w, 0]]; const poly = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(X + a, Y + b) : g.moveTo(X + a, Y + b)); g.fill(); }; const lit = g.createLinearGradient(X - w, Y - h, X, Y); lit.addColorStop(0, snow ? '#e8eef8' : '#e8d0a0'); lit.addColorStop(1, snow ? '#9aa8c0' : '#a8875a'); const dk = g.createLinearGradient(X, Y - h, X + w, Y); dk.addColorStop(0, snow ? '#8090b0' : '#8a6a50'); dk.addColorStop(1, snow ? '#566488' : '#54405a'); g.lineJoin = 'round'; g.strokeStyle = '#2a1c2c'; g.lineWidth = 5; g.beginPath(); [...L, ...Rr].forEach(([a, b], i) => i ? g.lineTo(X + a, Y + b) : g.moveTo(X + a, Y + b)); g.closePath(); g.stroke(); poly([...L, ...M2], lit); poly([[0, -h], ...M2, ...[...Rr].reverse()], dk); g.strokeStyle = 'rgba(40,20,40,.3)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = -w * (.7 - i * .2 - v * .05), b = -h * (.14 + i * .12); g.beginPath(); g.moveTo(X + a, Y + b); g.lineTo(X + a + 9, Y + b + 8); g.stroke(); } if (snow || h > PX * .7) { poly([[-w * .2, -h * .77], [0, -h], [w * .22, -h * .74], [w * .1, -h * .7], [w * .04, -h * .78], [-w * .05, -h * .66], [-w * .1, -h * .76]], '#ffffff'); poly([[0, -h], [w * .22, -h * .74], [w * .1, -h * .7], [w * .04, -h * .78]], '#b8c8ea'); } g.strokeStyle = 'rgba(180,220,255,.5)'; g.beginPath(); Rr.forEach(([a, b], i) => i ? g.lineTo(X + a - 2, Y + b + 1) : g.moveTo(X + a - 2, Y + b)); g.stroke(); };
  for (let i = 0; i < (MX * 2 + BW) * MY * 2.2; i++) { const X = (r() * (BW + 2) - 1) * PX, Y = (-MY + i / ((MX * 2 + BW) * 2.2)) * PX + r() * 20; if (Y < -14) tree(r() < .4 ? 'pine' : 'oak', i % 4, X, Y, PX * (1.1 + r() * .4)); }
  { const q = g.createLinearGradient(0, -MY * PX, 0, 0); q.addColorStop(0, 'rgba(14,24,50,.55)'); q.addColorStop(1, 'rgba(14,24,50,0)'); g.fillStyle = q; g.fillRect(-MX * PX, -MY * PX, W, MY * PX); }
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const t = at(x, y), X = x * PX, Y = y * PX, v = (x * 7 + y * 3) % 4;
    if (t === 'F') { const kind = (x * 5 + y) % 3 ? 'oak' : 'pine'; tree(kind, v, X + 30 + v * 2, Y + 50, PX * .78); tree(kind === 'oak' && v === 1 ? 'pine' : kind, (v + 1) % 4, X + 68, Y + 62, PX * .74); tree('oak', (v + 2) % 4, X + 34, Y + 86, PX * .62); }
    if (t === 'M') { peak(X + 60, Y + 74, 38, PX * .8, v); peak(X + 32, Y + 86, 30, PX * .55, v + 1); }
    if (t === '#') { lay(X + PX / 2, Y + 82, PX * .5, PX * .7); g.fillStyle = 'rgba(16,14,40,.8)'; g.beginPath(); g.roundRect(X + 5, Y + 9, 86, 78, 8); g.fill(); for (let j = 0; j < 3; j++) for (let i = 0; i < 2 + (j & 1); i++) { const w = j & 1 ? 26 : 40; slab(X + 8 + i * (w + 2), Y + 30 + j * 19, w, 17, ['#8a8c9a', '#9a9aa6', '#7f8294'][(i + j + v) % 3], 4); } slab(X + 7, Y + 11, 82, 18, '#b4b6c2', 6); if (snow) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(X + 7, Y + 7, 82, 13, 7); g.fill(); } else { g.fillStyle = '#6ab040'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(X + 14 + i * 7 + v * 6, Y + 13, 6, 3.6, 0, 0, 7); g.fill(); } g.fillStyle = '#4a8a34'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(X + 18 + i * 10 + v * 6, Y + 18 + i % 2 * 3, 3, 6, 0, 0, 7); g.fill(); } } }
  }
  for (let i = 0; i < (MX * 2 + BW) * MY * 2; i++) { const X = (r() * (BW + 2) - 1) * PX, Y = (BH + 1.35 + i / ((MX * 2 + BW) * 2)) * PX; tree(r() < .4 ? 'pine' : 'oak', i % 4, X, Y, PX * (1.1 + r() * .4)); }
  { const q = g.createLinearGradient(0, BH * PX, 0, (BH + MY) * PX); q.addColorStop(0, 'rgba(14,24,50,0)'); q.addColorStop(1, 'rgba(14,24,50,.7)'); g.fillStyle = q; g.fillRect(-MX * PX, BH * PX, W, MY * PX); }
  return board;
}
// Light nets and glints that move over the lake.
let sheen = null;
function lakeLight(g, ox, oy, s) {
  if (!lake || Glass.gear > 2) return; const w = lake.width, h = lake.height; if (!sheen) sheen = document.createElement('canvas'); if (sheen.width !== w || sheen.height !== h) { sheen.width = w; sheen.height = h; }
  const q = sheen.getContext('2d'), t = calm ? 0 : V.t; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h); caustics(q, 0, 0, w, h, t, .5, 84, .8);
  q.fillStyle = 'rgba(255,252,230,.9)'; for (let i = 0; i < lake.wet.length * 2; i++) { const [x, y] = lake.wet[i >> 1], a = Math.max(0, Math.sin(t * 1.6 + i * 2.3)); if (a < .1) continue; q.globalAlpha = a; q.beginPath(); q.ellipse((x + .25 + (i * 37 % 50) / 100 + Math.sin(t * .5 + i) * .05) * PX / 2, (y + .25 + (i * 53 % 50) / 100) * PX / 2, 6 * a, 1.1, 0, 0, 7); q.fill(); } q.globalAlpha = 1;
  q.globalCompositeOperation = 'destination-in'; q.drawImage(lake, 0, 0); g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(sheen, ox, oy, BW * s, BH * s); g.restore();
}
function draw() {
  const g = V.g, z = V.cam.z, s = TS * z; const edge = ctx.expedition ? mix(ctx.expedition.realm.col, '#18162c', .7) : HOL.snow ? '#4a5e86' : '#1c3a20'; g.fillStyle = edge; g.fillRect(0, 0, V.W, V.H); edgeTint(edge); if (!tk) return;
  const [ox, oy] = toScreen(0, 0), X = x => ox + x * s, Y = y => oy + y * s;
  g.drawImage(boardPic(), ox - MX * s, oy - MY * s, (BW + MX * 2) * s, (BH + MY * 2) * s); lakeLight(g, ox, oy, s);
  if (ctx.expedition) {
    const col = ctx.expedition.realm.col, t = calm ? 0 : V.t;
    g.save(); g.shadowColor = col; g.shadowBlur = 12 * z; g.strokeStyle = col; g.globalAlpha = .8; g.lineWidth = Math.max(2,3*z);
    g.strokeRect(ox + 1, oy + 1, BW*s - 2, BH*s - 2); g.shadowBlur = 0;
    for (let i=0;i<24;i++) { const x=ox+((i*2.399+t*.18)%BW)*s, y=oy+((i*7.31-t*.14+BH*100)%BH)*s; g.globalAlpha=.22+.18*Math.sin(i*2+t); g.fillStyle=col; g.beginPath(); g.arc(x,y,Math.max(1,1.6*z),0,7); g.fill(); }
    if (tk.anchor) {
      const a = tk.anchor, [x,y] = toScreen((a.x+.5)*TS, (a.y+.5)*TS);
      g.globalAlpha=.32; g.fillStyle=col; g.fillRect(X(a.x)+2,Y(a.y)+2,s-4,s-4);
      g.globalAlpha=.95; g.strokeStyle='#f4e9ff'; g.lineWidth=Math.max(2,3*z); g.shadowColor=col; g.shadowBlur=12*z;
      g.beginPath(); g.arc(x,y,s*(.30+.03*Math.sin(t*4)),0,7); g.stroke();
      g.beginPath(); g.moveTo(x,y-s*.26); g.lineTo(x+s*.20,y); g.lineTo(x,y+s*.26); g.lineTo(x-s*.20,y); g.closePath(); g.stroke();
      g.shadowBlur=0;
    }
    g.restore();
  }
  const tile = (x, y, f, line) => { g.fillStyle = f; g.fillRect(X(x) + 1, Y(y) + 1, s - 2, s - 2); if (line) { g.strokeStyle = line; g.lineWidth = 2.5 * z; g.strokeRect(X(x) + 2, Y(y) + 2, s - 4, s - 4); } };
  if (danger) for (const k of danger) tile(k % BW, k / BW | 0, 'rgba(200,40,160,.28)');
  if (sel && !from) {
    const move = new Set(stops.map(p => p.y * BW + p.x)), reach = tk.threat(sel);
    for (const k of reach) if (!move.has(k) && tk.m[k / BW | 0][k % BW] !== '#') tile(k % BW, k / BW | 0, sel.heal ? 'rgba(80,230,120,.3)' : 'rgba(255,40,50,.42)');
    for (const p of stops) {
      tile(p.x, p.y, 'rgba(50,130,255,.45)', 'rgba(190,225,255,.6)');
      if (risky.has(p.y * BW + p.x)) { g.fillStyle = '#ff4a3a'; g.beginPath(); g.moveTo(X(p.x) + s - 3, Y(p.y) + 3); g.lineTo(X(p.x) + s * .66, Y(p.y) + 3); g.lineTo(X(p.x) + s - 3, Y(p.y) + s * .34); g.closePath(); g.fill(); }
    }
  } else if (!sel && look && !look.dead && look.side === 'duck' && phase === 'me') for (const k of tk.threat(look)) tile(k % BW, k / BW | 0, 'rgba(240,60,40,.4)');
  if (sel && from && !q.length) for (const t of tk.targets(sel)) tile(t.x, t.y, `rgba(${sel.heal ? '80,230,120' : '255,60,30'},${.45 + .2 * Math.sin(V.t * 6)})`, aim === t ? '#fff' : null);
  if (sel) tile(sel.x, sel.y, 'rgba(255,230,120,.35)', '#fff6c0');
  for (const u of tk.units.filter(u => !u.dead || u.keep || u.hit > 0).sort((a, b) => a.py - b.py)) {
    let dx = 0, dy = 0; if (anim && anim.a === u) { const o = anim.b, d = Math.max(1, dist(u, o)), k = anim.k * (d > 1 ? .15 : .45); dx = (o.x - u.x) / d * k; dy = (o.y - u.y) / d * k; u._f = o.x < u.x ? -1 : 1; }
    const [x, y] = at(u.px + dx, u.py + dy), grey = u.acted && phase === 'me' && u.side === 'crew' && !q.length;
    { const q = g.globalAlpha; puff(g, x + s * .1, y + s * .02, s * .42, '#0c1630', .5); g.globalAlpha = q; }
    g.fillStyle = u.side === 'crew' ? 'rgba(47,127,240,.75)' : 'rgba(216,64,42,.75)'; g.beginPath(); g.ellipse(x, y, s * .36, s * .14, 0, 0, 7); g.fill();
    if (grey) g.filter = 'grayscale(1) brightness(.75)';
    const hp = u.show === undefined ? u.hp : u.show, v = { type: u.type, side: u.side, hero: u.hero, x: u.px, y: u.py, hp: u.max, max: u.max, hit: u.hit, dead: u.dead && !u.keep, walk: u.walk, ox: u.ox, fly: u.fly, _f: u._f, nobar: true };
    v._ix = u._ix; drawUnit(g, v, x, y, z * (u.hero ? .86 : 1.02) * (u.boss ? 1.2 : 1), u.hid, V.t); u._ix = v._ix; u._f = v._f;
    if (grey) g.filter = 'none';
    if (u.dead && !u.keep) continue;
    const w = s * .76, hy = y + s * .035; g.fillStyle = '#1b0d06'; g.fillRect(x - w / 2 - 1.5, hy - 1.5, w + 3, s * .1 + 3); g.fillStyle = hp > u.max * .5 ? '#6aff7a' : hp > u.max * .25 ? '#ffd04a' : '#ff5a3a'; g.fillRect(x - w / 2, hy, w * hp / u.max, s * .1);
    const kx = x - s * .37, ky = y - s * .68; g.fillStyle = '#1b0d06'; g.beginPath(); g.arc(kx, ky, s * .11, 0, 7); g.fill(); g.fillStyle = KINDS[u.kind].col; g.beginPath(); g.arc(kx, ky, s * .08, 0, 7); g.fill();
    if (phase === 'me' && !sel && !u.acted && u.side === 'crew' && !q.length) { g.strokeStyle = `rgba(255,208,74,${.6 + .4 * Math.sin(V.t * 5)})`; g.lineWidth = 3.5 * z; g.beginPath(); g.ellipse(x, y, s * .42, s * .18, 0, 0, 7); g.stroke(); }
    if (u.brace) { g.drawImage(iconCanvas('shield'), x + s * .2, y - s * .8, s * .26, s * .26); }
    if (u.boss) star(g, x, y - s * 1.2, s * .15, '#ffd04a');
  }
  air(g, V.W, V.H, V.t, { snow: !ctx.expedition && !!HOL.snow, sun: .4, corner: .22, fog: .12, relief: .35 });
  // what your selected crew could do to each duck in reach
  const bob = Math.sin(V.t * 5) * 3 * z, mark = (u, txt, col) => { const [x, y] = at(u.px, u.py); label(txt, x, y - s * 1.02 + bob, Math.max(12, 15 * z), col); };
  if (sel && !from && !q.length) for (const { o, f } of can) mark(o, kills(f, o) ? 'KO' : '-' + f.me.dmg * (f.me.twice ? 2 : 1), kills(f, o) ? '#ffd04a' : '#ffb0a0');
  if (sel && aim && !q.length) { const f = sel.heal ? null : tk.forecast(sel, aim); mark(aim, f ? kills(f, aim) ? 'Attack! KO' : `Attack! -${f.me.dmg * (f.me.twice ? 2 : 1)}` : 'Heal!', f ? '#ffe27a' : '#7aff8a'); }
}
