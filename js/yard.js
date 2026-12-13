// Your Yard: build, upgrade, move, collect and train.
import { GRID, B, U, UNIT_ORDER, BUILD_ORDER, BUILDERS, cost, buildTime, RES } from './data.js';
import { S, persist, hallLv, lvOf, countOf, limitOf, capOf, roomOf, crewUsed, busy, startUpgrade, rush, rushCost, train, collect, placeNew, bonus } from './save.js';
import { V, T, drawGround, drawBuildings, fitYard, toScreen } from './view.js';
import { openSheet, closeSheet, toast, floatText, costHtml, fmt, time, $ } from './ui.js';
import { icon, buildingCard, unitCard } from './art.js';
import { sfx } from './audio.js';

let place = null; // { t, x, y, id (when moving), grab }
let selId = null;
let go = null;
export const yard = { enter, exit, draw, tap, down, move, up, refresh };

function enter(nav) {
  go = nav; place = null; selId = null; fitYard(); bar();
}
function exit() { place = null; $('#placebar').classList.add('hidden'); }

const at = (x, y) => S.yard.find(e => { const s = B[e.t].size; return x >= e.x && y >= e.y && x < e.x + s && y < e.y + s; });
function fits(t, x, y, ignore) {
  const s = B[t].size;
  if (x < 1 || y < 1 || x + s > GRID - 1 || y + s > GRID - 1) return false;
  for (const e of S.yard) {
    if (e.id === ignore) continue;
    const es = B[e.t].size;
    if (x < e.x + es && x + s > e.x && y < e.y + es && y + s > e.y) return false;
  }
  return true;
}

export function bar() {
  const due = Date.now() >= S.nextRaid;
  $('#bar').innerHTML = `<button data-y="build">${icon('build', 22)}<span>Build</span></button>
    <button data-y="crew">${icon('crew', 22)}<span>Crew</span></button>
    <button data-y="map" class="main">${icon('map', 22)}<span>The Sprawl</span></button>
    <button data-y="duck" class="${due ? 'alert' : 'dim'}">${icon('duck', 22)}<span>${due ? 'Ducks!' : time((S.nextRaid - Date.now()) / 1000)}</span></button>
    <button data-y="menu">${icon('home', 22)}<span>Menu</span></button>`;
  $('#bar').classList.remove('hidden');
}
function refresh() { bar(); }

export function onBar(a) {
  if (a === 'build') return buildMenu();
  if (a === 'crew') return crewMenu();
  if (a === 'map') {
    if (!lvOf('maptable')) return toast('Build a Map Table first.');
    return go('map');
  }
  if (a === 'duck') {
    if (Date.now() < S.nextRaid) return openSheet('Duck raid', `<p>The ducks are regrouping. Their next raid comes in about <b>${time((S.nextRaid - Date.now()) / 1000)}</b>.</p><p>When they show up, you watch your defenses fight. Every duck bonked pays out, and a clean defense earns a Golden Duck.</p>`);
    return go('defend');
  }
  if (a === 'menu') return go('menu');
}

function buildMenu() {
  const h = hallLv();
  const cards = BUILD_ORDER.map(t => {
    const n = countOf(t), lim = limitOf(t), c = cost(t, 1), next = (B[t].limit || []).findIndex(v => v > n);
    const why = n >= lim ? (next >= 0 ? `Rage Hall ${next + 1} for more` : 'Max built') : '';
    return `<button class="bcard ${why ? 'off' : ''}" data-a="p:${t}">
      <img src="${buildingCard(t)}" width="48" height="48" alt=""><b>${B[t].name}</b><small>${n}/${lim}</small>
      <div>${why ? `<small>${why}</small>` : costHtml(c) + (buildTime(t, 1) ? ` <small>${time(buildTime(t, 1))}</small>` : '')}</div></button>`;
  }).join('');
  openSheet('Build', `<p class="sub">Builders busy: ${busy()}/${BUILDERS}. Rage Hall level ${h}.</p><div class="grid">${cards}</div>`, [], { wide: true });
  pickFn = t => {
    if (countOf(t) >= limitOf(t)) return toast('Upgrade your Rage Hall to build more.');
    if (!Object.entries(cost(t, 1)).every(([k, v]) => S.res[k] >= v)) return toast('Not enough resources.');
    if (buildTime(t, 1) && busy() >= BUILDERS) return toast('Both builders are busy.');
    closeSheet(); startPlace(t);
  };
}
let pickFn = null;
export const yardPick = v => pickFn && pickFn(v);

