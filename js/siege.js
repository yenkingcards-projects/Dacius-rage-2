// Hold the Line: the tower defense screen. Defend land you hold, either against a war party that is
// marching on it or for practice: every win raises the outpost a level (more income, more room, harder next time).
import { GRID, B, RES_KEYS, HEROES, HERO_ORDER, DUCKS, DUCK_ORDER, SKIP_NEED, POST_PAY, FORT, skipCost } from './data.js';
import { S, persist, hallLv, lvOf, gainReward, getWorld, hasHero, heroLv, postLv, armyPower, siegeGear, heroX, findRelic, addRelic, nextSpeed, canSkip, skipPost, skipWins, afford, fortsAt, fortSlots, fortBack, buildFort, upFort, dropFort } from './save.js';
import { Siege, DT, TOWERS, TOWER_ORDER, MAXT, TEAM, HONK_R, HONK_T, isBossLevel, LAIR, lairOrder, versus, classOf, FORT_TOWERS, towerName, makeRoad } from './siegesim.js';
import { BOONS, PATHS, POSTS, SPOTS } from './boons.js';
import { champXp } from './champs.js';
import { rnd, grain, glow, air } from './light.js';
import { V, T, drawGround, drawScene, fitYard, tileScreen, tileFill, footprint, shake, label, HW, HH } from './view.js';
import { openSheet, closeSheet, toast, banner, showHud, floatText, flyTo, fmt, costHtml, $ } from './ui.js';
import { icon, iconCanvas, drawUnit, heroCard, unitCard, duckCard, buildingCard, HOL } from './art.js';
import { sfx } from './audio.js';
import { fx } from './raid.js';
import { groupById, beat, RIVALS } from './npc.js';
import { groupReward } from './map.js';
import { relicRow } from './relicart.js';
import { hash } from './rng.js';
import { HOLIDAYS, ROOMS, activeHoliday, cheer, checkRun, startRoom, endRoom, lairLv, progress } from './holidays.js';
import { cheerRow, candles, merchantMenu } from './merchant.js';

let go = null, ctx = null, sg = null, acc = 0, speed = 1, sel = null, barKey = '', done = false, paused = false, who = '', asked = false, assignArmed = false;
export const siege = { get sg() { return sg; }, enter, exit, draw, update, tap, onBar, pick: id => { if (sg || !HEROES[id]) return; if (!hasHero(id)) return toast('Research this champion first.'); const t = crewOf(), i = t.indexOf(id); if (i >= 0) { if (t.length > 1) t.splice(i, 1); } else { if (t.length >= TEAM) t.shift(); t.push(id); } S.tdTeam = t; prep(); }, get snow() { return !!(ctx && ctx.lair === 'christmas'); }, get building() { return !!(ctx && ctx.fort); } };

