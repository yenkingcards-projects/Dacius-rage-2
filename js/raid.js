import { terrainGuard } from './gardens.js';
// The battle screen: raids on duck camps, and duck raids on your Yard.
import { cheer } from './holidays.js';
import { cheerRow } from './merchant.js';
import { B, U, UNIT_ORDER, HEROES, HERO_ORDER, CHAMPS, POWER_CD, GRID, RES_KEYS, RES, POSSUM_B } from './data.js';
import { yardSize, S, persist, lvOf, hallLv, gain, bonus, isDeco, hasHero, heroLv, heroX, fx as relics, findRelic, getWorld, nextSpeed, HOME, armyPower, armyRoom, gildU, gildMul, limitOf } from './save.js';
const gildB = t => gildMul(S.glim && S.glim.b[t]);
import { planSheet, planName, squadsFor, squadSize, faces } from './plans.js';
import { Battle, DT, raidOpts, partyWaves, campGuards } from './battle.js';
// Minutes between duck raids on your Yard: this many, plus up to half again. (It was 6 to 10.)
export const RAID_GAP = 40;
import { beat, groupById, RIVALS } from './npc.js';
import { V, T, drawGround, drawScene, fitYard, focusOn, tileScreen, tileFill, shake, bar, pickAt, HW } from './view.js';
import { openSheet, closeSheet, toast, fmt, $, flyTo, banner, showHud, floatText } from './ui.js';
import { icon, drawUnit, heroCard, unitCard, buildingSprite, HEAD_H, HOL } from './art.js';
import { sfx } from './audio.js';
import { groupReward } from './map.js';
import { campFor, claimHex, winAt, autoWins } from './conquer.js';
import { AUTO_NEED } from './data.js';
import { lootTotal } from './camp.js';
import { key, surround, NB, TERRAIN } from './world.js';
import { hash } from './rng.js';
import { tutNote, tutOn } from './tut.js';
import { relicRow } from './relicart.js';
import { glow, puff, air } from './light.js';

const SCOUT = 30;
let bt = null, ctx = null, sel = null, acc = 0, speed = 1, holding = null, go = null, done = false;
let scout = 0, parts = [], maskTiles = [], flash = 0, warned = 0, pot = null, lastHud = 0, squads = [];
export const raid = { get bt() { return bt; }, onBar: a => onBattleBar(a), enter, exit, draw, update, tap, down, move, up };
let onResult = null;
export const setOnResult = f => { onResult = f; };
// Who fights: crew from your Yard, or (on a hex raid) crew staged on your land next to it.
const army = () => (ctx && ctx.src && ctx.src !== HOME && S.garrison[ctx.src]) || S.crew;
function stages() {
  const t = ctx.tile; if (!t || ctx.friendly) return [];
  const l = NB.map(([dq, dr]) => key(t.q + dq, t.r + dr)).filter(k => k !== HOME && S.world.owned[k] && armyRoom(S.garrison[k]));
  return l.length ? [HOME, ...l] : [];
}

function enter(nav, opts) {
  V.gildLook = opts.mode === 'defend' ? t => (S.glim && S.glim.b[t]) || 0 : null; V.kingdom = opts.mode === 'defend' ? S.cos.kingdom : 'classic'; // your own Yard shows its gold
  go = nav; ctx = opts; bt = null; sel = null; acc = 0; speed = S.speed || 1; holding = null; done = false; squads = []; parts = []; flash = 0; warned = 0; scout = 0;
  fitYard(false, opts.mode === 'defend' ? yardSize() : opts.friend ? (opts.friend.size || GRID) : GRID);
  $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden'); showHud(false);
  if (opts.friend) ctx.friendly = opts.friend;
  if (opts.field) { ctx.group = groupById(opts.field.id); if (!ctx.group) { toast('They already got where they were going.'); return go('map'); } }
  if (opts.mode === 'defend') start(null);
  else heroPick();
}
function exit() { $('#bbar').classList.add('hidden'); $('#btop').classList.add('hidden'); showHud(true); bt = null; }

