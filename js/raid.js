// The battle screen: raids on duck camps, and duck raids on your Yard.
import { B, U, UNIT_ORDER, HEROES, HERO_ORDER, POWER_CD, GRID, RES_KEYS } from './data.js';
import { S, persist, lvOf, hallLv, gain, getWorld, bonus } from './save.js';
import { Battle, DT, duckWaves, rectDist } from './battle.js';
import { V, T, drawGround, drawBuildings, fitYard, toScreen } from './view.js';
import { openSheet, closeSheet, toast, fmt, $ } from './ui.js';
import { icon, drawUnit, heroCard, unitCard } from './art.js';
import { sfx } from './audio.js';
import { campFor } from './map.js';
import { key } from './world.js';
import { hash } from './rng.js';

let bt = null, ctx = null, sel = null, acc = 0, speed = 1, holding = null, go = null, done = false, maskCv = null;
export const raid = { enter, exit, draw, update, tap, down, move, up };

function enter(nav, opts) {
  go = nav; ctx = opts; bt = null; sel = null; acc = 0; speed = 1; holding = null; done = false; maskCv = null;
  fitYard();
  $('#bar').classList.add('hidden');
  if (opts.mode === 'defend') start(null);
  else heroPick();
}
function exit() { $('#bbar').classList.add('hidden'); $('#btop').classList.add('hidden'); bt = null; }

function heroPick() {
  const cards = HERO_ORDER.map(id => {
    const h = HEROES[id];
    return `<button class="hcard ${S.hero === id ? 'on' : ''}" data-a="p:${id}"><img src="${heroCard(id, 64)}" width="64" height="64" alt=""><b>${h.name}</b><small><b>${h.pname}</b>: ${h.pdesc}</small></button>`;
  }).join('');
  const crew = UNIT_ORDER.filter(k => S.crew[k]).map(k => `${U[k].name} x${S.crew[k]}`).join(', ') || 'none';
  const t = ctx.tile;
  openSheet(`Raid: level ${t.L} ${t.type === 'lair' ? t.name : t.type}`, `<p class="sub">Pick your commander. Crew: ${crew}.</p><div class="grid">${cards}</div>`,
    [{ label: 'Back to the Sprawl', fn: () => { closeSheet(); go('map'); } }], { wide: true });
  pickHero = id => { S.hero = id; closeSheet(); start(id); };
}
let pickHero = null;
export const raidPick = v => pickHero && pickHero(v);

function start(hero) {
  if (ctx.mode === 'defend') {
    const layout = S.yard.filter(e => !e.fresh).map(e => ({ t: e.t, lv: e.lv, x: e.x, y: e.y }));
    const land = bonus().land, seed = hash(S.world.seed, Date.now() / 1000 | 0);
    bt = new Battle({ layout, mode: 'defend', waves: duckWaves(hallLv(), land, seed), duckMul: 1 + .12 * (hallLv() - 1) + land * .01, seed, limit: 120 });
    sfx('alarm');
  } else {
    const layout = campFor(ctx.tile);
    bt = new Battle({ layout, army: { ...S.crew }, hero, lawn: lvOf('lawn') || 1, mode: 'raid', seed: hash(ctx.tile.seed, Date.now() / 1000 | 0) });
    sel = UNIT_ORDER.find(k => bt.army[k] > 0) || 'hero';
  }
  buildBar();
}

