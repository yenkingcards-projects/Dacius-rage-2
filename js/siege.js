// Hold the Line: the tower defense screen. Defend land you hold, either against a war party that is
// marching on it or for practice: every win raises the outpost a level (more income, more room, harder next time).
import { B, RES_KEYS, HEROES, HERO_ORDER, DUCKS, DUCK_ORDER, SKIP_NEED, POST_PAY, skipCost } from './data.js';
import { S, persist, hallLv, lvOf, gain, getWorld, hasHero, heroLv, postLv, armyPower, nextSpeed, canSkip, skipPost, skipWins, afford } from './save.js';
import { Siege, DT, TOWERS, TOWER_ORDER, upCost, MAXT, FLAG, isBossLevel } from './siegesim.js';
import { V, T, drawGround, drawScene, fitYard, tileScreen, tileFill, footprint, shake, label, HW, HH } from './view.js';
import { openSheet, closeSheet, toast, banner, showHud, floatText, fmt, costHtml, $ } from './ui.js';
import { icon, iconCanvas, drawUnit, heroCard, unitCard, duckCard, buildingCard } from './art.js';
import { sfx } from './audio.js';
import { fx } from './raid.js';
import { groupById, beat, RIVALS } from './npc.js';
import { groupReward } from './map.js';
import { hash } from './rng.js';

let go = null, ctx = null, sg = null, acc = 0, speed = 1, sel = null, barKey = '', done = false, paused = false;
export const siege = { get sg() { return sg; }, enter, exit, draw, update, tap, onBar, pick: id => { if (sg || !HEROES[id]) return; if (!hasHero(id)) return toast('Research this champion first.'); S.hero = id; prep(); } };