// Choose a commander and look over your crew. Nothing starts until you tap Raid.
function heroPick() {
  if (!hasHero(S.hero)) S.hero = 'dacius';
  const cards = HERO_ORDER.map(id => {
    const h = HEROES[id], own = hasHero(id);
    return `<button class="hcard ${S.hero === id ? 'on' : ''} ${own ? '' : 'locked'}" data-a="p:${id}"><img src="${heroCard(id, 64)}" width="64" height="64" alt=""><b>${h.name}</b>${own ? `<small>Lv ${heroLv(id)} · ${h.pname}</small>` : `<small>${icon('lock', 14)} ${S.champ && S.champ.id === id ? 'In research' : hallLv() < CHAMPS[id].hall ? 'Rage Hall ' + CHAMPS[id].hall : 'Research'}</small>`}</button>`;
  }).join('');
  const st = stages();
  if (ctx.src === undefined) ctx.src = st.reduce((b, k) => armyPower(k === HOME ? S.crew : S.garrison[k]) > armyPower(b === HOME ? S.crew : S.garrison[b]) ? k : b, HOME);
  const crew = UNIT_ORDER.filter(k => army()[k]).map(k => `<span><img src="${unitCard(k, 36)}" width="36" height="36" alt=""><em>${army()[k]}</em></span>`).join('');
  const t = ctx.tile || {}, gp = ctx.group, h = HEROES[S.hero];
  const name = ctx.friendly ? ctx.friendly.name + '\'s Yard' : gp ? (gp.loot ? 'Supply cart' : gp.kind === 'duck' ? 'Duck war party' : RIVALS[gp.kind].short + ' war party') : t.rival !== undefined ? RIVALS[t.rival].short + ' fort' : t.type === 'outpost' ? RES[t.res].name + ' Outpost' : t.type === 'stronghold' ? 'Stronghold' : 'Duck Camp';
  const sr = surrounded(), sq = squadsFor(army()), L = t.L || 1, aw = autoWins(L);
  const from = st.length ? `<p><b>Attack from</b></p><div class="tabs" style="flex-wrap:wrap">${st.map((k, i) => `<button data-a="p:src:${k}" class="${(ctx.src || HOME) === k ? 'on' : ''}">${k === HOME ? 'Yard' : ((TERRAIN[(getWorld().get(k) || {}).land] || TERRAIN.meadow).name + ' Post')}<br><small>${armyPower(k === HOME ? S.crew : S.garrison[k])} strength</small></button>`).join('')}</div>` : '';
  const auto = ctx.tile && !ctx.friendly && t.type !== 'lair' && aw < AUTO_NEED ? `<p class="sub c">Win level ${L} or higher by hand ${AUTO_NEED} times and troops can take it on their own (${aw}/${AUTO_NEED}).</p>` : '';
  openSheet(ctx.friendly ? `Friendly raid: ${name}` : gp ? `${name} · strength ${gp.power}` : `${name} · level ${t.L}`, `${from}${sr.k > 1 ? `<p class="hl c"><b>Surrounded ${sr.n}/${sr.of}: x${sr.mul} crew power!</b></p>` : ''}<p><b>${sq.length ? `${planName(S.planOn)}: ${sq.length} squad${sq.length > 1 ? 's' : ''}, in this order` : 'Your crew'}</b></p><div class="queue">${sq.length ? sq.map((q, i) => `<b class="sqn">${i + 1}</b>${faces(q, 28)}`).join('') : crew || '<b>No crew yet. Only your champion will fight.</b>'}</div><p><b>Champion</b></p><div class="grid heroes">${cards}</div><p class="sub c"><b>${h.pname}</b>: ${h.pdesc}</p>${auto}`,
    [{ label: 'Back', fn: leave }, { label: `${icon('plan', 20)} Plan`, off: !crew, fn: () => { closing = true; closeSheet(); planSheet(heroPick); } }, { label: `${icon('raid', 24)} ${gp ? (gp.loot ? 'Ambush!' : 'Fight!') : 'Raid!'}`, cls: 'main big', fn: () => { const id = S.hero; closing = true; closeSheet(); start(id); } }], { wide: true, onClose: () => { if (!closing) leave(); } });
  closing = false;
}
let closing = false;
const surrounded = () => ctx.tile && !ctx.friendly ? surround(getWorld(), S.world.owned, ctx.tile.q, ctx.tile.r) : { n: 0, of: 0, k: 0, mul: 1 };
function leave() { closing = true; closeSheet(); go(ctx.friendly ? 'yard' : 'map'); }
raid.pick = id => {
  if (!bt && id.startsWith('src:')) { ctx.src = id.slice(4); closing = true; return heroPick(); }
  if (bt || !HEROES[id]) return;
  if (!hasHero(id)) return toast('Research this champion first: Crew, then Champions.');
  S.hero = id; closing = true; heroPick();
};

function start(hero) {
  if (ctx.mode === 'defend') {
    const layout = S.yard.filter(e => !e.fresh && !isDeco(e)).map(e => ({ t: e.t, lv: e.lv, x: e.x, y: e.y }));
    const land = bonus().land, seed = hash(S.world.seed, Date.now() / 1000 | 0);
    bt = new Battle({ layout, size: yardSize(), mode: 'defend', ...raidOpts(hallLv(), land, seed, yardSize()), seed, gear: relics(), gild: gildB });
    if (ctx.skip) bt.finish(); else { sfx('alarm'); banner('Ducks incoming!'); }
  } else if (ctx.friendly) {
    // practice raid on a friend's Yard: no loot, no crew lost
    const layout = ctx.friendly.layout.map(e => ({ ...e, loot: B[e.t].kind === 'core' || B[e.t].kind === 'store' || B[e.t].kind === 'prod' ? { planks: 1, bolts: 1, snacks: 1 } : null }));
    pot = { planks: 0, bolts: 0, snacks: 0 };
    bt = new Battle({ layout, army: { ...army() }, hero, lawn: lvOf('lawn') || 1, levels: S.levels, heroLv: heroLv(hero), heroX: heroX(hero), gildU, size: ctx.friendly.size || GRID, mode: 'raid', seed: hash(7, Date.now() / 1000 | 0), defendAll: 1 });
    sel = UNIT_ORDER.find(k => bt.army[k] > 0) || 'hero';
    scout = SCOUT; maskTiles = [];
    for (let j = 0; j < bt.N; j++) for (let i = 0; i < bt.N; i++) if (bt.mask[j * bt.N + i]) maskTiles.push([i, j]);
  } else if (ctx.group) {
    const gp = ctx.group, seed = hash(gp.id, gp.t0 / 1000 | 0);
    pot = groupReward(gp);
    bt = new Battle({ layout: [], army: { ...army() }, hero, lawn: lvOf('lawn') || 1, levels: S.levels, heroLv: heroLv(hero), heroX: heroX(hero), gildU, mode: 'field', crewMul: 1 + relics().crew, waves: partyWaves(gp.power, seed), duckMul: 1 + .1 * (hallLv() - 1), seed, limit: 120 });
    sel = UNIT_ORDER.find(k => bt.army[k] > 0) || 'hero';
    scout = 10; maskTiles = [];
    for (let j = 0; j < bt.N; j++) for (let i = 0; i < bt.N; i++) if (bt.mask[j * bt.N + i]) maskTiles.push([i, j]);
    banner(gp.loot ? 'Ambush!' : 'Intercept!');
  } else {
    const t = ctx.tile, layout = campFor(t);
    pot = lootTotal(layout);
    bt = new Battle({ layout, army: { ...army() }, hero, lawn: lvOf('lawn') || 1, levels: S.levels, heroLv: heroLv(hero), heroX: heroX(hero), gildU, mode: 'raid', seed: hash(t.seed, Date.now() / 1000 | 0), crewMul: surrounded().mul * (1 + relics().crew),
      guards: campGuards(t.L, layout, t.seed), duckMul: (1 + .12 * (t.L - 1) + (t.type === 'lair' ? .02 * t.L : 0)) * terrainGuard(t) });
    sel = UNIT_ORDER.find(k => bt.army[k] > 0) || 'hero';
    scout = SCOUT; tutNote('raidstart');
    maskTiles = [];
    for (let j = 0; j < bt.N; j++) for (let i = 0; i < bt.N; i++) if (bt.mask[j * bt.N + i]) maskTiles.push([i, j]);
  }
  if (bt.mode !== 'defend') { squads = squadsFor(bt.army); if (squads.length) sel = 'sq:0'; }
  focusOn(bt.bs.length ? bt.bs : [{ x: 6, y: 6, s: 12 }]);
  buildBar();
}