function buildBar() {
  const bb = $('#bbar');
  if (bt.mode === 'defend') {
    bb.innerHTML = `<div class="tip">Ducks are raiding your Yard. Your defenses do the work.</div>
      <button data-b="speed" id="b-speed">${icon('speed', 20)}<span>x${speed}</span></button>`;
  } else {
    bb.innerHTML = UNIT_ORDER.filter(k => S.crew[k]).map(k => `<button data-b="${k}" class="u"><img src="${unitCard(k, 36)}" width="36" height="36" alt=""><span id="n-${k}"></span></button>`).join('') +
      `<button data-b="hero" class="u hero"><img src="${heroCard(bt.heroId, 36)}" width="36" height="36" alt=""><span id="n-hero"></span></button>
       <button data-b="power" id="b-power" class="pw">${icon('power', 20)}<span>${HEROES[bt.heroId].pname}</span><i></i></button>
       <button data-b="speed" id="b-speed">${icon('speed', 20)}<span>x${speed}</span></button>
       <button data-b="end" class="end"><span>End</span></button>`;
  }
  bb.classList.remove('hidden'); $('#btop').classList.remove('hidden');
  hudBar();
}
export function onBattleBar(a) {
  if (!bt || bt.over) return;
  if (a === 'speed') { speed = speed === 1 ? 2 : 1; $('#b-speed span').textContent = 'x' + speed; return; }
  if (a === 'end') { bt.end(); return; }
  if (a === 'power') { if (!bt.heroUnit) return toast('Drop your commander first.'); if (!bt.power()) toast(bt.heroUnit.dead ? 'Your commander is resting.' : 'Not ready yet.'); return; }
  if (a === 'hero' ? bt.heroLeft : bt.army[a] > 0) sel = a;
  hudBar();
}

let lastHud = 0;
function hudBar() {
  if (!bt) return;
  if (bt.mode === 'raid') {
    for (const k of UNIT_ORDER) { const el = $('#n-' + k); if (el) { el.textContent = 'x' + (bt.army[k] || 0); el.parentElement.classList.toggle('on', sel === k); el.parentElement.classList.toggle('off', !bt.army[k]); } }
    const he = $('#n-hero'); if (he) { he.textContent = bt.heroLeft ? 'x1' : ''; he.parentElement.classList.toggle('on', sel === 'hero'); he.parentElement.classList.toggle('off', !bt.heroLeft); }
    const pw = $('#b-power');
    if (pw) { const ready = bt.heroUnit && !bt.heroUnit.dead && bt.powerCd <= 0; pw.classList.toggle('ready', !!ready); pw.querySelector('i').style.width = (bt.powerCd > 0 ? (1 - bt.powerCd / POWER_CD) * 100 : 100) + '%'; }
  }
  const stars = [0, 1, 2].map(i => `<span class="${i < bt.stars ? 'on' : ''}">${icon('star', 18)}</span>`).join('');
  const lootTxt = bt.mode === 'raid' ? RES_KEYS.map(k => `${icon(k, 14)}${fmt(bt.loot[k])}`).join(' ') : `${icon('duck', 14)} ${bt.units.filter(u => !u.dead).length + bt.waves.length} left · bonked ${bt.kills}`;
  $('#btop').innerHTML = `<div class="stars">${stars}</div><b>${Math.round(bt.pct * 100)}%</b><span>${Math.ceil(bt.limit - bt.t)}s</span><div class="loot">${lootTxt}</div>`;
}

function update(dt) {
  if (!bt) return;
  acc += Math.min(.1, dt) * speed;
  while (acc >= DT) { acc -= DT; bt.step(); }
  if (holding && bt.mode === 'raid') { holding.t -= dt; if (holding.t <= 0) { holding.t = .12; drop(holding.x, holding.y); } }
  for (const s of bt.sounds) sfx(s);
  bt.sounds.length = 0;
  if ((lastHud += dt) > .15) { lastHud = 0; hudBar(); }
  if (bt.over && !done) { done = true; setTimeout(results, 900); }
}

function drop(wx, wy) {
  if (!sel) return false;
  const x = wx / T, y = wy / T;
  if (!bt.canDeploy(x, y)) return false;
  if (bt.deploy(sel, x, y)) {
    if (sel === 'hero' || !bt.army[sel]) sel = UNIT_ORDER.find(k => bt.army[k] > 0) || (bt.heroLeft ? 'hero' : null);
    return true;
  }
  return false;
}
function down(wx, wy) {
  if (!bt || bt.over || bt.mode !== 'raid' || !sel) return false;
  if (!bt.canDeploy(wx / T, wy / T)) return false;
  drop(wx, wy); holding = { x: wx, y: wy, t: .3 };
  return true;
}
function move(wx, wy) { if (holding) { holding.x = wx; holding.y = wy; } }
function up() { holding = null; }
function tap(wx, wy) {
  if (!bt || bt.over || bt.mode !== 'raid') return;
  const x = wx / T, y = wy / T;
  const b = bt.bs.find(b => !b.dead && b.kind !== 'wall' && rectDist(x, y, b) === 0);
  if (b && bt.units.some(u => u.side === 'crew' && !u.dead)) { bt.setFocus(b); toast('Crew: go for the ' + B[b.t].name + '!'); return; }
  if (sel && !bt.canDeploy(x, y)) toast('Drop crew on the open grass, away from buildings.');
}