// Your siege team: who you picked last time, or your best champions.
const crewOf = () => { const t = S.tdTeam.filter(hasHero).slice(0, TEAM); return t.length ? t : HERO_ORDER.filter(hasHero).sort((a, b) => heroLv(b) - heroLv(a)).slice(0, TEAM); };
const postReward = L => { const v = Math.round(90 * Math.pow(L, 1.35) * (isBossLevel(L) ? 2 : 1)); return { planks: v, bolts: Math.round(v * .8), snacks: v }; };
function enter(nav, o) {
  go = nav; ctx = { ...o }; sg = null; acc = 0; speed = S.speed || 1; sel = null; barKey = ''; done = false; paused = false; assignArmed = false;
  if (o.lair) {
    if (activeHoliday() !== o.lair) { toast('The portal has closed for this year.'); return go('yard'); }
    ctx.room = checkRun(o.lair).room; ctx.level = lairLv(o.lair, ctx.room); ctx.seed = hash(ctx.room + 11, progress(o.lair).wins + 3); ctx.group = null;
    return open();
  }
  ctx.tile = getWorld().get(o.k); ctx.group = o.party ? groupById(o.party) : null;
  if (o.party && !ctx.group) { toast('They already got where they were going.'); return go('map'); }
  ctx.level = ctx.group ? Math.max(1, Math.round(ctx.group.power / 8) - 1) : postLv(o.k) + 1;
  ctx.seed = hash(ctx.tile.seed, 5); // every hex has its own road
  // Preserve the original pad numbers for existing permanent fortifications and replay plans.
  // New roads stay pinned to this hex seed once visited, including across reloads.
  const versions = S.tdRoads || (S.tdRoads = {});
  ctx.roadVersion = versions[ctx.seed] || (versions[ctx.seed] = (fortsAt(ctx.k).length || S.tdPlan[ctx.k]?.length) ? 1 : 2);
  ctx.biome = makeRoad(ctx.seed, ctx.roadVersion).biome.name;
  persist();
  if (o.fort) { if (!fortSlots(o.k)) return go('map'); return fortOpen(); }
  open();
}
// Building the turrets that stay on an outpost. Same road, no ducks, paid for with Planks and Bolts.
function fortOpen() {
  ctx.level = postLv(ctx.k) + 1; fitYard(false); $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden'); showHud(true); fortLoad(); fitRoad();
}
function fortLoad() { sg = new Siege({ level: ctx.level, seed: ctx.seed, roadVersion: ctx.roadVersion || 2, hall: hallLv(), yard: yardLv(), gear: siegeGear(), team: [], forts: fortsAt(ctx.k) }); barKey = ''; fortBar(); }
const yardLv = () => { const yard = {}; for (const t of FORT_TOWERS) yard[t] = Math.max(1, lvOf(t)); return yard; };
const spotLine = p => p.spot ? `<b class="spot">${SPOTS[p.spot].name}: ${SPOTS[p.spot].desc}</b>` : '';
// One turret you could build on the chosen pad: what it is for, how much road it sees, and whether it pairs up.
function turretBtn(t, price, ok, lock) {
  const q = lock ? null : sg.probe(sel, t), nx = sg.next(); let w = 0, n = 0;
  if (q && !ctx.fort) for (const k in nx) { const d = k === 'boss' ? (sg.level >= 10 ? 'knight' : 'honker') : k.startsWith('x:') ? LAIR[k.slice(2)].type : k; n += nx[k]; w += nx[k] * ((DUCKS[d].fly ? q.def.air : q.def.ground) ? versus(t, d) : 0); }
  return `<button data-b="b:${t}" class="pad t siege-choice ${ok ? '' : 'poor'} ${n && w / n > 1.1 ? 'good' : ''}"><img src="${buildingCard(t, 1, 44)}" width="44" height="40" alt=""><small><b>${towerName(t)}</b></small><small>${lock ? 'Hall ' + TOWERS[t].hall : TOWERS[t].hint}</small>${q ? `<small class="see">Road ${q.cover}${q.pairs.length ? ' <i>+pair</i>' : ''}</small>` : ''}<b class="cst">${lock ? icon('lock', 14) : price}</b></button>`;
}
const pairLine = i => { const l = (ctx.fort ? FORT_TOWERS : TOWER_ORDER).filter(t => sg.hall >= TOWERS[t].hall).flatMap(t => sg.probe(i, t).pairs.map(p => `${towerName(t).split(' ')[0]}: ${p.name}`)); return l.length ? `Pairs here: ${[...new Set(l)].slice(0, 3).join(', ')}` : 'Build two kinds close together and they can pair up.'; };
function fortBar() {
  const k = ctx.k, l = fortsAt(k), max = fortSlots(k), p = sel === null ? null : sg.pads[sel], f = p && l.find(f => f.i === sel), bb = $('#bbar'); let h;
  if (p && !f) h = `<div class="panel">${spotLine(p)} ${pairLine(sel)}</div>` + FORT_TOWERS.map(t => { const lock = sg.hall < TOWERS[t].hall, c = FORT.cost(t, 1); return turretBtn(t, Object.entries(c).map(([r, v]) => icon(r, 12) + fmt(v)).join('<br>'), !lock && afford(c) && l.length < max, lock); }).join('') + '<button data-b="x" class="x2 t">✕</button>';
  else if (f) { const d = p.b.def, c = f.lv < FORT.max ? FORT.cost(f.t, f.lv + 1) : null, ps = sg.pairs(p.b);
    h = `<div class="panel"><b>${B[f.t].name}</b> level ${f.lv} · ${Math.round(d.dmg / d.rate)} damage a second ${spotLine(p)}${ps.length ? `<br><small>${ps.map(c => `<b>${c.name}</b>: ${c.desc}`).join(' · ')}</small>` : ''}</div>
      ${c ? `<button data-b="up" class="wide go t ${afford(c) ? '' : 'poor'}"><small><b>Upgrade</b></small><b class="cst">${Object.entries(c).map(([r, v]) => `${icon(r, 12)}${fmt(v)}`).join(' ')}</b></button>` : '<button disabled class="wide td-max t"><b>MAX UPGRADE</b></button>'}<button data-b="sell" class="wide td-sell t"><small>Take down</small><b class="cst">${Object.entries(fortBack(f)).map(([r, v]) => `${icon(r, 12)}+${fmt(v)}`).join(' ')}</b></button><button data-b="x" class="x2 t">✕</button>`; }
  else h = `<div class="panel"><b>Outpost defenses · ${l.length} of ${max}</b><br><small>${l.length < max ? 'Tap a pad to build a turret that stays here for good.' : max < 6 ? `Full. The next spot opens at outpost level ${10 + (max - 2) * 5}.` : 'Every spot is taken.'} They fight in every Hold the Line here.</small></div><button data-b="done" class="wide go lo t"><b>Done</b></button>`;
  bb.innerHTML = h; bb.className = 'wrap td';
}
function fortTap(a) {
  const k = ctx.k, full = fortsAt(k).length >= fortSlots(k), ok = () => { sfx('build'); persist(); fortLoad(); };
  if (a === 'done') return go('map');
  if (a === 'x') sel = null;
  else if (a === 'up') { if (!sg?.pads[sel]?.b || sg.pads[sel].b.tl >= FORT.max) return; if (!upFort(k, sel)) return toast('Not enough resources.'); return ok(); }
  else if (a === 'sell') { const i = sel, f = fortsAt(k).find(f => f.i === i); if (!f) return; return openSheet('Take down this defense?', '<p>This removes the permanent tower from this outpost.</p>', [{label:'Keep tower', cls:'main', fn:closeSheet}, {label:'Take down', cls:'danger', fn:()=>{closeSheet(); dropFort(k,i); sel=null; ok();}}]); }
  else if (a.startsWith('b:')) { const t = a.slice(2); if (!FORT_TOWERS.includes(t)) return toast('Field tower only.'); if (sg.hall < TOWERS[t].hall) return toast(`Unlocks at Rage Hall ${TOWERS[t].hall}.`); if (full) return toast('Every spot is taken. Take one down, or raise the outpost level.'); if (!buildFort(k, sel, t)) return toast('Not enough resources.'); return ok(); }
  sfx('tap'); fortBar();
}
function fitRoad() {
  const points = [...sg.road.pts, ...sg.pads.flatMap(p => [[p.x,p.y+2],[p.x+2,p.y]])], xs = points.map(([x,y]) => x-y);
  const lo = Math.min(...xs), hi = Math.max(...xs);
  V.cam.z = Math.min(1.5, V.W / (Math.max(23,hi-lo+4) * HW), Math.max(140,V.H - 285) / (46 * HH + 70));
  V.cam.x = (lo+hi) * HW / 2; V.cam.y = 23 * HH + 26; V.zmin = Math.min(V.zmin, V.cam.z);
}
function open() {
  fitYard(false); $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden'); showHud(false);
  prep();
}
function exit() { sg = null; $('#bbar').className = 'hidden'; $('#btop').classList.add('hidden'); showHud(true); }
// A lair room: who is waiting, your tries, your team.
function lairPrep() {
  const id = ctx.lair, H = HOLIDAYS[id], r = checkRun(id), key = lairOrder(id)[ctx.room], X = LAIR[key], team = crewOf(), mine = Object.keys(r.boons).map(k => BOONS.find(b => b.id === k)).filter(Boolean);
  let left = false; const back = () => { if (!left) { left = true; closeSheet(); home(); } };
  openSheet(`${H.lair} · room ${ctx.room + 1} of ${ROOMS}`, `<div class="lairx"><img src="${duckCard(X.type, 110, key)}" width="110" height="110" alt=""><div><b>${X.name}</b><br><small>${X.tip}</small><br>${candles(r.lit)}</div></div>
    ${mine.length ? `<p class="c"><small>Boons with you</small><br>${mine.map(b => boonPic(b, 28)).join(' ')}</p>` : ''}<p><b>Champions</b> · ${team.length} of ${Math.min(TEAM, S.heroes.length)}</p><div class="grid heroes">${champCards(team)}</div>`,
    [{ label: 'Back', fn: back }, { label: `${icon('tower', 24)} Fight!`, cls: 'main big', fn: () => { left = true; closeSheet(); startRoom(id); begin(); } }], { wide: true, onClose: back });
}
const home = () => { go('yard'); merchantMenu(go, 'lair'); };
const champCards = team => HERO_ORDER.filter(hasHero).map(id => `<button class="hcard ${team.includes(id) ? 'on' : ''}" data-a="p:${id}"><img src="${heroCard(id, 56)}" width="56" height="56" alt=""><b>${HEROES[id].name}</b><small>Lv ${heroLv(id)}<br>${POSTS[id]}</small></button>`).join('');
const boonPic = (b, s) => b.hero ? `<img src="${heroCard(b.hero, 60)}" width="${s}" height="${s}" alt="">` : b.tower ? `<img src="${buildingCard(b.tower, 3, 60)}" width="${s}" height="${s}" alt="">` : icon(b.icon, s);
function prep() {
  if (ctx.lair) return lairPrep();
  const team = crewOf(), g = S.garrison[ctx.k] || {}, gp = ctx.group, who = gp ? (gp.kind === 'duck' ? 'Duck war party' : RIVALS[gp.kind].name) : 'Duck waves';
  const crew = Object.keys(g).filter(u => g[u]).map(u => `<span><img src="${unitCard(u, 36)}" width="36" height="36" alt=""><em>${g[u]}</em></span>`).join('');
  const cards = champCards(team);
  let left = false; const back = () => { if (!left) { left = true; closeSheet(); go('map'); } };
  openSheet(`Hold the Line · level ${ctx.level}`, `<p><b>${who}</b> ${gp ? `of strength ${gp.power}` : 'want this land back'}. Build turrets beside the road and don't let them reach your flag.</p>
    <p class="sub c"><b>Battlefield:</b> ${ctx.biome} · ${ctx.level >= 3 ? 'Specialist enemy formations' : 'Scout patrols'}</p><p class="sub">Tap <b>Rush next</b> repeatedly to queue faster waves. <b>All In</b> charges from duck defeats: revive champions, activate their powers and speed up towers for 7 seconds.</p><p><b>Garrison</b> · strength ${armyPower(g)}</p><div class="queue">${crew || '<small>Nobody here yet. Reinforcements block the road for you.</small>'}</div><p><b>Champions</b> · ${team.length} of ${Math.min(TEAM, S.heroes.length)} · on a turret they give:${S.heroes.length < TEAM ? ' <small>Research more to bring three</small>' : ''}</p><div class="grid heroes">${cards}</div>${gp ? '' : `${isBossLevel(ctx.level) ? '<p class="hl c">Boss level! A huge duck leads the last wave. Double rewards.</p>' : ''}<p class="sub c">Win to raise this outpost to level ${ctx.level}. ${canSkip(ctx.k) ? `Or skip it for ${costHtml(skipCost(ctx.level))}` : `Level ${ctx.level} won on ${skipWins(ctx.level)} of the ${SKIP_NEED} outposts you need to unlock skipping.`}</p>`}`,
    [{ label: 'Back', fn: back }, ...(!gp && canSkip(ctx.k) ? [{ label: 'Skip level', off: !afford(skipCost(ctx.level)), fn: () => { if (!skipPost(ctx.k)) return toast('Not enough resources.'); persist(); sfx('star'); toast(`Outpost level ${ctx.level}: +${Math.round(ctx.level * POST_PAY * 100)}% income.`); ctx.level++; prep(); } }] : []), { label: `${icon('tower', 24)} Defend!`, cls: 'main big', fn: () => { left = true; closeSheet(); begin(); } }], { wide: true, onClose: back });
}
function begin() {
  const run = ctx.lair ? checkRunNow() : null, yard = yardLv();
  sg = new Siege({ level: ctx.level, seed: ctx.seed, roadVersion: ctx.roadVersion || 2, hall: hallLv(), yard, team: crewOf().map(id => ({ id, lv: heroLv(id), x: heroX(id) })), gear: siegeGear(), auto: S.tdAuto, lawn: lvOf('lawn') || 1, garrison: { ...(S.garrison[ctx.k] || {}) }, levels: S.levels, holiday: activeHoliday(), forts: ctx.lair ? [] : fortsAt(ctx.k), ...(run ? { room: ctx.room, boons: run.boons, lives: run.lives } : {}) });
  who = sg.heroes[0]?.hid || ''; asked = false;
  fitRoad();
  $('#btop').innerHTML = `<div class="loot"><b class="t">Rage Coins</b><div>${icon('gold', 20)}<b class="t" id="td-c"></b></div></div><div class="mid"><div class="pct t" id="td-w"></div><small class="t" id="td-n"></small></div><div class="tm"><small>Flag</small><b class="t" id="td-l"></b></div>`;
  $('#btop').classList.remove('hidden'); hud(); bar();
}
const checkRunNow = () => progress(ctx.lair).run;
const T_ = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== v) el.textContent = v; };
const sel_ = () => sg.champ(who), plan = () => S.tdPlan[ctx.k];
function hud() {
  T_('td-c', String(sg.coins)); T_('td-l', `${sg.lives}/${sg.maxLives}`); T_('td-w', sg.started ? `Wave ${sg.wave}/${sg.waves}` : sg.road.biome.name);
  T_('td-n', !sg.started ? 'Tap a pad by the road' : sg.queue.length ? `${sg.rushSpawning ? 'RUSH · ' : sg.profile?.legacy ? '' : (sg.profile?.name || '') + ' · '}${sg.queue.length} more${sg.rushPending ? ' · +' + sg.rushPending + ' waves queued' : ''}` : sg.wave < sg.waves ? `Next in ${Math.ceil(sg.rest)}s` : 'Last wave!');
  // live bits of the bar are changed in place, so a redraw never eats a tap
  for (const h of sg.heroes) {
    const hp = document.getElementById('hp-' + h.hid), cd = document.getElementById('cd-' + h.hid); if (!hp) continue;
    hp.style.width = (h.dead ? 0 : h.hp / h.max * 100) + '%'; cd.style.height = (h.dead ? 100 : Math.max(0, Math.min(1, h.pcd / 25)) * 100) + '%';
    T_('ct-' + h.hid, h.dead ? `Up in ${Math.ceil(h.down)}` : h.pcd > 0 ? Math.ceil(h.pcd) + 's' : HEROES[h.hid].pname);
  }
  const rg = document.getElementById('td-rage'); if (rg) rg.style.height = sg.rage / sg.rageMax * 100 + '%';
  const e = sg.early(); T_('td-early', !sg.started ? 'Start waves' : sg.queue.length ? (sg.rushPending ? 'Rush +'+sg.rushPending : sg.wave < sg.waves ? 'Rush next' : 'Rush spawns') : sg.wave >= sg.waves ? 'Last wave' : e ? `Next +${e}` : 'Next wave');
  T_('td-rage-pct', sg.rage >= sg.rageMax ? 'READY' : Math.floor(sg.rage / sg.rageMax * 100) + '%');
}
const champBtn = h => `<div class="ch ${who === h.hid ? 'on' : ''}"><button data-b="c:${h.hid}" class="cp" aria-label="${HEROES[h.hid].name}${h.post !== null ? ', on tower' : h.to !== null ? ', moving to tower' : ', on foot'}"><img src="${heroCard(h.hid, 40)}" width="40" height="40" alt="">${h.post !== null || h.to !== null ? `<em>${icon('tower', 16)}</em>` : ''}<s><i id="hp-${h.hid}"></i></s></button><button data-b="w:${h.hid}" class="cw t ${!h.dead && h.pcd <= 0 ? 'ready' : ''}"><i id="cd-${h.hid}"></i><small id="ct-${h.hid}"></small></button></div>`;
const bar_ = () => bar();
function bar() {
  const bb = $('#bbar'), p = sel === null ? null : sg.pads[sel], c = sg.coins; let h = '', key;
  if (p && !p.b) {
    const list = TOWER_ORDER.map(t => ({ t, T: TOWERS[t], cost: sg.price(TOWERS[t].cost), lock: sg.hall < TOWERS[t].hall }));
    key = 'pad' + sel + list.map(o => o.lock ? 'x' : c >= o.cost ? 1 : 0).join('');
    key += sg.wave; if (key !== barKey) h = `<div class="panel">${spotLine(p)} ${pairLine(sel)} <small>Green suits the next wave. Arc Coil and Gravity Well are field-only towers.</small></div>` + list.map(({ t, lock, cost }) => turretBtn(t, icon('gold', 14) + cost, !lock && c >= cost, lock)).join('') + `<button data-b="x" class="x2 t">✕</button>`;
  } else if (p) {
    const b = p.b, last = b.tl >= MAXT, uc = b.path ? 0 : sg.upPrice(sel), ok = c >= uc, d = b.def, ps = sg.pairs(b), path = b.path && PATHS[b.t].find(o => o.id === b.path);
    const occupant = sg.heroes.find(h => h.post === sel || h.to === sel);
    const state = sg.heroes.map(h => [h.hid,h.dead,h.post,h.to].join(':')).join(',');
    key = ['tw',sel,b.t,b.tl,b.path,b.mode,ok,d.dmg,d.rate,ps.length,state].join('|');
    if (key === barKey) return;
    const maxed = !!b.path, upBtn = maxed ? '<button disabled class="td-max td-upgrade wide t"><b>MAX UPGRADE ✓</b></button>' :
      `<button data-b="${last ? 'specialize' : 'up'}" class="td-upgrade wide go t ${ok ? '' : 'poor'}"><b>${last ? 'Choose specialization' : 'Upgrade to Lv '+(b.tl+1)}</b><span class="cst">${icon('gold',14)} ${uc}</span></button>`;
    h = `<div class="panel"><b>${path ? path.name : towerName(b.t)}</b> ${path ? ' · MAX' : 'level '+b.tl} · ${Math.round(d.dmg/d.rate)} damage a second ${spotLine(p)}<br><b class="td-post-status">${occupant ? HEROES[occupant.hid].name + (occupant.post === sel ? ' · ON TOWER' : ' · EN ROUTE') : 'Tower unassigned'}</b>${ps.length ? '<br><small>'+ps.map(c=>'<b>'+c.name+'</b>: '+c.desc).join(' · ')+'</small>' : ''}</div>
      <div class="chs">${sg.heroes.map(h => { const here = h.post === sel || h.to === sel; const status = here ? (h.post === sel ? 'ON TOWER ✓' : 'EN ROUTE…') : h.dead ? 'Recovering' : (h.post !== null || h.to !== null) ? 'Move here' : 'Assign'; return `<button data-b="m:${h.hid}" class="mn t ${here ? 'here' : ''}" ${here || h.dead ? 'disabled' : ''} aria-label="${HEROES[h.hid].name}: ${status}"><img src="${heroCard(h.hid,34)}" width="34" height="34" alt=""><small><b>${HEROES[h.hid].name}</b><br>${status}<br>${POSTS[h.hid]}</small></button>`; }).join('')}</div>
      <div class="td-upgrade-row">${upBtn}</div>
      <div class="td-actions-row"><button data-b="unpost" class="sm t" ${occupant ? '' : 'disabled'}><small>Unassign</small></button><button data-b="mode" class="sm t"><small>Aim at</small><b>${b.mode === 'strong' ? 'Tough' : 'First'}</b></button><button data-b="sell" class="sm td-sell t" ${b.fort ? 'disabled' : ''}><small>Sell</small><b class="cst">+${sg.refund(sel)}</b></button><button data-b="x" class="x2 t" aria-label="Close tower controls">✕</button></div>`;
  } else {
    const can = !!sg.queue.length || sg.wave < sg.waves, full = sg.rage >= sg.rageMax;
    key = ['main', can, speed, sg.started, sg.wave, who, assignArmed, sg.auto, full, !!sg.plan, ...sg.heroes.map(h => [h.dead, h.pcd <= 0, h.post !== null || h.to !== null])].join();
    const profile = sg.nextProfile(), nx = sg.next(), isB = t => t === 'boss' || t.startsWith('x:'), kinds = Object.keys(nx).sort((a, b) => isB(b) - isB(a) || DUCK_ORDER.indexOf(a) - DUCK_ORDER.indexOf(b)), fly = kinds.some(t => !isB(t) && DUCKS[t].fly);
    h = (assignArmed ? '<div class="panel td-assignment"><b>'+HEROES[who].name+' selected.</b> Tap a built tower to assign, or tap the road to move.</div>' : '') + (kinds.length ? `<div class="panel nextw"><small><b>Next${profile.legacy ? '' : ': ' + profile.name}</b></small>${kinds.map(t => `<span><img src="${t.startsWith('x:') ? duckCard(LAIR[t.slice(2)].type, 24, t.slice(2)) : duckCard(t === 'boss' ? 'honker' : t, 24)}" width="24" height="24" alt="" style="vertical-align:middle"> <b>${isB(t) ? 'BOSS' : nx[t]}</b></span>`).join('')}${fly ? '<small class="fly"><b>Flyers!</b></small>' : ''}${profile.legacy ? '' : `<small style="width:100%">${profile.tip}</small>`}</div>` : '') + `<div class="chs">${sg.heroes.map(champBtn).join('')}</div>
      <button data-b="call" class="wide go lo t" ${can ? '' : 'disabled'} title="Tap repeatedly to queue and speed up waves"><b id="td-early"></b><small>Tap to rush</small></button>
      ${!sg.started && plan() ? `<button data-b="same" class="lo t ${sg.plan ? 'here' : ''}"><small>Same build</small><b>${sg.plan ? 'On' : 'Off'}</b></button>` : `<button data-b="all" class="lo all t ${full ? 'ready' : ''}" title="Bonk ducks to charge. Revive champions, fire all powers, boost tower speed."><i id="td-rage"></i><b>ALL IN</b><small id="td-rage-pct"></small></button>`}
      <button data-b="auto" class="lo t ${sg.auto ? 'here' : ''}"><small>Auto</small><b>${sg.auto ? 'On' : 'Off'}</b></button><button data-b="speed" class="lo nr t"><b>x${speed}</b></button><button data-b="end" class="lo nr end t"><small>Leave</small></button>`;
  }
  if (key !== barKey) { barKey = key; bb.innerHTML = h; bb.className = 'wrap td'; hud(); }
}
const usePower = id => { const h = sg.champ(id); if (!sg.power(h)) return; shake(4); banner(HEROES[id].pname + '!'); };
function onBar(a) {
  if (ctx && ctx.fort) return fortTap(a);
  if (!sg || sg.over || sg.offer || paused) return;
  if (a === 'speed') speed = nextSpeed();
  else if (a === 'call') sg.rush();
  else if (a === 'auto') { sg.auto = S.tdAuto = !sg.auto; if (sg.auto) toast('Auto: waves keep coming and champions use their powers.'); }
  else if (a === 'same') { sg.plan = sg.plan ? null : plan(); sg.planAt = 0; if (sg.plan) sg.follow(); }
  else if (a === 'all') { if (sg.allIn()) { shake(12); } else toast(`All In: ${Math.floor(sg.rage/sg.rageMax*100)}% charged. Bonk ducks to fill the meter. At 100% every champion gets back up and uses their power, and towers fire 50% faster for 7s.`); }
  else if (a.startsWith('c:')) { const h=sg.champ(a.slice(2)); if (!h || h.dead) return toast('This champion is recovering.'); who=h.hid; assignArmed=true; sel=null; }
  else if (a.startsWith('w:')) { who = a.slice(2); assignArmed=false; usePower(who); }
  else if (a.startsWith('m:')) { const h=sg.champ(a.slice(2)); if (!h || !sg.pads[sel]?.b || h.dead) return; who=h.hid; assignArmed=false; if (sg.post(h,sel)) { S.tdTip=1; } }
  else if (a === 'unpost') { const h=sg.heroes.find(h=>h.post===sel||h.to===sel); if(h) sg.unpost(h); }
  else if (a === 'specialize') { const i=sel, b=sg.pads[i]?.b; if(!b || b.path || b.tl<MAXT) return;
    paused=true; return openSheet('Choose final upgrade', '<p>Choose a specialization for '+towerName(b.t)+'. This is the final upgrade.</p>'+PATHS[b.t].map(p=>'<p><b>'+p.name+'</b><br>'+p.desc+'</p>').join(''), [{label:'Cancel',fn:closeSheet},...PATHS[b.t].map(p=>({label:p.name+' · '+sg.upPrice(i)+' coins', cls:'main', fn:()=>{if(sg.upgrade(i,p.id)){closeSheet();bar();hud();}else toast('Not enough Rage Coins.');}}))],{onClose:()=>{paused=false;},wide:true}); }

  else if (a === 'mode') { const b = sg.pads[sel]?.b; if(!b) return; b.mode = b.mode === 'strong' ? 'first' : 'strong'; }
  else if (a === 'x') { sel = null; assignArmed=false; }
  else if (a === 'up') { const b=sg.pads[sel]?.b; if(!b || b.path || b.tl>=MAXT) return; if (!sg.upgrade(sel)) toast('Not enough Rage Coins.'); }
  else if (a === 'sell') { const i=sel,b=sg.pads[i]?.b; if(!b || b.fort) return; paused=true;
    return openSheet('Sell '+towerName(b.t)+'?', '<p>Recover '+sg.refund(i)+' Rage Coins and remove the tower. Any assigned champion steps down.</p>', [{label:'Keep tower',cls:'main',fn:closeSheet},{label:'Sell tower',cls:'danger',fn:()=>{closeSheet();if(sg.pads[i]?.b===b)sg.sell(i);sel=null;bar();hud();}}],{onClose:()=>{paused=false;}}); }
  else if (a === 'end') { paused = true; return openSheet('Leave the fight?', `<p>${ctx.lair ? 'This try is used up, but you keep your room.' : ctx.group ? 'The war party keeps marching.' : 'This outpost stays at its level.'}</p>`, [{ label: 'Keep fighting', cls: 'main', fn: closeSheet }, { label: 'Start again', fn: () => { paused = false; closeSheet(); if (ctx.lair) { endRoom(ctx.lair, false, sg); return go('td', { lair: ctx.lair }); } go('td', { k: ctx.k, ...(ctx.group ? { party: ctx.party } : {}) }); } }, { label: 'Leave', cls: 'danger', fn: () => { paused = false; closeSheet(); if (ctx.lair) { endRoom(ctx.lair, false, sg); return home(); } go('map'); } }], { onClose: () => { paused = false; } }); }
  else if (a.startsWith('b:')) { const t = a.slice(2); if (!TOWERS[t]) return; if (sg.hall < TOWERS[t].hall) return toast(`Unlocks at Rage Hall ${TOWERS[t].hall}.`); if (sg.build(sel, t)) { sel = null; if (!S.tdTip) { S.tdTip = 1; toast('Tap a turret to post a champion on it.'); } } else toast('Not enough Rage Coins. Bonk more ducks!'); }
  sfx('tap'); bar(); hud();
}
// Pick one of three between waves. The fight waits for you.
const RAR = ['', 'Common', 'Rare', 'Epic'];
function boons() {
  asked = true; sel = null; assignArmed=false;
  openSheet('A card!', `<div class="boons">${sg.offer.map(id => BOONS.find(b => b.id === id)).map(b => `<button class="boon r${b.rar}" data-a="p:${b.id}"><em>${RAR[b.rar]}</em>${boonPic(b, 60)}<b>${b.name}</b><small>${b.desc}</small></button>`).join('')}</div>`,
    sg.rerolls ? [{ label: 'Deal again (1 left)', fn: () => { sg.reroll(); boons(); } }] : [], { cls: 'results', key: 'boon' + sg.wave + sg.rerolls, pick: id => { if (!sg || !sg.pick(id)) return; closeSheet(); asked = false; sfx('star'); barKey = ''; bar(); } });
}
function tap(wx, wy) {
  if (!sg || sg.over || sg.offer || paused) return;
  const x = wx / T, y = wy / T;
  if (!ctx.fort && sg.poke(x, y)) return; const bar = ctx.fort ? fortBar : bar_;
  let best = null, bd = 1.9; for (const p of sg.pads) { const d = Math.hypot(p.x + 1 - x, p.y + 1 - y); if (d < bd) { bd = d; best = p.i; } }
  // The isometric sprite rises above its pad. A finger often lands on the tower roof or name badge,
  // not the floor tile. Use screen-space hit areas if no pad center was tapped precisely.
  if (bd > .45) {
    const [sx,sy]=tileScreen(x,y), z=V.cam.z; let score=1;
    for (const p of sg.pads) if(p.b) {
      const [px,py]=tileScreen(p.x+1,p.y+1,30);
      const d=Math.hypot((sx-px)/Math.max(15,34*z),(sy-py)/Math.max(19,52*z));
      if(d<score){score=d;best=p.i;bd=1;}
    }
  }
  if (best !== null && bd < 1.65) {
    if (!ctx.fort && assignArmed && sg.pads[best].b) { const h=sel_(); if(h && sg.post(h,best)){ S.tdTip=1; } assignArmed=false; }
    sel=best; sfx('tap'); return bar();
  }
  if (sel !== null) { sel = null; return bar(); }
  if (ctx.fort) return;
  const hit = sg.heroes.find(h => h.hid !== who && !h.dead && h.post === null && Math.hypot(h.x - x, h.y - y) < .9);
  if (hit) { who=hit.hid; assignArmed=true; sfx('tap'); return bar(); }
  const h = sel_(); if (h && !h.dead && sg.moveHero(h, x, y)) { assignArmed=false; sfx('rally'); const [a, b] = tileScreen(h.hx, h.hy); floatText(a, b - 20, HEROES[who].name + '!'); bar(); }
}
let slow = 0;
function update(dt) {
  if (!sg || paused || ctx.fort) return;
  if (sg.offer) { if (!asked) boons(); } else asked = false;
  acc += Math.min(.1, dt) * speed; while (acc >= DT) { acc -= DT; if (sg.offer) acc = 0; else sg.step(); }
  for (const s of sg.sounds) sfx(s); sg.sounds.length = 0;
  for (const e of sg.ev) {
    if (e.k === 'wave') { /* wave number and formation already live in the HUD */ }
    else if (e.k === 'allin') banner('ALL IN!');
    else if (e.k === 'gold') { toast(`${icon('gold', 18)} A Golden Duck! Tap it before it gets away.`); sfx('cheer'); }
    else if (e.k === 'tele' && sg.warned !== (sg.warned = 1)) toast(e.txt ? `${LAIR[lairOrder(ctx.lair)[ctx.room]].name} is up to something! Use a champion power next to it.` : 'The boss is about to HONK! Use a champion power next to it.', 'warn');
    else { const [x, y] = tileScreen(e.x, e.y, 24);
      if (e.k === 'tele') floatText(x, y - 40, e.txt || 'HONK coming!', '#ff8a6a');
      else if (e.k === 'say') floatText(x, y - 24, e.txt, e.c);
      else if (e.k === 'coin') { floatText(x, y, '+' + e.n, '#ffe27a'); if (e.gold) { flyTo(x, y, 'gold', '#td-c', 9); sfx('coins'); } }
      else if (e.k === 'honk') { shake(8); floatText(x, y, e.txt || 'Turrets jammed!', '#d0a0ff'); }
      else if (e.k === 'stop') { shake(10); banner(`${ctx.lair ? 'Stopped him!' : 'Honk stopped!'}<br><small style="font-size:18px">Double damage</small>`); }
      else if (e.k === 'post') floatText(x, y - 20, POSTS[e.id], '#9adfff');
      else if (e.k === 'down') floatText(x, y, HEROES[e.id].name + ' needs a minute', '#ffb0a0');
      else { shake(7); floatText(x, y, 'Flag hit!', '#ff8a6a'); } }
  }
  sg.ev.length = 0;
  if ((slow += dt) > .12) { slow = 0; hud(); bar(); }
  if (sg.over && !done) { done = true; setTimeout(results, 900); }
}
// A lair room is over: on to the next, try again, or out of candles.
function lairResults() {
  const id = ctx.lair, H = HOLIDAYS[id], win = sg.win, O = lairOrder(id), X = LAIR[O[ctx.room]], first = !progress(id).wins; let gold = 0, rel = null;
  S.stats.ducks += sg.kills; for (const h of sg.heroes) champXp(h.hid, win ? Math.min(60, 20 + ctx.level * 2) : 8);
  const e = endRoom(id, win, sg), rw = win ? gainReward(postReward(ctx.level)) : null;
  if (e.clear) { gold = first ? 10 : 4; S.gold += gold; const l = H.shop.filter(i => i.relic).map(i => i.relic); rel = addRelic(l.sort((a, b) => (S.relics[a] || 0) - (S.relics[b] || 0))[0]); } // the one you need most
  const paid = cheer('lair', win, { tried: sg.wave > 2, clear: e.clear }); persist();
  $('#bbar').className = 'hidden';
  openSheet(e.clear ? `${H.lair} cleared!` : win ? `${X.name} is bonked!` : e.over ? 'The candles are out' : 'They broke through', `<div class="lairx"><img src="${duckCard(X.type, 96, O[ctx.room])}" width="96" height="96" alt="" class="${win ? 'ko' : ''}"><div>${e.clear ? '<b>All five rooms!</b><br><small>The lair fills up again, a little harder than before.</small>' : win ? `<b>Room ${ctx.room + 2}: ${LAIR[O[ctx.room + 1]].name}</b><br><small>is waiting. Your flag got 4 back.</small>` : e.over ? '<b>Back to room 1.</b><br><small>The candles are lit again. Upgrade turrets or bring relics, then have another go.</small>' : `<b>${e.lit} ${e.lit === 1 ? 'try' : 'tries'} left</b><br><small>${X.tip}</small>`}${e.clear || e.over ? '' : '<br>' + candles(e.lit)}</div></div>
    ${rw ? `<div class="lootrow">${RES_KEYS.map(r => `<span>${icon(r, 26)} ${fmt(rw[r] || 0)}</span>`).join('')}${gold ? `<span>${icon('gold', 26)} ${gold}</span>` : ''}</div>` : ''}${cheerRow(paid)}${rel ? relicRow(rel) : ''}`,
    [{ label: 'Back to Yard', cls: e.clear ? 'main' : '', fn: () => { closeSheet(); home(); } }, ...(e.clear ? [] : [{ label: win ? 'Next room' : 'Try again', cls: 'main', fn: () => { closeSheet(); go('td', { lair: id }); } }])], { cls: 'results' + (win ? '' : ' lose') });
  if (win) sfx('cheer');
}
// How your turrets did, best first, and after a loss what got through and what would have stopped it.
function report() {
  const l = sg.pads.filter(p => p.b && p.b.dealt > 0).sort((a, b) => b.b.dealt - a.b.dealt), all = l.reduce((n, p) => n + p.b.dealt, 0); if (!l.length) return '';
  const bars = l.slice(0, 3).map(p => { const n = Math.round(p.b.dealt / all * 100), ps = sg.pairs(p.b).filter(c => c.to === p.b.t); return `<div class="rep"><img src="${buildingCard(p.b.t, p.b.lv, 36)}" width="36" height="36" alt=""><div><b>${towerName(p.b.t)}</b> <small>${[p.spot && SPOTS[p.spot].name, ...ps.map(c => c.name)].filter(Boolean).join(' · ')}</small><div class="meter thin"><i style="width:${n}%"></i></div></div><b>${n}%</b></div>`; }).join('');
  const worst = Object.keys(sg.leaks).sort((a, b) => sg.leaks[b] - sg.leaks[a])[0], cls = worst && (worst === 'boss' ? 'big' : classOf(worst));
  const tip = sg.win || !worst ? '' : `<p class="hl c">${worst === 'boss' ? 'The boss' : `${sg.leaks[worst]} ${DUCKS[worst].name}${sg.leaks[worst] > 1 ? 's' : ''}`} got through. ${{ big: sg.hall >= TOWERS.laser.hall ? 'Laser Posts hit big ducks hardest. Put one on a Hilltop.' : 'Pair Paint with Gerald, and post a champion by the road.', air: sg.hall >= TOWERS.flak.hall ? 'Firework Racks are made for flyers.' : 'Only Gerald and Paint reach flyers for now.', small: 'Gerald and Clap eat small ducks. Build where they see the most road.' }[cls]}</p>`;
  return `<p><b>Your turrets</b></p>${bars}${tip}`;
}
function results() {
  if (!sg) return; if (ctx.lair) return lairResults();
  const win = sg.win, L = ctx.level, gp = ctx.group, g = S.garrison[ctx.k]; let rw = null, gold = 0, found = null;
  S.stats.ducks += sg.kills;
  const ups = sg.heroes.map(h => champXp(h.hid, win ? Math.min(60, 18 + L * 2) : 8));
  if (win && !gp) S.tdPlan[ctx.k] = sg.log;
  const top = [...sg.heroes].sort((a, b) => b.dealt - a.dealt), mvp = `<div class="mvp">${top.map((h, i) => `<span class="${i || top.length < 2 || !h.dealt ? '' : 'best'}"><img src="${heroCard(h.hid, 44)}" width="44" height="44" alt=""><b>${i || top.length < 2 || !h.dealt ? HEROES[h.hid].name : 'MVP ' + HEROES[h.hid].name}</b><small>${fmt(h.dealt)} damage<br>${ups.find(u => u.id === h.hid).up ? `<b class="lvup">Level ${heroLv(h.hid)}!</b>` : `+${ups.find(u => u.id === h.hid).n} XP`}</small></span>`).join('')}</div>`;
  const bonked = Object.entries(sg.lost);
  if (gp && g) for (const [u, n] of bonked) g[u] = Math.max(0, (g[u] || 0) - n); // a real attack costs crew; practice doesn't
  if (win) {
    S.stats.sieges = (S.stats.sieges || 0) + 1; rw = gp ? groupReward(gp) : postReward(L); gold = sg.stars === 3 ? (gp ? 2 : 1) : 0;
    if (gp) { beat(gp.id); S.stats.parties = (S.stats.parties || 0) + 1; } else if (S.world.owned[ctx.k]) { S.posts[ctx.k] = L; S.tdWins[L] = skipWins(L) + 1; if (isBossLevel(L)) { gold += 3; found = findRelic(Math.min(1, L / 30)); } }
    rw = gainReward(rw); S.gold += gold;
  }
  persist();
  const k = ctx.k, again = !gp;
  $('#bbar').className = 'hidden';
  openSheet(win ? 'The line held!' : 'They broke through', `<div class="bigstars">${[0, 1, 2].map(i => `<span class="${i < sg.stars ? 'on' : ''}">${icon('rduck', 54)}</span>`).join('')}</div>
    <p class="c"><b>${sg.kills}</b> ducks bonked · flag ${sg.lives}/${sg.maxLives}</p>${found ? relicRow(found) : ''}${report()}${mvp}${win ? `<div class="lootrow">${RES_KEYS.map(r => `<span>${icon(r, 26)} ${fmt(rw[r] || 0)}</span>`).join('')}${gold ? `<span>${icon('gold', 26)} ${gold}</span>` : ''}</div>` : ''}${cheerRow(cheer('siege', win, { tried: sg.wave > 2 }))}
    <p class="hl c">${win ? (gp ? 'The war party ran for it.' : `Outpost level ${L}: +${Math.round(L * POST_PAY * 100)}% income, a stronger wall and more garrison room.${L === FORT.need ? '<br><b>Defenses unlocked!</b> Build turrets that stay here: tap this land on the World map.' : ''}${skipWins(L) === SKIP_NEED ? `<br>You have proven level ${L}. Skip it on any other outpost!` : skipWins(L) < SKIP_NEED ? `<br><small>Level ${L} won on ${skipWins(L)} of ${SKIP_NEED} outposts. Then you can skip it elsewhere.</small>` : ''}`) : gp ? 'They are still marching. Try again before they arrive.' : 'Upgrade turrets in your Yard, or send reinforcements, then try again.'}</p>`,
    [{ label: 'World map', cls: again ? '' : 'main', fn: () => { closeSheet(); go('map'); } }, ...(again ? [{ label: win ? `Level ${L + 1}` : 'Try again', cls: 'main', fn: () => { closeSheet(); go('td', { k }); } }] : [])], { cls: 'results' + (win ? '' : ' lose') });
  if (win) sfx('cheer');
}