function buildBar() {
  const bb = $('#bbar');
  if (bt.mode === 'defend') {
    bb.innerHTML = `<div class="tip">Ducks are raiding your Yard. Your defenses do the work.</div>
      <button data-b="skip" class="skip t">${icon('speed', 22)}<small>Skip</small></button>
      <button data-b="speed" class="sp t" id="b-speed">${icon('speed', 22)}<small>x${speed}</small></button>`;
  } else {
    bb.innerHTML = `<button data-b="skip" id="b-skip" class="skip t hidden">${icon('speed', 22)}<small>Skip to end</small></button>` + squads.map((q, i) => `<button data-b="sq:${i}" id="sq-${i}" class="sq t"><img src="${unitCard(UNIT_ORDER.reduce((a, u) => (q[u] || 0) > (q[a] || 0) ? u : a), 40)}" width="40" height="40" alt=""><span>${i + 1}</span><small id="sqn-${i}">${squadSize(q)} crew</small></button>`).join('') + UNIT_ORDER.filter(k => army()[k]).map(k => `<button data-b="${k}" class="t"><img src="${unitCard(k, 44)}" width="44" height="44" alt=""><span id="n-${k}"></span><small>${U[k].name.split(' ').pop()}</small></button>`).join('') +
      `<button data-b="hero" class="hero t"><img src="${heroCard(bt.heroId, 44)}" width="44" height="44" alt=""><span id="n-hero"></span><small>${HEROES[bt.heroId].name}</small></button>
       <button data-b="power" id="b-power" class="pw t"><i></i>${icon('power', 26)}<small>${HEROES[bt.heroId].pname}</small></button>
       <button data-b="speed" class="sp t" id="b-speed">${icon('speed', 22)}<small>x${speed}</small></button>
       <button data-b="end" class="end t" id="b-end"><small>End</small></button>`;
  }
  bb.classList.remove('hidden'); $('#btop').classList.remove('hidden');
  // the top bar is built once; hudBar only changes text and classes after this
  const left = bt.mode === 'raid'
    ? `<b class="t">Loot taken</b>${RES_KEYS.map(k => `<div>${icon(k, 18)}<b class="t" id="lt-${k}">0</b><small>/ ${fmt(pot[k])}</small></div>`).join('')}`
    : `<b class="t">${bt.mode === 'field' ? 'Enemies' : 'Ducks'}</b><div>${icon('duck', 18)}<b class="t" id="hb-left"></b></div><div>${icon('rduck', 18)}<b class="t" id="hb-kills"></b></div>`;
  $('#btop').innerHTML = `<div class="loot">${left}</div><div class="mid"><div class="pct t" id="hb-pct">0%</div><div class="stars">${[0, 1, 2].map(i => `<span id="hb-s${i}">${icon('rduck', 26)}</span>`).join('')}</div></div><div class="tm" id="hb-tm"><small id="hb-tl"></small><b class="t" id="hb-tv"></b></div>`;
  hudBar();
}
function onBattleBar(a) {
  if (!bt || bt.over) return;
  if (a === 'speed') { speed = nextSpeed(); $('#b-speed small').textContent = 'x' + speed; sfx('tap'); return; }
  if (a === 'skip') { sfx('whoosh'); bt.finish(); hudBar(); return; }
  if (a.startsWith('sq:')) { liveSquads(); if (!squads[+a.slice(3)].used) { sel = a; sfx('tap'); } return hudBar(); }
  if (a === 'end') {
    if (scout > 0 && !bt.units.length) { sfx('tap'); bt.end(); return; }
    return openSheet('End the battle?', '<p>Your crew stops here and you keep what you have so far.</p>', [{ label: 'Keep fighting', fn: closeSheet }, { label: 'End battle', cls: 'danger', fn: () => { closeSheet(); bt.end(); } }]);
  }
  if (a === 'power') {
    if (!bt.heroUnit) return toast('Drop your commander first.');
    if (!bt.power()) toast(bt.heroUnit.dead ? 'Your commander is resting.' : 'Not ready yet.');
    else { shake(4); banner(HEROES[bt.heroId].pname + '!'); }
    return;
  }
  if (a === 'hero' ? bt.heroLeft : bt.army[a] > 0) { sel = a; sfx('tap'); }
  hudBar();
}