const postReward = L => { const v = Math.round(90 * Math.pow(L, 1.35) * (isBossLevel(L) ? 2 : 1)); return { planks: v, bolts: Math.round(v * .8), snacks: v }; };
function enter(nav, o) {
  go = nav; ctx = { ...o }; sg = null; acc = 0; speed = S.speed || 1; sel = null; barKey = ''; done = false; paused = false;
  ctx.tile = getWorld().get(o.k); ctx.group = o.party ? groupById(o.party) : null;
  if (o.party && !ctx.group) { toast('They already got where they were going.'); return go('map'); }
  ctx.level = ctx.group ? Math.max(1, Math.round(ctx.group.power / 8) - 1) : postLv(o.k) + 1;
  ctx.seed = hash(ctx.tile.seed, 5); // every hex has its own road
  fitYard(false); $('#bar').classList.add('hidden'); $('#selbar').classList.add('hidden'); showHud(false);
  if (!hasHero(S.hero)) S.hero = 'dacius';
  prep();
}
function exit() { sg = null; $('#bbar').className = 'hidden'; $('#btop').classList.add('hidden'); showHud(true); }
function prep() {
  const g = S.garrison[ctx.k] || {}, gp = ctx.group, who = gp ? (gp.kind === 'duck' ? 'Duck war party' : RIVALS[gp.kind].name) : 'Duck waves';
  const crew = Object.keys(g).filter(u => g[u]).map(u => `<span><img src="${unitCard(u, 36)}" width="36" height="36" alt=""><em>${g[u]}</em></span>`).join('');
  const cards = HERO_ORDER.filter(hasHero).map(id => `<button class="hcard ${S.hero === id ? 'on' : ''}" data-a="p:${id}"><img src="${heroCard(id, 56)}" width="56" height="56" alt=""><b>${HEROES[id].name}</b><small>Lv ${heroLv(id)}</small></button>`).join('');
  let left = false; const back = () => { if (!left) { left = true; closeSheet(); go('map'); } };
  openSheet(`Hold the Line · level ${ctx.level}`, `<p><b>${who}</b> ${gp ? `of strength ${gp.power}` : 'want this land back'}. Build turrets beside the road and don't let them reach your flag.</p>
    <p><b>Garrison</b> · strength ${armyPower(g)}</p><div class="queue">${crew || '<small>Nobody here yet. Reinforcements block the road for you.</small>'}</div><p><b>Champion</b></p><div class="grid heroes">${cards}</div>${gp ? '' : `${isBossLevel(ctx.level) ? '<p class="hl c">Boss level! A huge duck leads the last wave. Double rewards.</p>' : ''}<p class="sub c">Win to raise this outpost to level ${ctx.level}. ${canSkip(ctx.k) ? `Or skip it for ${costHtml(skipCost(ctx.level))}` : `Level ${ctx.level} won on ${skipWins(ctx.level)} of the ${SKIP_NEED} outposts you need to unlock skipping.`}</p>`}`,
    [{ label: 'Back', fn: back }, ...(!gp && canSkip(ctx.k) ? [{ label: 'Skip level', off: !afford(skipCost(ctx.level)), fn: () => { if (!skipPost(ctx.k)) return toast('Not enough resources.'); persist(); sfx('star'); toast(`Outpost level ${ctx.level}: +${Math.round(ctx.level * POST_PAY * 100)}% income.`); ctx.level++; prep(); } }] : []), { label: `${icon('tower', 24)} Defend!`, cls: 'main big', fn: () => { left = true; closeSheet(); begin(); } }], { wide: true, onClose: back });
}
function begin() {
  const yard = {}; for (const t of TOWER_ORDER) yard[t] = Math.max(1, lvOf(t));
  sg = new Siege({ level: ctx.level, seed: ctx.seed, hall: hallLv(), yard, heroId: S.hero, heroLv: heroLv(S.hero), lawn: lvOf('lawn') || 1, garrison: { ...(S.garrison[ctx.k] || {}) }, levels: S.levels });
  V.cam.z = Math.min(1.5, V.W / (23 * HW), (V.H - 250) / (46 * HH + 70)); V.cam.x = 0; V.cam.y = 23 * HH + 8; V.zmin = Math.min(V.zmin, V.cam.z);
  $('#btop').innerHTML = `<div class="loot"><b class="t">Rage Coins</b><div>${icon('gold', 20)}<b class="t" id="td-c"></b></div></div><div class="mid"><div class="pct t" id="td-w"></div><small class="t" id="td-n"></small></div><div class="tm"><small>Flag</small><b class="t" id="td-l"></b></div>`;
  $('#btop').classList.remove('hidden'); hud(); bar();
}
const T_ = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== v) el.textContent = v; };
function hud() {
  T_('td-c', String(sg.coins)); T_('td-l', `${sg.lives}/${FLAG}`); T_('td-w', sg.started ? `Wave ${sg.wave}/${sg.waves}` : 'Build!');
  T_('td-n', !sg.started ? 'Tap a pad by the road' : sg.queue.length ? `${sg.queue.length} more coming` : sg.wave < sg.waves ? `Next in ${Math.ceil(sg.rest)}s` : 'Last wave!');
}
function bar() {
  const bb = $('#bbar'), p = sel === null ? null : sg.pads[sel], c = sg.coins; let h = '', key;
  if (p && !p.b) {
    const list = TOWER_ORDER.map(t => ({ t, T: TOWERS[t], lock: sg.hall < TOWERS[t].hall }));
    key = 'pad' + sel + list.map(o => o.lock ? 'x' : c >= o.T.cost ? 1 : 0).join('');
    h = list.map(({ t, T, lock }) => `<button data-b="b:${t}" class="pad t ${lock || c < T.cost ? 'poor' : ''}"><img src="${buildingCard(t, 1, 44)}" width="44" height="40" alt="${B[t].name}"><small>${lock ? 'Hall ' + T.hall : T.hint.split('.')[0]}</small><b class="cst">${lock ? icon('lock', 14) : icon('gold', 14) + T.cost}</b></button>`).join('') + `<button data-b="x" class="x2 t">✕</button>`;
  } else if (p) {
    const b = p.b, uc = b.tl < MAXT ? upCost(b.t, b.tl) : 0, d = b.def; key = 'tw' + sel + b.t + b.tl + (c >= uc);
    h = `<div class="panel"><b>${B[b.t].name}</b> level ${b.tl} · ${Math.round(d.dmg / d.rate)} damage a second · range ${d.range.toFixed(1)}</div>${uc ? `<button data-b="up" class="wide go t ${c >= uc ? '' : 'poor'}">${icon('up', 24)}<small>Upgrade</small><b class="cst">${icon('gold', 14)}${uc}</b></button>` : '<button class="wide t"><small>Max level</small></button>'}<button data-b="sell" class="wide t">${icon('gold', 24)}<small>Sell</small><b class="cst">+${Math.round(b.spent * .7)}</b></button><button data-b="x" class="sp t">✕</button>`;
  } else {
    const can = !sg.queue.length && sg.wave < sg.waves, ready = !sg.hero.dead && sg.cd <= 0; key = 'main' + can + ready + speed + sg.started + sg.hero.dead + (sg.cd > 0 ? Math.ceil(sg.cd) : '');
    const nx = sg.next(), kinds = Object.keys(nx).sort((a, b) => (b === 'boss') - (a === 'boss') || DUCK_ORDER.indexOf(a) - DUCK_ORDER.indexOf(b)), fly = kinds.some(t => t !== 'boss' && DUCKS[t].fly); key += sg.wave;
    h = (kinds.length ? `<div class="panel nextw"><small><b>Next wave</b></small>${kinds.map(t => `<span><img src="${duckCard(t === 'boss' ? 'honker' : t, 26)}" width="26" height="26" alt="" style="vertical-align:middle"> <b>${t === 'boss' ? 'BOSS' : nx[t]}</b></span>`).join('')}${fly ? '<small class="fly"><b>Flyers!</b> Cannons can\'t reach them.</small>' : ''}</div>` : '') + `<button data-b="call" class="wide go t ${can ? '' : 'off'}">${icon('raid', 30)}<small>${sg.started ? 'Next wave' : 'Start'}</small></button>
      <button data-b="power" class="pw wide t ${ready ? 'ready' : 'off'}">${icon('power', 26)}<small>${HEROES[sg.heroId].pname}${sg.cd > 0 ? ' ' + Math.ceil(sg.cd) : ''}</small></button>
      <button data-b="speed" class="sp t">${icon('speed', 22)}<small>x${speed}</small></button><button data-b="end" class="end t"><small>Leave</small></button>`;
  }
  if (key !== barKey) { barKey = key; bb.innerHTML = h; bb.className = 'wrap'; }
}
function onBar(a) {
  if (!sg || sg.over) return;
  if (a === 'speed') speed = nextSpeed();
  else if (a === 'call') sg.call();
  else if (a === 'power') { if (sg.power()) { shake(4); banner(HEROES[sg.heroId].pname + '!'); } }
  else if (a === 'x') sel = null;
  else if (a === 'up') { if (!sg.upgrade(sel)) toast('Not enough Rage Coins.'); }
  else if (a === 'sell') { sg.sell(sel); sel = null; }
  else if (a === 'end') { paused = true; return openSheet('Leave the fight?', `<p>${ctx.group ? 'The war party keeps marching.' : 'This outpost stays at its level.'}</p>`, [{ label: 'Keep fighting', cls: 'main', fn: closeSheet }, { label: 'Leave', cls: 'danger', fn: () => { paused = false; closeSheet(); go('map'); } }], { onClose: () => { paused = false; } }); }
  else if (a.startsWith('b:')) { const t = a.slice(2); if (sg.hall < TOWERS[t].hall) return toast(`Unlocks at Rage Hall ${TOWERS[t].hall}.`); if (sg.build(sel, t)) sel = null; else toast('Not enough Rage Coins. Bonk more ducks!'); }
  sfx('tap'); bar(); hud();
}
function tap(wx, wy) {
  if (!sg || sg.over) return;
  const x = wx / T, y = wy / T;
  let best = null, bd = 1.9; for (const p of sg.pads) { const d = Math.hypot(p.x + 1 - x, p.y + 1 - y - (p.b ? .5 : 0)); if (d < bd) { bd = d; best = p.i; } }
  if (best !== null && bd < 1.35) { sel = sel === best ? null : best; sfx('tap'); return bar(); }
  if (sel !== null) { sel = null; return bar(); }
  if (sg.moveHero(x, y)) { sfx('rally'); const [a, b] = tileScreen(sg.hero.hx, sg.hero.hy); floatText(a, b - 20, 'Here!'); }
}
let slow = 0;
function update(dt) {
  if (!sg || paused) return;
  acc += Math.min(.1, dt) * speed; while (acc >= DT) { acc -= DT; sg.step(); }
  for (const s of sg.sounds) sfx(s); sg.sounds.length = 0;
  for (const e of sg.ev) {
    if (e.k === 'wave') banner(e.n === sg.waves ? 'Last wave!' : `Wave ${e.n}`);
    else { const [x, y] = tileScreen(e.x, e.y, 24); if (e.k === 'coin') floatText(x, y, '+' + e.n, '#ffe27a'); else { shake(7); floatText(x, y, 'Flag hit!', '#ff8a6a'); } }
  }
  sg.ev.length = 0;
  if ((slow += dt) > .12) { slow = 0; hud(); bar(); }
  if (sg.over && !done) { done = true; setTimeout(results, 900); }
}
function results() {
  if (!sg) return;
  const win = sg.win, L = ctx.level, gp = ctx.group, g = S.garrison[ctx.k]; let rw = null, gold = 0;
  S.stats.ducks += sg.kills;
  const bonked = Object.entries(sg.lost);
  if (gp && g) for (const [u, n] of bonked) g[u] = Math.max(0, (g[u] || 0) - n); // a real attack costs crew; practice doesn't
  if (win) {
    S.stats.sieges = (S.stats.sieges || 0) + 1; rw = gp ? groupReward(gp) : postReward(L); gold = sg.stars === 3 ? (gp ? 2 : 1) : 0;
    if (gp) { beat(gp.id); S.stats.parties = (S.stats.parties || 0) + 1; } else if (S.world.owned[ctx.k]) { S.posts[ctx.k] = L; S.tdWins[L] = skipWins(L) + 1; if (isBossLevel(L)) gold += 3; }
    rw = gain(rw); S.gold += gold;
  }
  persist();
  const k = ctx.k, again = !gp;
  $('#bbar').className = 'hidden';
  openSheet(win ? 'The line held!' : 'They broke through', `<div class="bigstars">${[0, 1, 2].map(i => `<span class="${i < sg.stars ? 'on' : ''}">${icon('rduck', 54)}</span>`).join('')}</div>
    <p class="c"><b>${sg.kills}</b> ducks bonked · flag ${sg.lives}/${FLAG}</p>${win ? `<div class="lootrow">${RES_KEYS.map(r => `<span>${icon(r, 26)} ${fmt(rw[r] || 0)}</span>`).join('')}${gold ? `<span>${icon('gold', 26)} ${gold}</span>` : ''}</div>` : ''}
    <p class="hl c">${win ? (gp ? 'The war party ran for it.' : `Outpost level ${L}: +${Math.round(L * POST_PAY * 100)}% income, a stronger wall and more garrison room.${skipWins(L) === SKIP_NEED ? `<br>You have proven level ${L}. Skip it on any other outpost!` : skipWins(L) < SKIP_NEED ? `<br><small>Level ${L} won on ${skipWins(L)} of ${SKIP_NEED} outposts. Then you can skip it elsewhere.</small>` : ''}`) : gp ? 'They are still marching. Try again before they arrive.' : 'Upgrade turrets in your Yard, or send reinforcements, then try again.'}</p>`,
    [{ label: 'World map', cls: again ? '' : 'main', fn: () => { closeSheet(); go('map'); } }, ...(again ? [{ label: win ? `Level ${L + 1}` : 'Try again', cls: 'main', fn: () => { closeSheet(); go('td', { k }); } }] : [])], { cls: 'results' + (win ? '' : ' lose') });
  if (win) sfx('cheer');
}

