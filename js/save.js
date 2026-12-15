// Save data (localStorage) and the Yard's clock: production, builds and training use real time,
// so things keep going while the game is closed.
import { B, U, RES_KEYS, BUILDERS, FREE_FINISH, DECO, GRID, UNIT_MAX, HEROES, CHAMPS, unitMul, cost, buildTime, researchCost, researchTime } from './data.js';
import { makeWorld, landBonus, retakeRoll, hexDist, unkey } from './world.js';
import { hash, rng } from './rng.js';

const KEY = 'dr2-save-v1';
let nextId = 1;

function fresh() {
  const now = Date.now();
  const yard = [
    { t: 'hall', lv: 1, x: 10, y: 10 }, { t: 'lumber', lv: 1, x: 5, y: 6 }, { t: 'bbq', lv: 1, x: 16, y: 6 },
    { t: 'scrap', lv: 1, x: 5, y: 16 }, { t: 'lawn', lv: 1, x: 15, y: 16 }, { t: 'bunk', lv: 1, x: 10, y: 17 },
    { t: 'maptable', lv: 1, x: 17, y: 11 }, { t: 'gerald', lv: 1, x: 7, y: 11 },
  ].map(e => ({ ...e, id: nextId++, buf: 0, last: now }));
  const lumber = yard.find(e => e.t === 'lumber'); lumber.buf = 150;
  addDeco(yard, (Math.random() * 1e9) >>> 0, 14);
  return {
    v: 1, res: { planks: 600, bolts: 450, snacks: 400 }, gold: 5, yard, nextId,
    crew: { hooper: 10, sniper: 4 }, queue: [], hero: 'dacius',
    world: { seed: (Math.random() * 1e9) >>> 0, owned: { '0,0': now } },
    nextRaid: now + 4 * 60e3, nextRetake: now + 10 * 60e3, log: [],
    stats: { raids: 0, wins: 0, stars: 0, ducks: 0, defends: 0, cleared: 0, parties: 0, lairs: 0 }, levels: {}, research: null, layouts: [null, null, null],
    story: { ch: 0, seen: {} }, npc: null, name: '', friends: [], clan: null, daily: { n: 0, last: '', shield: 1, best: 0 }, builders: BUILDERS, trophies: {}, cos: { flag: 'red' }, haptics: true,
    heroes: ['dacius'], champ: null, hlv: {}, garrison: {}, marches: [], posts: {}, skirm: 1, intro: false, tut: 0, decoDone: 1, sound: true, last: now,
  };
}

export let S = load();
// The living map hooks its clock in here (set by npc.js) so it runs with the Yard's clock.
let npcTick = null;
export const setNpcTick = f => { npcTick = f; };
let world = null;
export function getWorld() { if (!world) world = makeWorld(S.world.seed); return world; }

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) {
      const old = s.tut === undefined;
      // champions used to be free: older saves keep Dacius and whoever they last picked
      if (!s.heroes) s.heroes = [...new Set(['dacius', s.hero || 'dacius'])];
      const f = fresh(); for (const k in f) if (s[k] === undefined) s[k] = f[k];
      nextId = s.nextId || 1000;
      if (old) s.tut = (s.stats.raids > 0 || s.intro) ? 99 : 0;
      if (!s.decoDone) { addDeco(s.yard, s.world.seed, 12); s.decoDone = 1; }
      return s;
    }
  } catch (e) { /* bad save: start fresh */ }
  return fresh();
}
// Scatter rocks, trees and bushes on free ground.
function addDeco(yard, seed, n) {
  const r = rng(seed), occ = new Uint8Array(GRID * GRID);
  for (const e of yard) { const s = B[e.t].size; for (let j = e.y - 1; j < e.y + s + 1; j++) for (let i = e.x - 1; i < e.x + s + 1; i++) if (i >= 0 && j >= 0 && i < GRID && j < GRID) occ[j * GRID + i] = 1; }
  for (let k = 0, placed = 0; k < 400 && placed < n; k++) {
    const t = DECO[Math.floor(r() * DECO.length)], s = B[t].size, x = 1 + Math.floor(r() * (GRID - 1 - s)), y = 1 + Math.floor(r() * (GRID - 1 - s));
    let ok = true;
    for (let j = y; j < y + s && ok; j++) for (let i = x; i < x + s; i++) if (occ[j * GRID + i]) { ok = false; break; }
    if (!ok) continue;
    for (let j = y - 1; j < y + s + 1; j++) for (let i = x - 1; i < x + s + 1; i++) if (i >= 0 && j >= 0 && i < GRID && j < GRID) occ[j * GRID + i] = 1;
    yard.push({ id: nextId++, t, lv: 1, x, y, buf: 0, last: Date.now() }); placed++;
  }
}
export function clearDeco(e) {
  const d = B[e.t];
  if (d.kind !== 'deco' || !afford(d.clear)) return null;
  pay(d.clear);
  S.yard.splice(S.yard.indexOf(e), 1);
  S.stats.cleared = (S.stats.cleared || 0) + 1;
  const out = { gold: Math.random() < .3 ? 1 + (Math.random() < .25 ? 1 : 0) : 0, got: d.back ? gain(d.back) : {} };
  S.gold += out.gold;
  return out;
}
export const isDeco = e => B[e.t].kind === 'deco';