function hudBar() {
  if (!bt) return;
  if (bt.mode !== 'defend') {
    for (const k of UNIT_ORDER) { const el = $('#n-' + k); if (el) { el.textContent = 'x' + (bt.army[k] || 0); el.parentElement.classList.toggle('on', sel === k); el.parentElement.classList.toggle('off', !bt.army[k]); } }
    liveSquads();
    squads.forEach((q, i) => { const el = $('#sq-' + i); if (el) { el.classList.toggle('on', sel === 'sq:' + i); el.classList.toggle('used', !!q.used); const n = $('#sqn-' + i); if (n) n.textContent = q.n + ' crew'; } });
    const sk = $('#b-skip'); if (sk) sk.classList.toggle('hidden', bt.stars < 2 || bt.over);
    const he = $('#n-hero'); if (he) { he.textContent = bt.heroLeft ? 'x1' : ''; he.parentElement.classList.toggle('on', sel === 'hero'); he.parentElement.classList.toggle('off', !bt.heroLeft); }
    const pw = $('#b-power');
    if (pw) {
      const ready = bt.heroUnit && !bt.heroUnit.dead && bt.powerCd <= 0;
      pw.classList.toggle('ready', !!ready); pw.classList.toggle('off', !bt.heroUnit || bt.heroUnit.dead);
      pw.querySelector('i').style.height = (bt.powerCd > 0 ? (1 - bt.powerCd / POWER_CD) * 100 : 100) + '%';
    }
    const end = $('#b-end small'); if (end) end.textContent = bt.units.length ? 'End' : 'Leave';
  }
  const T_ = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== v) el.textContent = v; };
  for (let i = 0; i < 3; i++) { const el = document.getElementById('hb-s' + i); if (el) el.className = i < bt.stars ? 'on' : ''; }
  if (bt.mode === 'raid') for (const k of RES_KEYS) T_('lt-' + k, fmt(bt.loot[k]));
  else { T_('hb-left', (bt.alive.duck + bt.waves.length) + ' left'); T_('hb-kills', bt.kills + ' bonked'); }
  T_('hb-pct', Math.round(bt.pct * 100) + '%');
  const tm = document.getElementById('hb-tm'); if (tm) tm.classList.toggle('scout', scout > 0);
  T_('hb-tl', scout > 0 ? 'Scouting' : 'Time left'); T_('hb-tv', scout > 0 ? Math.ceil(scout) + 's' : tclock(bt.limit - bt.t));
}
const tclock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function update(dt) {
  if (!bt) return;
  if (flash > 0) flash -= dt;
  if (scout > 0 && !bt.over) { scout -= dt; if (scout <= 0) { scout = 0; banner('Fight!'); } }
  if (scout <= 0) {
    acc += Math.min(.1, dt) * speed;
    while (acc >= DT) { acc -= DT; bt.step(); }
  }
  if (holding && bt.mode !== 'defend') { holding.t -= dt; if (holding.t <= 0) { holding.t = .12; drop(holding.x, holding.y); } }
  for (const s of bt.sounds) sfx(s);
  bt.sounds.length = 0;
  for (const e of bt.ev) event(e);
  bt.ev.length = 0;
  // debris and smoke
  for (const p of parts) {
    p.ttl -= dt;
    if (p.k === 'chunk' || p.k === 'ember') { p.x += p.vx * dt; p.y += p.vy * dt; p.vh -= 420 * dt; p.h += p.vh * dt; if (p.h < 0) { p.h = 0; p.vh *= -.35; p.vx *= .5; p.vy *= .5; } p.rot += p.vr * dt; }
    else { p.h += 22 * dt; p.r += 14 * dt; }
  }
  parts = parts.filter(p => p.ttl > 0);
  if ((lastHud += dt) > .15) { lastHud = 0; hudBar(); }
  if (bt.over && !done) { done = true; setTimeout(results, ctx.skip ? 200 : 1100); }
}

function event(e) {
  if (e.k === 'star') {
    banner(`${icon('rduck', 44)} ${['', 'One duck!', 'Two ducks!', 'Three ducks!'][e.n] || ''}`);
    shake(6);
  } else if (e.k === 'down') {
    const b = e.b, big = b.s >= 3, cx = b.x + b.s / 2, cy = b.y + b.s / 2;
    shake(b.kind === 'wall' ? 1.5 : big ? 9 : 4);
    if (b.kind !== 'wall') sfx('thud');
    const cols = b.kind === 'wall' ? ['#9a6a3a', '#c8a070'] : ['#8a5a32', '#c4ccd6', '#e8402a', '#6a6a72'];
    const n = b.kind === 'wall' ? 4 : 10 + b.s * 3;
    for (let i = 0; i < n && parts.length < 220; i++) {
      const a = Math.random() * 7;
      parts.push({ k: 'chunk', x: cx + (Math.random() - .5) * b.s * .6, y: cy + (Math.random() - .5) * b.s * .6, h: 10 + Math.random() * 20, vx: Math.cos(a) * (.6 + Math.random() * 1.6), vy: Math.sin(a) * (.6 + Math.random() * 1.6), vh: 120 + Math.random() * 160, rot: a, vr: (Math.random() - .5) * 12, c: cols[i % cols.length], s: 2 + Math.random() * 3, ttl: 1 + Math.random() * .6 });
    }
    if (b.kind !== 'wall') for (let i = 0; i < 4 + b.s; i++) parts.push({ k: 'smoke', x: cx + (Math.random() - .5) * b.s * .7, y: cy + (Math.random() - .5) * b.s * .7, h: 6 + Math.random() * 18, r: 6 + Math.random() * 6, ttl: 1.4 + Math.random() * .8, max: 2.2 });
    if (b.kind !== 'wall') embers(cx, cy, 10 + b.s * 5);
    if (bt.mode === 'raid' && b.loot) {
      const [sx, sy] = tileScreen(cx, cy, 20);
      for (const k of RES_KEYS) if (b.loot[k] > 0) flyTo(sx, sy, k, '#lt-' + k, 3);
      sfx('coins');
    }
  } else if (e.k === 'boom') {
    shake(5); embers(e.x, e.y, 12);
    for (let i = 0; i < 6; i++) parts.push({ k: 'smoke', x: e.x + (Math.random() - .5), y: e.y + (Math.random() - .5), h: 4, r: 5, ttl: 1, max: 1 });
  }
}

// hot sparks thrown up by a blast
function embers(x, y, n) { for (let i = 0; i < n && parts.length < 260; i++) { const a = Math.random() * 7, v = .8 + Math.random() * 3; parts.push({ k: 'ember', x, y, h: 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 120 + Math.random() * 200, rot: 0, vr: 0, c: i % 3 ? '#ff9a3a' : '#ffd86a', ttl: .5 + Math.random() * .8, max: 1.3 }); } }