const list = [];
function draw() {
  drawGround('duck'); if (!sg) return;
  const g = V.g, z = V.cam.z;
  tileFill(sg.road.tiles, '#c9a06a'); 
  // arrows on the road until the first wave, so you can see which way they come
  const { pts } = sg.road;
  g.strokeStyle = 'rgba(255,240,200,.45)'; g.lineWidth = 4 * z; g.setLineDash([12 * z, 14 * z]); g.lineDashOffset = -V.t * 26 * z; g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = tileScreen(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.setLineDash([]);
  list.length = 0;
  for (const p of sg.pads) {
    const on = sel === p.i;
    if (!p.b) { footprint(p.x + .1, p.y + .1, 1.8, on ? 'rgba(255,230,120,.75)' : 'rgba(60,50,40,.35)', on ? '#fff6c0' : 'rgba(255,255,255,.75)'); const [x, y] = tileScreen(p.x + 1, p.y + 1); label('+', x, y, 24 * z, on ? '#fff' : 'rgba(255,255,255,.85)'); }
    else { if (on) { const [cx, cy] = tileScreen(p.x + 1, p.y + 1), r = p.b.def.range; g.fillStyle = 'rgba(255,255,255,.12)'; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, r * HW * 1.414 * z, r * HW * .707 * z, 0, 0, 7); g.fill(); g.stroke(); } list.push(p.b); }
  }
  drawScene(list, [...sg.ducks, ...sg.crew.filter(u => !u.dead || u.hit > 0)], u => { const [x, y] = tileScreen(u.x, u.y); drawUnit(g, u, x, y, z * (u.boss ? 1.9 : 1), sg.heroId, V.t); }, { extra: (b, sx, sy) => { for (let i = 0; i < b.tl; i++) { g.fillStyle = '#20140c'; g.fillRect(sx + (i * 8 - b.tl * 4) * z - 1, sy + 58 * z - 1, 6 * z + 2, 6 * z + 2); g.fillStyle = '#ffd04a'; g.fillRect(sx + (i * 8 - b.tl * 4) * z, sy + 58 * z, 6 * z, 6 * z); } } });
  // your flag at the end of the road
  const [ex, ey] = tileScreen(...pts[pts.length - 1]), fy = ey - 62 * z;
  g.fillStyle = '#20140c'; g.fillRect(ex - 3 * z, fy, 6 * z, 64 * z); g.fillStyle = '#e8f4ff'; g.fillRect(ex - 1.5 * z, fy, 3 * z, 62 * z);
  g.beginPath(); g.moveTo(ex + 2 * z, fy); for (let i = 0; i <= 4; i++) g.lineTo(ex + (2 + i * 10) * z, fy + Math.sin(V.t * 5 - i) * 3 * z); for (let i = 4; i >= 0; i--) g.lineTo(ex + (2 + i * 10) * z, fy + 24 * z + Math.sin(V.t * 5 - i) * 3 * z); g.closePath(); g.fillStyle = '#2f7ff0'; g.fill(); g.lineWidth = 3 * z; g.strokeStyle = '#20140c'; g.stroke();
  g.drawImage(iconCanvas('rduck'), ex + 10 * z, fy + 1 * z, 22 * z, 22 * z);
  for (const f of sg.fx) fx(g, f, z);
}