export function persist() { S.nextId = nextId; S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }
export function reset() { localStorage.removeItem(KEY); S = fresh(); world = null; persist(); }
export const newId = () => nextId++;

export const hallLv = () => (S.yard.find(e => e.t === 'hall') || { lv: 1 }).lv;
export const lvOf = t => S.yard.filter(e => e.t === t).reduce((m, e) => Math.max(m, e.lv), 0);
export const countOf = t => S.yard.filter(e => e.t === t).length;
export const limitOf = t => (B[t].limit || [])[hallLv() - 1] || 0;

export function capOf() {
  let c = 800 + 700 * hallLv();
  for (const e of S.yard) if (e.t === 'shed') c += B.shed.cap(e.lv);
  return c;
}
export function roomOf() { let r = 16; for (const e of S.yard) if (e.t === 'bunk') r += B.bunk.room(e.lv); return r; }
export function crewUsed(withQueue = true) {
  let n = 0;
  for (const k in S.crew) n += S.crew[k] * U[k].house;
  if (withQueue) for (const q of S.queue) n += U[q.u].house;
  return n;
}
export const busy = () => S.yard.filter(e => e.up).length;
export const builders = () => S.builders || BUILDERS;
export const buildings = () => S.yard.filter(e => B[e.t].kind !== 'deco');
export const bonus = () => landBonus(getWorld(), S.world.owned, lvOf('maptable') || 1, S.posts);

export function afford(c) { for (const k in c) if ((S.res[k] || 0) < c[k]) return false; return true; }
export function pay(c) { for (const k in c) S.res[k] -= c[k]; }
export function gain(c) {
  const cap = capOf(), got = {};
  for (const k of RES_KEYS) if (c[k]) { const before = S.res[k]; S.res[k] = Math.max(before, Math.min(cap, before + c[k])); got[k] = Math.round(S.res[k] - before); }
  return got;
}

export function startUpgrade(e) {
  const to = e.lv + 1, c = cost(e.t, to);
  if (to > B[e.t].max || (e.t !== 'hall' && to > hallLv()) || e.up || busy() >= builders() || !afford(c)) return false;
  pay(c);
  const t = buildTime(e.t, to);
  if (t <= 0) e.lv = to; else e.up = { to, end: Date.now() + t * 1000, total: t };
  return true;
}