function drop(wx, wy) {
  if (!sel) return false;
  const x = wx / T, y = wy / T;
  if (!bt.canDeploy(x, y)) { blocked(); return false; }
  if (sel.startsWith('sq:')) return dropSquad(+sel.slice(3), x, y);
  if (bt.deploy(sel, x, y)) {
    if (scout > 0) { scout = 0; banner('Fight!'); }
    if (sel === 'hero' || !bt.army[sel]) sel = UNIT_ORDER.find(k => bt.army[k] > 0) || (bt.heroLeft ? 'hero' : null);
    hudBar();
    return true;
  }
  return false;
}
// What each squad still has, from the crew not dropped yet, in plan order. Crew you dropped one by one
// come out of the squads, and a squad with nobody left goes away instead of showing as ready.
function liveSquads() {
  if (!bt) return;
  const left = { ...bt.army };
  for (const q of squads) {
    if (q.used) continue;
    q.live = {}; q.n = 0;
    for (const u of UNIT_ORDER) { const k = Math.min(q[u] || 0, left[u] || 0); if (k > 0) { q.live[u] = k; left[u] -= k; q.n += k; } }
    if (!q.n) q.used = 1;
  }
  if (sel && sel.startsWith('sq:') && squads[+sel.slice(3)].used) { const nx = squads.findIndex(s => !s.used); sel = nx >= 0 ? 'sq:' + nx : bt.heroLeft ? 'hero' : UNIT_ORDER.find(k => bt.army[k] > 0) || null; }
}
// The whole squad lands around your finger, then the next squad in the plan is ready.
function dropSquad(i, x, y) {
  liveSquads();
  const q = squads[i]; let n = 0;
  if (q.used) return hudBar(), false;
  for (const u of UNIT_ORDER) for (let k = 0; k < (q.live[u] || 0); k++, n++) {
    const a = n * 2.4, r = .32 * Math.sqrt(n), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (!bt.deploy(u, px, py)) bt.deploy(u, x, y);
  }
  q.used = 1; if (scout > 0) { scout = 0; banner('Fight!'); }
  const nx = squads.findIndex(s => !s.used);
  sel = nx >= 0 ? 'sq:' + nx : bt.heroLeft ? 'hero' : UNIT_ORDER.find(k => bt.army[k] > 0) || null;
  hudBar(); return true;
}
function blocked() {
  if (flash <= 0) sfx('crack');
  flash = .7;
  if (warned++ % 6 === 0) toast('Drop crew on the open grass, outside the white area.');
}
function down(wx, wy) {
  if (!bt || bt.over || bt.mode === 'defend' || !sel) return false;
  if (!bt.canDeploy(wx / T, wy / T)) return false;
  const sq = sel.startsWith('sq:'); drop(wx, wy); holding = sq ? null : { x: wx, y: wy, t: .3 };
  return true;
}
function move(wx, wy) { if (holding) { holding.x = wx; holding.y = wy; } }
function up() { holding = null; }
function tap(wx, wy, px, py) {
  if (!bt || bt.over || bt.mode === 'defend') return;
  const b = pickAt(bt.bs.filter(b => b.kind !== 'wall'), px, py);
  if (b && bt.units.some(u => u.side === 'crew' && !u.dead)) { bt.setFocus(b); floatText(px, py - 30, 'Go!'); return; }
  if (sel && !bt.canDeploy(wx / T, wy / T)) blocked();
}