function results() {
  if (!bt) return;
  const stars = bt.stars;
  let body = `<div class="bigstars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">${icon('star', 40)}</span>`).join('')}</div><p class="c"><b>${Math.round(bt.pct * 100)}% knocked down</b></p>`;
  if (bt.mode === 'raid') {
    for (const k in bt.lost) S.crew[k] = Math.max(0, (S.crew[k] || 0) - bt.lost[k]);
    const loot = {}; for (const k of RES_KEYS) loot[k] = Math.floor(bt.loot[k]);
    const got = gain(loot);
    S.stats.raids++; S.stats.stars += stars;
    body += `<p class="c">Loot: ${RES_KEYS.map(k => `${icon(k)} ${fmt(got[k] || 0)}`).join(' ')}</p>`;
    if (RES_KEYS.some(k => (got[k] || 0) < loot[k])) body += `<p class="sub c">Some loot did not fit. Build a Storage Shed.</p>`;
    const lost = Object.entries(bt.lost).map(([k, n]) => `${U[k].name} x${n}`).join(', ');
    body += `<p class="sub c">${lost ? 'Crew bonked: ' + lost + '.' : 'Everyone made it home.'}</p>`;
    const t = ctx.tile;
    if (stars >= 2) {
      S.stats.wins++;
      S.world.owned[key(t.q, t.r)] = Date.now();
      let gold = stars === 3 ? 1 : 0;
      if (t.type === 'lair') gold += 5;
      S.gold += gold;
      body += `<p class="hl c">Land claimed!${t.type === 'outpost' ? ' The outpost now sends you ' + t.res + '.' : t.type === 'stronghold' ? ' Your nearby land is safer now.' : ''}${gold ? ` +${gold} ${icon('gold')}` : ''}</p>`;
      if (t.type === 'lair') body += `<p class="c">${t.name} waddles off in a huff. "This is not over!"</p>`;
    } else body += `<p class="sub c">You need 2 stars to claim the land. Train up and try again.</p>`;
  } else {
    const per = 4 + hallLv() * 2, reward = { planks: bt.kills * per, bolts: bt.kills * per, snacks: bt.kills * per };
    S.stats.defends++; S.stats.ducks += bt.kills;
    const got = gain(reward);
    body = `<p class="c"><b>${stars ? 'The ducks got in a few honks.' : 'Your Yard held!'}</b></p>` + body.replace('knocked down', 'of your Yard knocked over');
    body += `<p class="c">Ducks bonked: ${bt.kills}. Reward: ${RES_KEYS.map(k => `${icon(k)} ${fmt(got[k] || 0)}`).join(' ')}</p>`;
    if (!stars) { S.gold += 1; body += `<p class="hl c">+1 ${icon('gold')} for keeping them out.</p>`; }
    else {
      const took = {}; for (const k of RES_KEYS) { took[k] = Math.floor(S.res[k] * .06 * stars); S.res[k] -= took[k]; }
      body += `<p class="sub c">They waddled off with ${RES_KEYS.map(k => `${icon(k)} ${fmt(took[k])}`).join(' ')}. Everything gets fixed for free.</p>`;
    }
    S.nextRaid = Date.now() + (6 + Math.random() * 4) * 60e3;
  }
  persist();
  const title = bt.mode === 'raid' ? (stars >= 2 ? 'Victory!' : 'Raid over') : (stars ? 'The ducks got in' : 'Ducks driven off!');
  openSheet(title, body, [
    ...(bt.mode === 'raid' ? [{ label: 'The Sprawl', cls: 'main', fn: () => { closeSheet(); go('map'); } }] : []),
    { label: 'Back to Yard', cls: bt.mode === 'raid' ? '' : 'main', fn: () => { closeSheet(); go('yard'); } },
  ]);
}

function mask() {
  const c = document.createElement('canvas'); c.width = GRID; c.height = GRID;
  const g = c.getContext('2d');
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (bt.mask[j * GRID + i]) { g.fillStyle = 'rgba(255,60,60,.22)'; g.fillRect(i, j, 1, 1); }
  return c;
}

function draw() {
  drawGround();
  if (!bt) return;
  const g = V.g, z = V.cam.z, s = T * z;
  if (bt.mode === 'raid' && sel && !bt.over) {
    if (!maskCv) maskCv = mask();
    const [x, y] = toScreen(0, 0); g.imageSmoothingEnabled = false; g.drawImage(maskCv, x, y, GRID * s, GRID * s);
  }
  drawBuildings(bt.bs, { bars: true, extra: b => {} });
  if (bt.focus && !bt.focus.dead) {
    const [fx, fy] = toScreen((bt.focus.x + bt.focus.s / 2) * T, bt.focus.y * T);
    g.fillStyle = '#1a1410'; g.fillRect(fx - 1, fy - 34 * z, 3 * z, 22 * z); g.fillStyle = '#e8402a'; g.fillRect(fx + 2 * z, fy - 34 * z + Math.sin(V.t * 8) * z, 10 * z, 7 * z);
  }
  const us = bt.units.filter(u => !u.dead || u.hit > 0).sort((a, b) => (a.fly - b.fly) || (a.y - b.y));
  for (const u of us) { const [x, y] = toScreen(u.x * T, u.y * T); drawUnit(g, u, x, y, s, bt.heroId, V.t); }
  for (const f of bt.fx) fx(g, f, z, s);
}

function fx(g, f, z, s) {
  const p = 1 - f.ttl / f.max;
  const P = (x, y) => toScreen(x * T, y * T);
  g.globalAlpha = Math.max(0, 1 - p * .8);
  if (f.k === 'shot' || f.k === 'bullet' || f.k === 'beam' || f.k === 'paint') {
    const [x1, y1] = P(f.x1, f.y1), [x2, y2] = P(f.x2, f.y2);
    g.strokeStyle = f.k === 'beam' ? (p < .5 ? '#7aff8a' : '#ff5a3a') : f.k === 'paint' ? '#e86aa8' : f.c || '#fff3a0';
    g.lineWidth = (f.k === 'beam' ? 4 : f.k === 'paint' ? 3 : 1.5) * z;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    if (f.k === 'paint') { g.fillStyle = '#e86aa8'; g.beginPath(); g.arc(x2, y2, 4 * z, 0, 7); g.fill(); }
  } else if (f.k === 'clap' || f.k === 'honk') {
    const [x, y] = P(f.x2, f.y2); g.strokeStyle = f.k === 'clap' ? '#9ac0ff' : '#c08aff'; g.lineWidth = 3 * z;
    g.beginPath(); g.arc(x, y, (f.r || 1) * s * (.3 + p * .7), 0, 7); g.stroke();
  } else if (f.k === 'boom') {
    const [x, y] = P(f.x, f.y); g.fillStyle = p < .3 ? '#fff4b0' : '#ff8a3a';
    g.beginPath(); g.arc(x, y, f.r * s * (.4 + p), 0, 7); g.fill();
  } else if (f.k === 'spark') {
    const [x, y] = P(f.x, f.y); g.fillStyle = '#fff'; g.fillRect(x - 2 * z, y - 2 * z, 4 * z, 4 * z);
  } else if (f.k === 'poof') {
    const [x, y] = P(f.x, f.y); g.fillStyle = f.c; for (let i = 0; i < 5; i++) g.fillRect(x + Math.cos(i * 1.3) * p * 14 * z - 2 * z, y - 8 * z + Math.sin(i * 1.3) * p * 10 * z, 4 * z, 4 * z);
  } else if (f.k === 'ring') {
    const [x, y] = P(f.x, f.y); g.strokeStyle = f.c; g.lineWidth = 4 * z; g.beginPath(); g.arc(x, y, f.r * s * p, 0, 7); g.stroke();
  }
  g.globalAlpha = 1;
}