export function placeNew(t, x, y) {
  const c = cost(t, 1), bt = buildTime(t, 1);
  if (countOf(t) >= limitOf(t) || !afford(c) || (bt > 0 && busy() >= builders())) return null;
  pay(c);
  const e = { id: newId(), t, lv: 1, x, y, buf: 0, last: Date.now() };
  if (bt > 0) { e.up = { to: 1, end: Date.now() + bt * 1000, total: bt }; e.fresh = 1; }
  S.yard.push(e);
  return e;
}

export function rush(e) {
  if (!e.up) return false;
  const n = rushCost(e);
  if (S.gold < n) return false;
  S.gold -= n; e.lv = e.up.to; delete e.up; delete e.fresh; return true;
}
export const rushCost = e => { if (!e.up) return 0; const left = (e.up.end - Date.now()) / 1000; return left <= FREE_FINISH ? 0 : Math.max(1, Math.ceil(left / 60)); };

// ---- Gadget Garage: crew levels ----
export const unitLv = u => S.levels[u] || 1;
export const unitCap = () => Math.min(UNIT_MAX, 1 + lvOf('garage'));
export function startResearch(u) {
  const to = unitLv(u) + 1, c = researchCost(u, to);
  if (S.research || !lvOf('garage') || to > unitCap() || !afford(c)) return false;
  pay(c);
  const t = researchTime(to);
  S.research = { u, to, end: Date.now() + t * 1000, total: t };
  return true;
}
export const researchRush = () => { if (!S.research) return 0; const left = (S.research.end - Date.now()) / 1000; return left <= FREE_FINISH ? 0 : Math.max(1, Math.ceil(left / 60)); };
export function rushResearch() {
  const n = researchRush();
  if (!S.research || S.gold < n) return false;
  S.gold -= n; S.levels[S.research.u] = S.research.to; S.research = null; return true;
}

// ---- champions: one research at a time ----
export const hasHero = id => S.heroes.includes(id);
export const heroLv = id => (S.hlv[id] && S.hlv[id].lv) || 1;
export function startChamp(id) {
  const c = CHAMPS[id];
  if (!c || S.champ || hasHero(id) || hallLv() < c.hall || !afford(c.cost)) return false;
  pay(c.cost); S.champ = { id, end: Date.now() + c.t * 1000, total: c.t };
  return true;
}
export const champRush = () => { if (!S.champ) return 0; const left = (S.champ.end - Date.now()) / 1000; return left <= FREE_FINISH ? 0 : Math.max(1, Math.ceil(left / 60)); };
export function rushChamp() {
  const n = champRush(); if (!S.champ || S.gold < n) return false;
  S.gold -= n; S.champ.end = 0; return true;
}

// ---- garrisons: crew posted on land you hold. They march there, live there, and fight for it ----
export const armyRoom = g => { let n = 0; for (const k in g || {}) n += g[k] * U[k].house; return n; };
export const armyPower = g => { let n = 0; for (const k in g || {}) n += g[k] * U[k].house * unitMul(unitLv(k)); return Math.round(n); };
export const postLv = k => S.posts[k] || 0;
export function garrisonCap(k) { const t = getWorld().get(k); return 24 + 4 * postLv(k) + (t && t.type === 'stronghold' ? 16 : 0); }
const addArmy = (to, g) => { for (const k in g) if (g[k] > 0) to[k] = (to[k] || 0) + g[k]; return to; };
export const marchingTo = k => S.marches.filter(m => m.to === k && !m.back).reduce((g, m) => addArmy(g, m.units), {});
export function sendMarch(k, units, back) {
  const from = back ? S.garrison[k] : S.crew, out = {};
  for (const u in units) { const n = Math.min(units[u], (from && from[u]) || 0); if (n > 0) { out[u] = n; from[u] -= n; } }
  if (!Object.keys(out).length) return false;
  if (back && !armyRoom(S.garrison[k])) delete S.garrison[k];
  const now = Date.now(), dist = hexDist(...unkey(k));
  S.marches.push({ id: 'm' + newId(), from: back ? k : '0,0', to: back ? '0,0' : k, back: !!back, units: out, t0: now, eta: now + (4 + dist * 4) * 1000 });
  return true;
}
function marchTick(now, notes) {
  for (const m of S.marches.slice()) {
    if (now < m.eta) continue;
    S.marches.splice(S.marches.indexOf(m), 1);
    if (m.back || !S.world.owned[m.to]) { addArmy(S.crew, m.units); if (!m.back) notes.push('That land was lost, so your reinforcements came home.'); }
    else { addArmy(S.garrison[m.to] || (S.garrison[m.to] = {}), m.units); notes.push('Reinforcements arrived.'); }
  }
}
// A hex was lost: half the garrison is bonked, the rest run home.
export function loseLand(k) {
  const g = S.garrison[k]; delete S.world.owned[k]; delete S.garrison[k]; delete S.posts[k];
  if (g) for (const u in g) S.crew[u] = (S.crew[u] || 0) + Math.ceil(g[u] / 2);
}