function startPlace(t, id) {
  const s = B[t].size;
  // start near the middle of the screen, nudged to a free spot
  let cx = Math.round(V.cam.x / T - s / 2), cy = Math.round(V.cam.y / T - s / 2), best = null;
  for (let r = 0; r < GRID && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    if (fits(t, cx + dx, cy + dy, id)) { best = [cx + dx, cy + dy]; break; }
  }
  if (!best) return toast('No room left in the Yard.');
  place = { t, x: best[0], y: best[1], id };
  $('#placebar').innerHTML = `<button class="ok" data-pl="ok">${id ? 'Move here' : 'Place'}</button><button data-pl="no">Cancel</button>`;
  $('#placebar').classList.remove('hidden'); $('#bar').classList.add('hidden');
}
export function onPlace(a) {
  if (!place) return;
  if (a === 'no') { place = null; $('#placebar').classList.add('hidden'); bar(); return; }
  if (!fits(place.t, place.x, place.y, place.id)) return toast('It does not fit there.');
  if (place.id) { const e = S.yard.find(e => e.id === place.id); e.x = place.x; e.y = place.y; sfx('build'); place = null; $('#placebar').classList.add('hidden'); bar(); persist(); return; }
  const e = placeNew(place.t, place.x, place.y);
  if (!e) { toast('Can not build that right now.'); return; }
  sfx('build'); persist();
  if (place.t === 'fence' && countOf('fence') < limitOf('fence') && S.res.planks >= cost('fence', 1).planks) {
    // keep placing fences: hop to the next free tile along
    const nx = place.x + 1, ny = place.y;
    if (fits('fence', nx, ny)) { place.x = nx; place.y = ny; } else { place = null; startPlace('fence'); }
    return;
  }
  place = null; $('#placebar').classList.add('hidden'); bar();
}

function down(wx, wy) {
  if (!place) return false;
  const tx = wx / T, ty = wy / T, s = B[place.t].size;
  if (tx >= place.x - .5 && ty >= place.y - .5 && tx < place.x + s + .5 && ty < place.y + s + .5) { place.grab = [tx - place.x, ty - place.y]; return true; }
  return false;
}
function move(wx, wy) {
  if (!place || !place.grab) return;
  const s = B[place.t].size;
  place.x = Math.max(1, Math.min(GRID - 1 - s, Math.round(wx / T - place.grab[0])));
  place.y = Math.max(1, Math.min(GRID - 1 - s, Math.round(wy / T - place.grab[1])));
}
function up() { if (place) place.grab = null; }

function tap(wx, wy) {
  const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
  if (place) {
    const s = B[place.t].size;
    place.x = Math.max(1, Math.min(GRID - 1 - s, tx - Math.floor(s / 2))); place.y = Math.max(1, Math.min(GRID - 1 - s, ty - Math.floor(s / 2)));
    return;
  }
  const e = at(tx, ty);
  if (!e) { selId = null; return; }
  sfx('tap');
  if (B[e.t].kind === 'prod' && (e.buf || 0) >= 1 && !e.fresh) {
    const got = collect(e);
    const [sx, sy] = toScreen((e.x + 1) * T, e.y * T);
    if (got > 0) { sfx('coin'); floatText(sx, sy, `${icon(B[e.t].res)}+${got}`); persist(); }
    else toast('Your storage is full. Build or upgrade a Storage Shed.');
    return;
  }
  selId = e.id; info(e);
}

function stats(e, lv) {
  const d = B[e.t], out = [`Health ${fmt(d.hp(lv))}`];
  if (d.kind === 'prod') out.push(`Makes ${(d.rate(lv) * 60 * (1 + bonus().prod)).toFixed(0)} ${RES[d.res].name}/min, holds ${d.buf(lv)}`);
  if (d.def) out.push(`Damage ${(d.def.dmg(lv) / d.def.rate).toFixed(0)}/s, range ${d.def.range}${d.def.air ? '' : ', ground only'}`);
  if (d.cap) out.push(`Stores +${fmt(d.cap(lv))} of each`);
  if (d.room) out.push(`Room for +${d.room(lv)} crew`);
  if (e.t === 'hall') out.push(`Stores ${fmt(800 + 700 * lv)} of each`);
  if (e.t === 'lawn') out.push(`Crew +${(lv - 1) * 12}% health and damage`);
  return out.join('<br>');
}