// ---- results ----
function results() {
  if (!bt) return;
  const stars = bt.stars, raidMode = bt.mode !== 'defend', field = bt.mode === 'field';
  let gotLoot = {}, extra = '', gold = 0, win;
  if (ctx.friendly) {
    const f = S.friends[ctx.friendly.i]; if (f) f.best = Math.max(f.best || 0, stars);
    win = stars >= 2;
    extra = `<p class="sub c">Friendly raid. Nobody loses crew or loot. Send ${ctx.friendly.name} a screenshot!</p>`;
  } else if (field) {
    const gp = ctx.group;
    for (const k in bt.lost) army()[k] = Math.max(0, (army()[k] || 0) - bt.lost[k]);
    win = stars >= 2;
    S.stats.raids++; S.stats.stars += stars; S.stats.ducks += bt.kills;
    if (win) {
      beat(gp.id); S.stats.parties = (S.stats.parties || 0) + 1;
      const rw = groupReward(gp), m = stars === 3 ? 1 : .75; for (const k in rw) rw[k] = Math.round(rw[k] * m * (1 + relics().loot));
      gotLoot = gain(rw); gold = stars === 3 ? 1 : 0; S.gold += gold;
      extra = `<p class="hl c">${gp.loot ? 'Cart captured! The supplies are yours.' : 'They turned tail and ran home!'}</p>`;
    } else extra = `<p class="sub c">They pushed through and keep marching. You can try again before they arrive.</p>`;
    const lost = Object.entries(bt.lost).map(([k, n]) => `${U[k].name} x${n}`).join(', ');
    extra += `<p class="sub c">${lost ? 'Crew bonked: ' + lost + '.' : 'Everyone made it home.'}</p>`;
  } else if (raidMode) {
    for (const k in bt.lost) army()[k] = Math.max(0, (army()[k] || 0) - bt.lost[k]);
    const loot = {}; for (const k of RES_KEYS) loot[k] = Math.floor(bt.loot[k] * (1 + relics().loot));
    gotLoot = gain(loot);
    S.stats.raids++; S.stats.stars += stars;
    if (RES_KEYS.some(k => (gotLoot[k] || 0) < loot[k])) extra += `<p class="sub c">Some loot did not fit. Upgrade a Storage Shed or your Rage Hall.</p>`;
    const lost = Object.entries(bt.lost).map(([k, n]) => `${U[k].name} x${n}`).join(', ');
    extra += `<p class="sub c">${lost ? 'Crew bonked: ' + lost + '.' : 'Everyone made it home.'}</p>`;
    const t = ctx.tile;
    win = stars >= 2;
    if (win) {
      S.stats.wins++; if (t.type !== 'lair') winAt(t.L);
      const kingdomPrize = claimHex(key(t.q, t.r));
      gold = (stars === 3 ? 1 : 0) + (t.type === 'lair' ? 5 : 0);
      S.gold += gold;
      extra = `<p class="hl c">Land claimed!${t.type === 'outpost' ? ' The outpost now sends you ' + RES[t.res].name + '.' : t.type === 'stronghold' ? ' Your nearby land is safer now.' : ''}</p>` + extra;
      if (t.type === 'lair') { extra += `<p class="c">${t.name} waddles off in a huff. "This is not over!"</p>`; S.stats.lairs = (S.stats.lairs || 0) + 1; }
      if (kingdomPrize) extra += `<p class="hl c">${kingdomPrize}</p>`;
      if (t.rival !== undefined) extra += `<p class="c">${RIVALS[t.rival].boss} shakes a fist at you from the next hex over.</p>`;
      const pb = S.pb[key(t.q, t.r)]; if (pb) extra += `<p class="c">You took the possums' ${POSSUM_B[pb].name}. ${POSSUM_B[pb].desc}</p>`;
    } else extra = `<p class="sub c">You need 2 ducks to claim the land. Train up and try again.</p>` + extra;
    tutNote('raidend');
  } else {
    const per = 4 + hallLv() * 2, reward = { planks: bt.kills * per, bolts: bt.kills * per, snacks: bt.kills * per };
    S.stats.defends++; S.stats.ducks += bt.kills;
    gotLoot = gain(reward);
    win = !stars;
    if (win) { gold = 1; S.gold += 1; extra += `<p class="hl c">Your Yard held! Golden Duck for keeping them out.</p>`; if (Math.random() < .2) extra += relicRow(findRelic(.1)); }
    else {
      const took = {}; for (const k of RES_KEYS) { took[k] = Math.floor(S.res[k] * .06 * stars); S.res[k] -= took[k]; }
      extra += `<p class="sub c">They waddled off with ${RES_KEYS.map(k => `${icon(k)} ${fmt(took[k])}`).join(' ')}. Everything gets fixed for free.</p>`;
    }
    extra = `<p class="c">Ducks bonked: <b>${bt.kills}</b></p>` + extra;
    S.raidAt = Date.now(); S.nextRaid = S.raidAt + (RAID_GAP + Math.random() * RAID_GAP / 2) * 60e3;
    extra += defendNote(bt, win);
  }
  persist(); onResult && onResult({ mode: bt.mode, win, stars, tile: ctx.tile, group: ctx.group });
  const paid = ctx.friendly ? null : cheer(raidMode ? 'raid' : 'defend', win, { tried: raidMode ? bt.pct > .15 : bt.kills > 2 });
  const title = field ? (win ? 'Victory!' : 'They got past') : raidMode ? (win ? 'Victory!' : 'Raid over') : (win ? 'Ducks driven off!' : 'The ducks got in');
  const lootRow = `<div class="lootrow">${RES_KEYS.map(k => `<span>${icon(k, 26)} <b data-n="${gotLoot[k] || 0}">0</b></span>`).join('')}${gold ? `<span>${icon('gold', 26)} <b data-n="${gold}">0</b></span>` : ''}</div>`;
  const body = `<div class="bigstars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">${icon('rduck', 54)}</span>`).join('')}</div>
    <p class="pctbig"><b>${Math.round(bt.pct * 100)}%</b> ${field ? 'of them bonked' : raidMode ? 'knocked down' : 'of your Yard knocked over'}</p>${lootRow}${cheerRow(paid)}${extra}`;
  openSheet(title, body, [
    ...(raidMode && !tutOn() && !ctx.friendly ? [{ label: 'The Sprawl', cls: 'main', fn: () => { closeSheet(); go('map'); } }] : []),
    { label: 'Back to Yard', cls: raidMode && !tutOn() ? '' : 'main', fn: () => { closeSheet(); go('yard'); } },
  ], { cls: 'results' + (win ? '' : ' lose') });
  if (win) setTimeout(() => sfx('cheer'), 300);
  stars && [0, 1, 2].slice(0, stars).forEach(i => setTimeout(() => sfx('pop'), 250 + i * 400));
  const nums = [...document.querySelectorAll('#sheet [data-n]')];
  let k = 0;
  const iv = setInterval(() => { k++; for (const el of nums) el.textContent = fmt(+el.dataset.n * Math.min(1, k / 25)); if (k >= 25) clearInterval(iv); else if (k % 3 === 0) sfx('coin'); }, 40);
}

// ---- drawing ----
function draw() {
  drawGround(ctx && ctx.mode === 'defend' ? 'home' : 'duck');
  if (!bt) return;
  const g = V.g, z = V.cam.z;
  if (bt.mode !== 'defend' && sel && !bt.over) {
    tileFill(maskTiles, flash > 0 ? `rgba(255,70,50,${.15 + .25 * Math.abs(Math.sin(flash * 9))})` : 'rgba(255,255,255,.11)');
  }
  const units = bt.units.filter(u => !u.dead || u.hit > 0);
  drawScene(bt.bs, units, u => { const [x, y] = tileScreen(u.x, u.y); drawUnit(g, u, x, y, z, bt.heroId, V.t); }, { extra: (b, sx, sy) => {
    if (b.hp < b.max && b.kind !== 'wall') {
      const sp = buildingSprite(b.t, b.lv), w = Math.max(40, b.s * 20) * z, y = sy - (sp.ay - 6) * z - 8 * z;
      bar(sx - w / 2, y, w, 6 * z, b.hp / b.max, bt.mode === 'raid' ? '#e8402a' : '#6ad04a');
    }
    if (bt.focus === b) {
      const sp = buildingSprite(b.t, b.lv), fy = sy - (sp.ay - 6) * z - 22 * z + Math.sin(V.t * 6) * 3 * z;
      g.fillStyle = '#20140c'; g.fillRect(sx - 1.5 * z, fy, 3 * z, 20 * z);
      g.fillStyle = '#e8402a'; g.beginPath(); g.moveTo(sx + 1.5 * z, fy); g.lineTo(sx + 14 * z, fy + 4 * z + Math.sin(V.t * 9) * z); g.lineTo(sx + 1.5 * z, fy + 9 * z); g.closePath(); g.fill();
    }
  } });
  // smouldering ruins keep the ground warm for a while
  for (const b of bt.bs) if (b.dead && b.kind !== 'wall') { const [x, y] = tileScreen(b.x + b.s / 2, b.y + b.s / 2, 4), q = .5 + .5 * Math.sin(V.t * 7 + b.x) * Math.sin(V.t * 3.1 + b.y); glow(g, x, y, b.s * 26 * z, '#ff7a2a', .28 + .16 * q); for (let i = 0; i < 3; i++) { const t = (V.t * .3 + i / 3 + b.x * .37) % 1; puff(g, x + (i - 1) * 8 * z + t * 14 * z, y - t * 62 * z, (7 + t * 15) * z, '#6a6068', .42 * (1 - t) * Math.min(1, t * 5)); } }
  air(g, V.W, V.H, V.t, { snow: HOL.snow, sun: .8 });
  for (const f of bt.fx) fx(g, f, z);
  for (const p of parts) {
    const [x, y] = tileScreen(p.x, p.y, p.h);
    if (p.k === 'chunk') { g.save(); g.translate(x, y); g.rotate(p.rot); g.fillStyle = '#20140c'; g.fillRect(-p.s * z - 1, -p.s * z - 1, p.s * 2 * z + 2, p.s * 2 * z + 2); g.fillStyle = p.c; g.fillRect(-p.s * z, -p.s * z, p.s * 2 * z, p.s * 2 * z); g.restore(); }
    else if (p.k === 'ember') { const q = p.ttl / p.max; glow(g, x, y, 7 * z, p.c, q); g.fillStyle = '#fff6c8'; g.fillRect(x - z, y - z, 2 * z * q + .5, 2 * z * q + .5); }
    else { const q = p.ttl / p.max; puff(g, x, y, p.r * 1.8 * z, '#8c807a', q * .85); if (q > .7) glow(g, x, y, p.r * 1.5 * z, '#ff8a3a', (q - .7) * 2.4); }
  }
}

export function fx(g, f, z) {
  const p = 1 - f.ttl / f.max;
  const P = (x, y, h = 0) => tileScreen(x, y, h);
  const ring = (x, y, r, col, w) => { const [cx, cy] = P(x, y); g.strokeStyle = col; g.lineWidth = w * z; g.beginPath(); g.ellipse(cx, cy, r * HW * 1.414 * z, r * HW * .707 * z, 0, 0, 7); g.stroke(); };
  g.globalAlpha = Math.max(0, 1 - p * .8);
  if (f.k === 'shot' || f.k === 'bullet' || f.k === 'beam' || f.k === 'paint') {
    const h1 = f.b ? (HEAD_H[f.b.t] || 30) : (f.h1 || 12);
    const [x1, y1] = P(f.x1, f.y1, h1), [x2, y2] = P(f.x2, f.y2, 12);
    const col = f.k === 'beam' ? (p < .5 ? '#7aff8a' : '#ff5a3a') : f.k === 'paint' ? '#e86aa8' : f.c || '#fff3a0';
    glow(g, x1, y1, (f.k === 'beam' ? 26 : 15) * z * (1 - p * .5), col, 1 - p); glow(g, x2, y2, (f.k === 'beam' ? 34 : 18) * z, col, .9 - p * .9);
    { const a = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * .35; g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = (f.k === 'beam' ? 16 : 7) * z; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.lineCap = 'butt'; }
    if (f.k === 'beam') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 7 * z; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    g.strokeStyle = col; g.lineWidth = (f.k === 'beam' ? 4 : f.k === 'paint' ? 4 : 2) * z;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    if (f.k !== 'shot') { g.fillStyle = col; g.beginPath(); g.arc(x2, y2, (f.k === 'bullet' ? 2.5 : 5) * z, 0, 7); g.fill(); }
  } else if (f.k === 'rocket') {
    // a firework: up in an arc, then a burst of sparks
    const [x1, y1] = P(f.x1, f.y1, 40), [x2, y2] = P(f.x2, f.y2, 34), q = Math.min(1, p / .5); g.globalAlpha = 1;
    if (q < 1) for (let i = 1; i < 6; i++) { const w = Math.max(0, q - i * .05); glow(g, x1 + (x2 - x1) * w, y1 + (y2 - y1) * w - Math.sin(w * Math.PI) * 26 * z, (13 - i * 1.6) * z, '#ff9a3a', .7 - i * .1); }
    else { const b = (p - .5) * 2; glow(g, x2, y2, (f.r || 1.5) * HW * z * (1.3 + b), '#ffd08a', .9 * (1 - b)); }
    if (q < 1) { const hx = x1 + (x2 - x1) * q, hy = y1 + (y2 - y1) * q - Math.sin(q * Math.PI) * 26 * z; g.fillStyle = '#ffd04a'; g.beginPath(); g.arc(hx, hy, 5 * z, 0, 7); g.fill(); g.fillStyle = '#e8402a'; g.beginPath(); g.arc(hx, hy, 3 * z, 0, 7); g.fill(); }
    else { const b = (p - .5) * 2, R = (f.r || 1.5) * HW * z * (.35 + b * .8); g.globalAlpha = 1 - b * .9; for (let i = 0; i < 12; i++) { const a = i * .5236; glow(g, x2 + Math.cos(a) * R, y2 + Math.sin(a) * R * .75, 13 * z, ['#ff5a4a', '#ffd04a', '#5ad8ff'][i % 3], (1 - b) * .9); g.fillStyle = ['#e8402a', '#ffd04a', '#5ad8ff'][i % 3]; g.beginPath(); g.arc(x2 + Math.cos(a) * R, y2 + Math.sin(a) * R * .75, (4.5 - b * 3) * z, 0, 7); g.fill(); } }
  } else if (f.k === 'clap' || f.k === 'honk') {
    { const [x, y] = P(f.x2, f.y2); g.save(); g.translate(x, y); g.scale(1, .5); glow(g, 0, 0, Math.max(.6, f.r || 1) * HW * 1.6 * z, f.k === 'clap' ? '#8ab4ff' : '#c080ff', .7 * (1 - p)); g.restore(); }
    ring(f.x2, f.y2, Math.max(.6, f.r || 1) * (.3 + p * .9), f.k === 'clap' ? '#bcd4ff' : '#d0a0ff', 4);
    ring(f.x2, f.y2, Math.max(.6, f.r || 1) * (.15 + p * .6), '#ffffff', 2);
  } else if (f.k === 'boom') {
    const [x, y] = P(f.x, f.y, 10), r = f.r * HW * z * (.5 + p);
    // flash, rolling fireball, dark smoke, and a wave of light along the ground
    const o = 1 - p, R0 = f.r * HW * z; g.globalAlpha = 1;
    g.save(); g.translate(x, y + 10 * z); g.scale(1, .5); glow(g, 0, 0, R0 * (2.2 + p), '#ff9a3a', o * .8); g.restore();
    ring(f.x, f.y, f.r * (.5 + p * 1.1), `rgba(255,232,180,${o * .8})`, 3.5 * o + .5);
    for (let i = 0; i < 8; i++) { const a = i * .785 + f.x, d = R0 * (.2 + p * .75); puff(g, x + Math.cos(a) * d, y + Math.sin(a) * d * .6 - p * 26 * z, R0 * (.5 + p * .5), i % 2 ? '#5a4a48' : '#8a7468', Math.min(1, o * 1.5) * .8); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + f.y, d = R0 * p * .7; glow(g, x + Math.cos(a) * d, y + Math.sin(a) * d * .6 - p * 12 * z, R0 * (.75 - p * .35), p < .3 ? '#ffd86a' : '#ff7a2a', o * o * 1.2); }
    glow(g, x, y, r * 1.2, '#fffbe0', Math.max(0, 1 - p * 3.2));
  } else if (f.k === 'spark') {
    const [x, y] = P(f.x, f.y, 12); glow(g, x, y, 13 * z * (1 - p), '#ffe08a', 1 - p); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 3 * z * (1 - p) + 1, 0, 7); g.fill();
  } else if (f.k === 'poof') {
    const [x, y] = P(f.x, f.y, 8); g.fillStyle = f.c;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.05) * p * 16 * z, y + Math.sin(i * 1.05) * p * 9 * z - p * 8 * z, (4 - p * 3) * z, 0, 7); g.fill(); }
  } else if (f.k === 'lob') {
    // arcing water balloon / bread
    const [x1, y1] = P(f.x1, f.y1, 14), [x2, y2] = P(f.x2, f.y2, 6), hx = x1 + (x2 - x1) * p, hy = y1 + (y2 - y1) * p - Math.sin(p * Math.PI) * 40 * z;
    g.globalAlpha = 1; g.fillStyle = '#1a1410'; g.beginPath(); g.arc(hx, hy, 4.5 * z, 0, 7); g.fill(); g.fillStyle = f.c === '#fff3a0' ? '#6ac8ff' : '#e8c890'; g.beginPath(); g.arc(hx, hy, 3.4 * z, 0, 7); g.fill();
  } else if (f.k === 'splat') {
    const [x, y] = P(f.x, f.y, 2); if (f.c[0] === '#' && f.c.length === 7) glow(g, x, y, f.r * HW * 1.3 * z, f.c, .55 * (1 - p)); g.fillStyle = f.c;
    for (let i = 0; i < 7; i++) { const a = i * .9; g.beginPath(); g.arc(x + Math.cos(a) * p * f.r * HW * z, y + Math.sin(a) * p * f.r * HW * .5 * z, (3.5 - p * 2.5) * z, 0, 7); g.fill(); }
    ring(f.x, f.y, f.r * (.3 + p * .7), f.c, 2);
  } else if (f.k === 'heal') {
    ring(f.x, f.y, f.r * (.2 + p * .8), '#7aff8a', 2.5);
    const [x, y] = P(f.x, f.y, 20 + p * 14); glow(g, x, y, 30 * z, '#5aff8a', .6 * (1 - p)); g.fillStyle = '#7aff8a'; g.fillRect(x - 1.5 * z, y - 5 * z, 3 * z, 10 * z); g.fillRect(x - 5 * z, y - 1.5 * z, 10 * z, 3 * z);
  } else if (f.k === 'ring') {
    ring(f.x, f.y, f.r * p, f.c, 5);
  } else if (HOL.fx) HOL.fx(g, f, z, P, V.W);
  g.globalAlpha = 1;
}

// for the tests: the squads as the battle bar sees them
export const _squads = () => ({ squads, bt, live: liveSquads });

// After a raid on your Yard: which defenses did the work, and on a loss, the most useful thing to fix.
const DEF_KINDS = Object.keys(B).filter(t => B[t].kind === 'def');
export function defendNote(bt, win) {
  const defs = bt.bs.filter(b => b.def && b.t !== 'hall'); if (!defs.length) return win ? '' : `<p class="sub c">You have no defenses yet. Build a Gerald Turret from the Shop.</p>`;
  const by = {}; for (const b of defs) { const o = by[b.t] || (by[b.t] = { n: 0, bonks: 0, lv: 0, down: 0 }); o.n++; o.bonks += b.bonks || 0; o.lv += b.lv; if (b.dead) o.down++; }
  const top = Object.entries(by).sort((a, b) => b[1].bonks - a[1].bonks).slice(0, 3).filter(([, o]) => o.bonks);
  let html = top.length ? `<p class="c"><small>${top.map(([t, o]) => `${B[t].name}${o.n > 1 ? ' ×' + o.n : ''}: <b>${o.bonks}</b> bonked`).join(' · ')}</small></p>` : '';
  if (win) return html;
  const H = hallLv(), avg = defs.reduce((a, b) => a + b.lv, 0) / defs.length, room = Object.keys(by).concat(DEF_KINDS).filter((t, i, a) => a.indexOf(t) === i).reduce((n, t) => n + Math.max(0, limitOf(t) - S.yard.filter(e => e.t === t).length), 0);
  const down = defs.filter(b => b.dead).length;
  const why = avg < H - 2 ? `Your defenses average level ${Math.round(avg)} and your Hall is level ${H}. Upgrading them helps the most.`
    : room > 0 ? `You can still build ${room} more ${room > 1 ? 'defenses' : 'defense'} at this Hall level. Find them in the Shop under Defense.`
    : down >= defs.length / 2 ? `They knocked out ${down} of your ${defs.length} defenses. Fences in front of them buy time.`
    : `Most ducks came in where your turrets don't reach. The Compact layout keeps them in range.`;
  return html + `<p class="sub c"><b>Why:</b> ${why}</p>`;
}