export function train(u) {
  const d = U[u];
  if (lvOf('lawn') < d.lawn || crewUsed() + d.house > roomOf() || S.res.snacks < d.cost) return false;
  S.res.snacks -= d.cost;
  const last = S.queue.length ? S.queue[S.queue.length - 1].end : Date.now();
  S.queue.push({ u, end: Math.max(Date.now(), last) + d.time * 1000 });
  return true;
}

// Advance the Yard clock. Returns notes worth showing (finished builds, land news).
export function tick(now = Date.now()) {
  const notes = [], b = bonus(), cap = capOf();
  for (const e of S.yard) {
    if (e.up && now >= e.up.end) { e.lv = e.up.to; delete e.up; notes.push(B[e.t].name + (e.fresh ? ' is built' : ' is now level ' + e.lv)); delete e.fresh; }
    const d = B[e.t];
    if (d.kind === 'prod' && !e.fresh) {
      const dt = Math.max(0, now - (e.last || now)) / 1000;
      e.buf = Math.min(d.buf(e.lv), (e.buf || 0) + d.rate(e.lv) * (1 + b.prod) * dt);
    }
    e.last = now;
  }
  const dt = Math.min(8 * 3600, Math.max(0, now - (S.lastIncome || now)) / 1000);
  S.lastIncome = now;
  for (const k of RES_KEYS) if (b.income[k]) S.res[k] = Math.min(cap, S.res[k] + b.income[k] * dt);
  while (S.queue.length && now >= S.queue[0].end) { const q = S.queue.shift(); S.crew[q.u] = (S.crew[q.u] || 0) + 1; }
  if (S.research && now >= S.research.end) { S.levels[S.research.u] = S.research.to; notes.push(U[S.research.u].name + ' reached level ' + S.research.to + '!'); S.research = null; }
  if (S.champ && now >= S.champ.end) { S.heroes.push(S.champ.id); notes.push(HEROES[S.champ.id].name + ' joined your champions!'); S.champ = null; }
  marchTick(now, notes);
  if (npcTick) for (const n of npcTick(now)) notes.push(n);
  if (!npcTick && now >= S.nextRetake) {
    S.nextRetake = now + 10 * 60e3;
    const roll = retakeRoll(getWorld(), S.world.owned, hash(S.world.seed, now / 60e3 | 0), now);
    if (roll) {
      const name = roll.tile.type === 'outpost' ? 'your ' + roll.tile.res + ' outpost' : 'a hex you hold';
      if (roll.lost) { loseLand(roll.tile.q + ',' + roll.tile.r); notes.push('Ducks took back ' + name + '. Raid it again to reclaim it.'); }
      else notes.push('Ducks tried to take back ' + name + (roll.strong ? ', but your Stronghold held them off.' : ' and failed.'));
    }
  }
  return notes;
}

export function collect(e) {
  const d = B[e.t];
  if (d.kind !== 'prod' || (e.buf || 0) < 1) return 0;
  const got = gain({ [d.res]: Math.floor(e.buf) })[d.res] || 0;
  e.buf -= got;
  return got;
}