function info(e) {
  const d = B[e.t], next = e.lv + 1, maxed = next > d.max, capped = e.t !== 'hall' && next > hallLv();
  const acts = [];
  let body = `<div class="row"><img src="${buildingCard(e.t, e.lv)}" width="64" height="64" alt=""><div><b>Level ${e.lv}</b><br><small>${d.desc}</small></div></div><p>${stats(e, e.lv)}</p>`;
  if (e.up) {
    body += `<p class="hl">${e.fresh ? 'Building' : 'Upgrading to level ' + e.up.to}: ${time((e.up.end - Date.now()) / 1000)} left.</p>`;
    acts.push({ label: `Finish now ${icon('gold')} ${rushCost(e)}`, cls: 'gold', off: S.gold < rushCost(e), fn: () => { if (rush(e)) { sfx('build'); persist(); closeSheet(); toast(d.name + ' is done.'); } } });
  } else if (maxed) body += `<p class="sub">Max level.</p>`;
  else if (capped) body += `<p class="sub">Upgrade your Rage Hall to level ${next} first.</p>`;
  else {
    body += `<p><b>Level ${next}:</b><br>${stats(e, next)}</p><p>${costHtml(cost(e.t, next))} ${buildTime(e.t, next) ? '<small>' + time(buildTime(e.t, next)) + '</small>' : ''}</p>`;
    acts.push({ label: 'Upgrade', cls: 'main', fn: () => {
      if (busy() >= BUILDERS && buildTime(e.t, next)) return toast('Both builders are busy.');
      if (startUpgrade(e)) { sfx('build'); persist(); closeSheet(); } else toast('Not enough resources.');
    } });
  }
  if (d.kind === 'prod') acts.push({ label: `Collect ${fmt(e.buf || 0)}`, fn: () => { const g = collect(e); if (g) sfx('coin'); persist(); closeSheet(); } });
  if (e.t === 'lawn') acts.push({ label: 'Train crew', fn: () => crewMenu() });
  if (e.t === 'maptable') acts.push({ label: 'Open the Sprawl', fn: () => { closeSheet(); go('map'); } });
  acts.push({ label: 'Move', fn: () => { closeSheet(); startPlace(e.t, e.id); } });
  openSheet(`${d.name}`, body, acts);
}

export function crewMenu() {
  const lawn = lvOf('lawn'), used = crewUsed(), room = roomOf();
  const rows = UNIT_ORDER.map(k => {
    const u = U[k], locked = lawn < u.lawn;
    return `<button class="ucard ${locked ? 'off' : ''}" data-a="p:${k}"><img src="${unitCard(k)}" width="40" height="40" alt="">
      <div><b>${u.name}</b> <small>x${S.crew[k] || 0}</small><br><small>${locked ? 'Training Lawn ' + u.lawn + ' unlocks' : u.desc}</small></div>
      <div class="r">${locked ? '' : costHtml({ snacks: u.cost }) + `<br><small>${u.house} room, ${u.time}s</small>`}</div></button>`;
  }).join('');
  const q = S.queue.length ? `<p class="sub">Training: ${S.queue.map(q => U[q.u].name).slice(0, 8).join(', ')}${S.queue.length > 8 ? '…' : ''} (${time((S.queue[S.queue.length - 1].end - Date.now()) / 1000)})</p>` : '';
  openSheet('Crew', `<p class="sub">Room ${used}/${room}. Tap a crew member to train one. Crew who make it home from a raid come back; ones that get bonked are gone.</p>${q}<div class="list">${rows}</div>`, [], { wide: true });
  pickFn = k => {
    if (lawn < U[k].lawn) return toast('Upgrade the Training Lawn to unlock them.');
    if (crewUsed() + U[k].house > roomOf()) return toast('No room. Build or upgrade a Bunkhouse.');
    if (!train(k)) return toast('Not enough Snacks.');
    sfx('tap'); persist(); crewMenu();
  };
}

function draw() {
  drawGround();
  const list = S.yard.map(e => ({ ...e, s: B[e.t].size, up: e.up, glow: e.id === selId ? 'rgba(255,240,150,.25)' : null }));
  if (place) {
    const ghost = { t: place.t, lv: 1, x: place.x, y: place.y, s: B[place.t].size };
    const ok = fits(place.t, place.x, place.y, place.id);
    if (place.id) { const i = list.findIndex(b => b.id === place.id); if (i >= 0) { ghost.lv = list[i].lv; list.splice(i, 1); } }
    ghost.glow = ok ? 'rgba(120,255,120,.35)' : 'rgba(255,80,80,.45)';
    list.push(ghost);
  }
  drawBuildings(list, {
    extra: (b, sx, sy, w) => {
      if (B[b.t].kind === 'prod' && !b.fresh && (b.buf || 0) >= Math.min(50, B[b.t].buf(b.lv) * .25)) {
        const z = V.cam.z, bob = Math.sin(V.t * 4 + b.x) * 3 * z, g = V.g;
        const bx = sx + w / 2, by = sy - 26 * z + bob;
        g.fillStyle = '#1a1410'; g.beginPath(); g.arc(bx, by, 11 * z, 0, 7); g.fill();
        g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(bx, by, 10 * z, 0, 7); g.fill();
        g.fillStyle = RES[B[b.t].res].color; g.fillRect(bx - 5 * z, by - 4 * z, 10 * z, 8 * z);
      }
    },
  });
}