const list = [];
// The road is painted once per fight: a packed track with raised banks, ruts, pebbles and shade along its far side.
const GLOW = { arc: '#8cddff', gravity: '#ba8bff', gerald: '#ffd070', clap: '#8ab8ff', laser: '#6aff9a', paint: '#ff8ac8', flak: '#ff9a5a' };
let roadPic = null, roadFor = null;
function paintRoad() {
  const K = 1.5, w = GRID * HW * 2 + 40, h = GRID * HH * 2 + 40, c = document.createElement('canvas'); c.width = w * K; c.height = h * K; const g = c.getContext('2d'); g.scale(K, K); g.translate(w / 2, 20);
  const ice = ctx.lair === 'christmas', snow = HOL.snow, biome = sg.road.biome, P = (x, y) => [(x - y) * HW, (x + y) * HH], R = rnd(ctx.seed || 5), has = new Set(sg.road.tiles.map(([x, y]) => x + y * 99));
  const fill = (d, grow, col) => { g.beginPath(); for (const [x, y] of sg.road.tiles) { const e = grow, p = [P(x - e, y - e), P(x + 1 + e, y - e), P(x + 1 + e, y + 1 + e), P(x - e, y + 1 + e)]; p.forEach(([u, v], i) => i ? g.lineTo(u, v + d) : g.moveTo(u, v + d)); g.closePath(); } g.fillStyle = col; g.fill(); };
  // Distinct scenery is painted into the battlefield rather than obstructing play.
  if (!snow && !ctx.lair) {
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      if (has.has(i + j * 99)) continue;
      const pts = [P(i, j), P(i+1, j), P(i+1, j+1), P(i, j+1)];
      g.globalAlpha = .36 + R() * .13; g.fillStyle = biome.grass; g.beginPath(); pts.forEach(([a,b],k) => k ? g.lineTo(a,b) : g.moveTo(a,b)); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    for (const o of sg.road.decor) {
      const [x,y] = P(o.x+.5, o.y+.5), s = o.s, e = (rx,ry,c, yy=0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x,y+yy,rx*s,ry*s,0,0,7); g.fill(); };
      e(17,8,'rgba(23,19,30,.24)',2);
      if (biome.id === 'marsh') {
        e(17,8,'#43858c'); e(14,6,'#64a6b2'); e(9,2,'#96cbd1',-1);
        for (let n = 0; n < 5; n++) { const a = n*1.7; g.strokeStyle = '#b0ca94'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x+Math.cos(a)*11*s,y+Math.sin(a)*5*s); g.lineTo(x+Math.cos(a)*15*s,y-10*s+Math.sin(a)*4*s); g.stroke(); }
      } else if (biome.id === 'rift' || biome.id === 'ashen') {
        for (let n = 0; n < 3; n++) { const a = x+(n-1)*9*s, b = y+(n%2)*3*s, ht = (10+o.v*14+n*4)*s;
          g.fillStyle = biome.id === 'rift' ? '#62548e' : '#55454b'; g.beginPath(); g.moveTo(a-5*s,b-4*s); g.lineTo(a+2*s,b-ht); g.lineTo(a+7*s,b-3*s); g.lineTo(a,b+4*s); g.closePath(); g.fill();
          g.fillStyle = biome.accent; g.beginPath(); g.moveTo(a+2*s,b-ht); g.lineTo(a-5*s,b-4*s); g.lineTo(a+1*s,b-6*s); g.closePath(); g.fill();
        }
      } else if (biome.id === 'ruins') {
        for (let n = 0; n < 2; n++) { const a=x+(n?7:-7)*s,b=y+(n?1:4)*s,ht=(8+n*8+o.v*10)*s; g.fillStyle='#535d68';g.fillRect(a-4*s,b-ht,9*s,ht);g.fillStyle='#b0c3c4';g.fillRect(a-4*s,b-ht,9*s,3*s);g.fillStyle='#89999e';g.fillRect(a-4*s,b-ht+3*s,3*s,ht-3*s); }
      } else if (biome.id === 'canyon') {
        e(14,7,'#936b53'); e(11,6,'#c5936a',-5*s); e(6,3,'#ecc69a',-7*s);
      } else {
        for (let n=0;n<4;n++) { const a=n*1.57,b=x+Math.cos(a)*7*s,c=y+Math.sin(a)*4*s; g.fillStyle='#41784f';g.beginPath();g.arc(b,c,4*s,0,7);g.fill();g.fillStyle=biome.accent;g.beginPath();g.arc(b,c-3*s,2.2*s,0,7);g.fill(); }
      }
    }
  }
  fill(3, .16, snow ? 'rgba(70,100,165,.45)' : 'rgba(24,40,16,.4)'); fill(-1, .14, ice ? '#e8f4ff' : snow ? '#ffffff' : biome.edge); fill(0, .02, ice ? '#7f9fc4' : biome.bed); fill(4, -.0, ice ? '#a9c6e4' : biome.top);
  g.globalCompositeOperation = 'source-atop';
  for (const [x, y] of sg.road.tiles) {
    for (let i = 0; i < 9; i++) { const [a, b] = P(x + R(), y + R()), l = R() < .5; g.fillStyle = l ? 'rgba(255,240,205,.3)' : ice ? 'rgba(50,80,140,.2)' : 'rgba(70,40,16,.26)'; g.beginPath(); g.ellipse(a, b, 3 + R() * 9, 1.4 + R() * 3, 0, 0, 7); g.fill(); }
    if (R() < .6) { const [a, b] = P(x + .2 + R() * .6, y + .2 + R() * .6); g.fillStyle = 'rgba(30,20,30,.4)'; g.beginPath(); g.ellipse(a + 1.4, b + 1.4, 4, 2.2, 0, 0, 7); g.fill(); g.fillStyle = ice ? '#dcecfa' : '#a39a8c'; g.beginPath(); g.ellipse(a, b, 3.6, 2.2, 0, 0, 7); g.fill(); g.fillStyle = '#fff8'; g.beginPath(); g.ellipse(a - .8, b - .7, 1.6, .8, 0, 0, 7); g.fill(); }
  }
  // two wheel ruts along the middle, then sun from the upper left
  const pts = sg.road.pts; for (const [o, col] of [[-.42, 'rgba(70,40,20,.3)'], [.42, 'rgba(70,40,20,.3)'], [-.36, 'rgba(255,240,210,.22)'], [.48, 'rgba(255,240,210,.22)']]) { g.strokeStyle = ice ? col.replace('70,40,20', '50,80,140') : col; g.lineWidth = 3.4; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = P(x, y + o); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); }
  const k = g.createLinearGradient(-w * .3, 0, w * .3, h); k.addColorStop(0, 'rgba(255,230,170,.28)'); k.addColorStop(1, 'rgba(30,30,110,.26)'); g.fillStyle = k; g.fillRect(-w / 2, -20, w, h);
  grain(g, c.width, c.height, .35, 1.2, .6, 3, 'soft-light'); c.k = K; c.ax = w / 2; c.ay = 20; return c;
}
function drawRoad(g, z) {
  if (roadFor !== sg.road) { roadFor = sg.road; roadPic = paintRoad(); }
  const [x, y] = tileScreen(0, 0), q = z / roadPic.k; g.drawImage(roadPic, x - roadPic.ax * z, y - roadPic.ay * z, roadPic.width * q, roadPic.height * q);
}
function draw() {
  drawGround(ctx && ctx.lair ? 'lair' : 'duck'); if (!sg) return;
  const g = V.g, z = V.cam.z;
  drawRoad(g, z);
  // arrows on the road until the first wave, so you can see which way they come
  const { pts } = sg.road;
  g.strokeStyle = 'rgba(255,240,200,.45)'; g.lineWidth = 4 * z; g.setLineDash([12 * z, 14 * z]); g.lineDashOffset = -V.t * 26 * z; g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = tileScreen(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.setLineDash([]);
  list.length = 0;
  const oval = (x, y, r, fill, line, w = 2) => { const [cx, cy] = tileScreen(x, y); g.beginPath(); g.ellipse(cx, cy, r * HW * 1.414 * z, r * HW * .707 * z, 0, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } };
  for (const u of sg.ducks) if (!u.dead) {
    if (u.tele > 0) { oval(u.x, u.y, HONK_R, 'rgba(232,64,42,.16)', '#ff8a6a'); oval(u.x, u.y, HONK_R * (1 - u.tele / HONK_T), 'rgba(232,64,42,.28)', null); }
    if (u.gold) { oval(u.x, u.y, .9 + Math.sin(V.t * 8) * .12, 'rgba(255,208,74,.6)', '#fff6c0', 3); }
    if (u.weak > 0) oval(u.x, u.y, 1, 'rgba(90,216,255,.35)', '#9adfff');
  }
  // the road a chosen pad covers, and lines between turrets that help each other
  if (sel !== null) { const p = sg.pads[sel], r = p.b ? p.b.def.range : sg.probe(sel, 'gerald').def.range; tileFill(sg.road.tiles.filter(([x, y]) => Math.hypot(x + .5 - p.x - 1, y + .5 - p.y - 1) <= r), 'rgba(255,240,140,.42)'); if (!p.b) oval(p.x + 1, p.y + 1, r, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.7)'); }
  for (const p of sg.pads) if (p.b) for (const c of sg.pairs(p.b)) if (c.to === p.b.t) { const q = sg.pads[c.pad], [a, b] = tileScreen(p.x + 1, p.y + 1), [x, y] = tileScreen(q.x + 1, q.y + 1); for (const [w, col] of [[7, 'rgba(20,12,6,.55)'], [3.5, '#7ae8ff']]) { g.strokeStyle = col; g.lineWidth = w * z; g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); } }
  const me = sel_(); if (me && !me.dead) { const o = me.post !== null ? .9 : 0; oval(me.x + o * .45, me.y - o * .35, o ? 1.5 : .62, 'rgba(255,255,255,.25)', HEROES[me.hid].color, 3 * z); if (me.post === null && Math.hypot(me.hx - me.x, me.hy - me.y) > .4) oval(me.hx, me.hy, .4, null, '#fff'); }
  for (const p of sg.pads) {
    const on = sel === p.i;
    if (!p.b) { footprint(p.x + .1, p.y + .1, 1.8, on ? 'rgba(255,230,120,.75)' : 'rgba(60,50,40,.35)', on ? '#fff6c0' : 'rgba(255,255,255,.75)'); const [x, y] = tileScreen(p.x + 1, p.y + 1); if (p.spot) { footprint(p.x + .1, p.y + .1, 1.8, on ? null : p.spot === 'hill' ? 'rgba(90,200,90,.6)' : 'rgba(255,170,40,.65)', p.spot === 'hill' ? '#b0ffb0' : '#ffe27a'); g.drawImage(iconCanvas(p.spot === 'hill' ? 'up' : 'power'), x - 13 * z, y - 15 * z, 26 * z, 26 * z); } else label('+', x, y, 24 * z, on ? '#fff' : 'rgba(255,255,255,.85)'); }
    else { if (on) { const [cx, cy] = tileScreen(p.x + 1, p.y + 1), r = p.b.def.range; g.fillStyle = 'rgba(255,255,255,.12)'; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, r * HW * 1.414 * z, r * HW * .707 * z, 0, 0, 7); g.fill(); g.stroke(); } list.push(p.b); }
  }
  drawScene(list, [...sg.ducks, ...sg.crew.filter(u => !u.dead || u.hit > 0)], u => { const [x, y] = tileScreen(u.x, u.y), up = u.hero && u.post !== null ? 24 * z : 0; drawUnit(g, u, x + up, y - up * .1, z * (u.boss ? 1.9 : 1), u.hid, V.t);
    if (u.gold && !u.dead) g.drawImage(iconCanvas('gold'), x - 11 * z, y - 58 * z + Math.sin(V.t * 6) * 3 * z, 22 * z, 22 * z); }, { extra: (b, sx, sy) => { if (sg.pads[b.pad].spot) g.drawImage(iconCanvas(sg.pads[b.pad].spot === 'hill' ? 'up' : 'power'), sx + 22 * z, sy + 40 * z, 18 * z, 18 * z); if (b.jam > 0) label('Jammed', sx, sy - 4 * z, 12, '#e0b0ff'); if (b.path) { g.drawImage(iconCanvas('star'), sx - 8 * z, sy + 52 * z, 16 * z, 16 * z); return; } for (let i = 0; i < b.tl; i++) { g.fillStyle = '#20140c'; g.fillRect(sx + (i * 8 - b.tl * 4) * z - 1, sy + 58 * z - 1, 6 * z + 2, 6 * z + 2); g.fillStyle = '#ffd04a'; g.fillRect(sx + (i * 8 - b.tl * 4) * z, sy + 58 * z, 6 * z, 6 * z); } } });
  // A high-contrast badge stays over the tower, even if the champion sprite is hidden behind it.
  for (const h of sg.heroes) {
    const i=h.post ?? h.to; if(i===null || !sg.pads[i]?.b) continue;
    const p=sg.pads[i], [x,y]=tileScreen(p.x+1,p.y+1,56);
    const posted=h.post===i, r=Math.max(8,13*z), c=posted?'#53df8a':'#ffd374';
    const txt=HEROES[h.hid].name.split(' ')[0], fs=Math.max(10,12*z);
    g.save(); g.font='800 '+fs+'px system-ui'; const w=g.measureText(txt).width+2*r+8;
    g.fillStyle='rgba(16,20,31,.94)'; g.strokeStyle=c; g.lineWidth=2; g.beginPath(); g.roundRect ? g.roundRect(x-w/2,y-r-3,w,2*r+6,6) : g.rect(x-w/2,y-r-3,w,2*r+6); g.fill();g.stroke();
    g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(posted?'✓':'→',x-w/2+r+2,y);
    g.fillStyle='#fff';g.fillText(txt,x+r*.6,y);g.restore();
  }
  // your flag at the end of the road
  const [ex, ey] = tileScreen(...pts[pts.length - 1]), fy = ey - 62 * z;
  g.fillStyle = '#20140c'; g.fillRect(ex - 3 * z, fy, 6 * z, 64 * z); g.fillStyle = '#e8f4ff'; g.fillRect(ex - 1.5 * z, fy, 3 * z, 62 * z);
  g.beginPath(); g.moveTo(ex + 2 * z, fy); for (let i = 0; i <= 4; i++) g.lineTo(ex + (2 + i * 10) * z, fy + Math.sin(V.t * 5 - i) * 3 * z); for (let i = 4; i >= 0; i--) g.lineTo(ex + (2 + i * 10) * z, fy + 24 * z + Math.sin(V.t * 5 - i) * 3 * z); g.closePath(); g.fillStyle = '#2f7ff0'; g.fill(); g.lineWidth = 3 * z; g.strokeStyle = '#20140c'; g.stroke();
  g.drawImage(iconCanvas('rduck'), ex + 10 * z, fy + 1 * z, 22 * z, 22 * z);
  // turrets hum with a little light of their own colour
  for (const p of sg.pads) if (p.b) { const [x, y] = tileScreen(p.x + 1, p.y + 1, 24); glow(g, x, y, 34 * z, GLOW[p.b.t] || '#ffd890', .26 + .08 * Math.sin(V.t * 2.4 + p.i)); }
  air(g, V.W, V.H, V.t, { snow: HOL.snow, sun: ctx.lair ? .25 : 1, corner: ctx.lair ? .6 : .4 });
  for (const f of sg.fx) fx(g, f, z);
  if (sg.buff > 0) { g.globalAlpha = .1 + .05 * Math.sin(V.t * 10); g.fillStyle = '#ff5a2a'; g.fillRect(0, 0, V.W, V.H); g.globalAlpha = 1; }
}
