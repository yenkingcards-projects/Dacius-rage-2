// Save data (localStorage) and the Yard's clock: production, builds and training use real time,
// so things keep going while the game is closed.
import { B, U, RES_KEYS, BUILDERS, FREE_FINISH, DECO, GRID, UNIT_MAX, HEROES, CHAMPS, SKIP_NEED, BARR, FORT, WORLD_R, PERKS, skipCost, unitMul, cost, buildTime, researchCost, researchTime, boostsFor, siegeAmp, siegeData, PRE_VOID_MAX, VOID_MAX, VOID_TIER_GATES, yardTrainSpeed } from './data.js';
import { relicFx, rollRelic, relicSlots, RELICS, RELIC_MAX } from './relics.js';
import { GROUNDS, BAG, GEAR_PLUS, gearCost, rating, trip } from './hunts.js';
import { makeWorld, landBonus, retakeRoll, hexDist, unkey, NB } from './world.js';
import { hash, rng } from './rng.js';
import { ascensionHero, ascensionPerk } from './endgame.js';
import { restoreGardens, terrainMarch, terrainGuard } from './gardens.js';
import { ROLES, ROLE_NEED, roleEffects, networkResearch, addRoleIncome } from './voidposts.js';

import { demoMode, demoSaveKey, fillDemo } from './voiddemo.js';
import { kingdomId } from './kingdoms.js';
const DEMO = demoMode(), KEY = demoSaveKey(DEMO), SPARE = KEY + '-spare', BROKEN = KEY + '-broken', OWNER = KEY + '-tab';
let nextId = 1;
const yardClaims = new Map();
export const YARD_STAGES = [GRID, 32, 36, 40];
// There is only one Yard across both maps. A larger plot is never lost to a duck retake.
function earnedYardSize(s, tiles) {
  const v = s.mapOn === 'void' ? s.world : s.maps && s.maps.void && s.maps.void.world;
  if (!v && !s.voidChamp) return GRID;
  if (!v) return 32;
  const k = v.seed + ':' + v.R;
  if (!yardClaims.has(k)) {
    const W = tiles || makeWorld(v.seed, v.R);
    yardClaims.set(k, [...W.values()].filter(t => t.land !== 'lake').length);
  }
  const pct = Object.keys(v.owned || {}).length / Math.max(1, yardClaims.get(k));
  return pct >= .75 ? 40 : pct >= .25 ? 36 : 32;
}
export const yardSize = () => Math.max(GRID, S.yardSize || GRID);
export function syncYardSize() {
  const before = yardSize();
  S.yardSize = Math.max(before, earnedYardSize(S, S.mapOn === 'void' ? getWorld() : null));
  return S.yardSize > before ? S.yardSize : 0;
}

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
    v: 1, yardSize: GRID, res: { planks: 600, bolts: 450, snacks: 400 }, gold: 5, yard, nextId,
    crew: { hooper: 10, sniper: 4 }, queue: [], hero: 'dacius',
    world: { seed: (Math.random() * 1e9) >>> 0, owned: { '0,0': now } },
    nextRaid: now + 4 * 60e3, nextRetake: now + 10 * 60e3, log: [],
    stats: { raids: 0, wins: 0, stars: 0, ducks: 0, defends: 0, cleared: 0, parties: 0, lairs: 0 }, levels: {}, research: null, layouts: [null, null, null],
    story: { ch: 0, seen: {} }, npc: null, name: '', friends: [], clan: null, daily: { n: 0, last: '', shield: 1, best: 0 }, builders: BUILDERS, trophies: {}, cos: { flag: 'red', kingdom: 'classic' }, haptics: true,
    heroes: ['dacius'], champ: null, hlv: {}, garrison: {}, marches: [], posts: {}, barr: {}, forts: {}, tdWins: {}, tdTeam: [], tdPlan: {}, tdAuto: false, tdTip: 0, plans: [{ sq: [] }, { sq: [] }, { sq: [] }], planOn: -1, buyN: 1, speed: 1, skirm: 1, intro: false, relics: {}, relicOn: [], relicNew: {}, hunts: {}, hgear: {}, hcoin: {}, huntN: 0, arch: { cart: 1, range: 1, next: 0, best: 0 }, hol: {}, tut: 0, decoDone: 1, sound: true, last: now,
    // pb: possum buildings you took. hole: when the black hole opened (0: not yet). maps: the map you are not on.
    campaign: null, postRoles: {}, pb: {}, hole: 0, mapOn: 'home', maps: {}, voidChamp: null, parked: null, lvWins: {}, spill: {}, rally: null, spillAt: 0, eatAt: 0, mix: {},
    // reports: what happened out on the map, newest first. takes/collectAt: when Collect all is ready.
    reports: [], repN: 0, repSeen: 0, takes: 0, collectAt: 0,
    // Rage Rank (rank.js): rxp is rank points from jobs and rings, rank is the last rank you claimed. perm: lasting bonuses from ranks and rings.
    rxp: 0, rank: 1, rankSeen: 1, perm: {}, jobs: null, rings: {},
    ascension: null, echo: { stage: 1, stars: 0, best: 0 },
    gardens: {}, // Garden Seals and rewards stay with the Yard across both maps
    lore: { got: {}, seen: {} }, // Grimoire pages found and read (grimoire.js)
    voidTier: PRE_VOID_MAX, // permanent highest Rage Hall tier unlocked by Void progress
    mgr: null, // upgrades.js: the Manager Station. { next: when it picks again, off: paused, log: [{ t, to, at }] }
    glim: null, // gild.js: a late unlock. { at: paid, seen: scene watched, n: Glimmer, b/u: gild stars by building and crew type }
  };
}

export let S = load();
// Developer playtest only: ?debug&voiddemo=late&gold=2500 tops up the isolated demo save's Golden Ducks.
if (DEMO) { const want = +new URLSearchParams(globalThis.location?.search || '').get('gold'); if (want > S.gold) S.gold = Math.min(want, 99999); }
// The living map hooks its clock in here (set by npc.js) so it runs with the Yard's clock.
let npcTick = null;
export const setNpcTick = f => { npcTick = f; };
let world = null, gardenChecked = null;
export function getWorld() { if (!world) world = makeWorld(S.world.seed, S.world.R || WORLD_R); return world; }
export const inVoid = () => (S.world.R || WORLD_R) > WORLD_R;
// Your Void champion's perk, only past the black hole.
export const perk = () => inVoid() ? ascensionPerk(S, PERKS[S.voidChamp] || {}) : {};
// Two maps share one save: whatever is on a map is swapped in and out as a set. The Yard and crew at home are shared.
export const MAP_KEYS = ['world', 'garrison', 'marches', 'posts', 'barr', 'forts', 'npc', 'pb', 'spill', 'rally', 'campaign', 'postRoles'];
const BLANK = { garrison: {}, marches: [], posts: {}, barr: {}, forts: {}, npc: null, pb: {}, spill: {}, rally: null, campaign: null, postRoles: {} };
export function swapMap(id, make) {
  if ((S.mapOn || 'home') === id) return false;
  const cur = {}; for (const k of MAP_KEYS) cur[k] = S[k];
  S.maps[S.mapOn || 'home'] = cur;
  const next = S.maps[id] || make();
  delete S.maps[id];
  for (const k of MAP_KEYS) S[k] = next[k] !== undefined && next[k] !== null ? next[k] : BLANK[k] === undefined ? null : JSON.parse(JSON.stringify(BLANK[k]));
  S.mapOn = id; world = null; gardenChecked = null;
  syncYardSize();
  // the map you left keeps paying, at what it was worth when you left
  S.parked = mapBonus(makeWorld(cur.world.seed, cur.world.R || WORLD_R), cur.world, cur.posts, cur.pb || {}, cur.postRoles);
  return true;
}

function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function write(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function drop(k) { try { localStorage.removeItem(k); } catch (e) { /* blocked */ } }
// Each good start keeps a spare copy. A save that can't be read is set aside, and the spare is used instead.
function load() {
  const raw = read(KEY); let s = unpack(raw);
  if (s) write(SPARE, raw); else { if (raw) write(BROKEN, raw); s = unpack(read(SPARE)); }
  if (s) clockBack(s);
  return s || newSave();
}
// If the phone's clock was set ahead and then put right, waits set in that time would last for days.
// Everything still to come moves back with the clock.
function clockBack(s, now = Date.now()) {
  const d = s.last - now; if (!(d > 6e4)) return;
  const fix = o => { for (const k in o) { const v = o[k]; if (typeof v === 'number') { if (v > now && v < now + d + 1e10) o[k] = Math.max(now, v - d); } else if (v && typeof v === 'object') fix(v); } };
  fix(s);
}
function unpack(raw) {
  try {
    const s = JSON.parse(raw);
    if (s && s.v === 1) {
      const old = s.tut === undefined;
      // champions used to be free: older saves keep Dacius and whoever they last picked
      if (!s.heroes) s.heroes = [...new Set(['dacius', s.hero || 'dacius'])];
      // outposts won before skipping existed still count toward it
      if (!s.tdWins) { s.tdWins = {}; for (const k in s.posts || {}) for (let L = 1; L <= s.posts[k]; L++) s.tdWins[L] = (s.tdWins[L] || 0) + 1; }
      if (!s.lvWins) s.lvSeed = 1; // land you took before auto attacks had rules counts as levels you beat
      // Existing parked Void land also starts paying its new terrain income.
      if (s.gardens === undefined && s.maps && s.maps.void && s.maps.void.world) {
        const v = s.maps.void, R = v.world.R || WORLD_R, mapLv = s.yard.filter(e => e.t === 'maptable').reduce((n, e) => Math.max(n, e.lv), 1);
        const parked = landBonus(makeWorld(v.world.seed, R), v.world.owned, mapLv, v.posts || {}, v.pb || {});
        for (const key in parked.income) parked.income[key] *= 2; s.parked = parked;
      }
      const f = fresh(); for (const k in f) if (s[k] === undefined) s[k] = f[k];
      if (!s.cos || typeof s.cos !== 'object') s.cos = { flag: 'red' };
      s.cos.kingdom = kingdomId(s.cos.kingdom);
      nextId = s.nextId || 1000;
      if (old) s.tut = (s.stats.raids > 0 || s.intro) ? 99 : 0;
      if (!s.decoDone) { addDeco(s.yard, s.world.seed, 12); s.decoDone = 1; }
      s.yardSize = Math.max(YARD_STAGES.includes(s.yardSize) ? s.yardSize : GRID, earnedYardSize(s));
      return s;
    }
  } catch (e) { /* bad save */ }
  return null;
}
function newSave() { const s = fresh(); if (DEMO) fillDemo(s, DEMO); nextId = s.nextId; return s; }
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
  if (d.kind !== 'deco' || d.orn || !afford(d.clear)) return null;
  pay(d.clear);
  S.yard.splice(S.yard.indexOf(e), 1);
  S.stats.cleared = (S.stats.cleared || 0) + 1;
  const out = { gold: Math.random() < .3 ? 1 + (Math.random() < .25 ? 1 : 0) : 0, got: d.back ? gain(d.back) : {} };
  S.gold += out.gold;
  return out;
}
export const isDeco = e => B[e.t].kind === 'deco';
export const isOrn = e => !!B[e.t].orn;
// Decorations you own but have not placed: S.cos.orn[t].
export const ornLeft = t => ((S.cos.orn || {})[t]) || 0;
export function placeOrn(t, x, y) {
  if (!B[t].orn || ornLeft(t) < 1) return null;
  S.cos.orn[t]--;
  const e = { id: newId(), t, lv: 1, x, y, buf: 0, last: Date.now() };
  S.yard.push(e); return e;
}
export function putAway(e) {
  if (!isOrn(e) || !S.yard.includes(e)) return false;
  S.yard.splice(S.yard.indexOf(e), 1); S.cos.orn = S.cos.orn || {}; S.cos.orn[e.t] = ornLeft(e.t) + 1; return true;
}

// The game may be open twice. Only the newest one saves, so an old one left open can't write over newer progress.
const TAB = Math.random().toString(36).slice(2), claimedTab = write(OWNER, TAB);
export const newest = () => { const o = claimedTab && read(OWNER); return !o || o === TAB; };
// False when the phone's storage is full. The spare copies go first to make room.
export function persist() {
  if (!newest()) return true;
  clockBack(S); S.nextId = nextId; S.last = Date.now();
  const s = JSON.stringify(S); if (write(KEY, s)) return true;
  drop(BROKEN); drop(SPARE); return write(KEY, s);
}
export function reset() { drop(KEY); drop(SPARE); S = newSave(); world = null; gardenChecked = null; persist(); }
export const newId = () => nextId++;

export const hallLv = () => (S.yard.find(e => e.t === 'hall') || { lv: 1 }).lv;
// Look at the saved Void even when the player has returned to the home Sprawl.
// Count only claimable land, as the story does; cache the seeded map's size.
const tierLand = new Map();
export function syncVoidTier() {
  const w = S.mapOn === 'void' ? S.world : S.maps && S.maps.void && S.maps.void.world;
  if (w && (w.R || WORLD_R) > WORLD_R) {
    const key = w.seed + ':' + w.R;
    let total = tierLand.get(key);
    if (!total) { total = [...makeWorld(w.seed, w.R).values()].filter(t => t.land !== 'lake').length; tierLand.set(key, total); }
    const owned = Object.keys(w.owned).length;
    for (const [lv, share] of Object.entries(VOID_TIER_GATES)) {
      if (owned >= Math.ceil(share * total)) S.voidTier = Math.max(S.voidTier || PRE_VOID_MAX, +lv);
    }
  }
  // Older saves receive their earned unlocks; losing territory never downgrades the Yard.
  return Math.min(VOID_MAX, Math.max(PRE_VOID_MAX, hallLv(), S.voidTier || PRE_VOID_MAX));
}
export const hallCap = () => syncVoidTier();
// Is every hex of the Void yours? Counts the land you can reach from your Yard over dry ground (from either map).
const reachLand = new Map();
export function voidFull() {
  const w = S.mapOn === 'void' ? S.world : S.maps && S.maps.void && S.maps.void.world;
  if (!w || (w.R || WORLD_R) <= WORLD_R) return false;
  const key = w.seed + ':' + w.R;
  let land = reachLand.get(key);
  if (!land) {
    const tiles = makeWorld(w.seed, w.R), seen = new Set(['0,0']), todo = ['0,0'];
    while (todo.length) { const [q, r] = todo.pop().split(',').map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) { const k = (q + a) + ',' + (r + b), t = tiles.get(k); if (t && t.land !== 'lake' && !seen.has(k)) { seen.add(k); todo.push(k); } } }
    land = [...seen]; reachLand.set(key, land);
  }
  for (const k of land) if (!w.owned[k]) return false;
  return true;
}
export function upgradeLock(e) {
  const n = e.lv + 1;
  if (n > B[e.t].max) return 'Already max level.';
  if (e.t !== 'hall') return n > hallLv() ? `Upgrade your Rage Hall to level ${n} first.` : '';
  if (n <= hallCap()) return '';
  return n === 11 ? 'Enter the Void through the black hole to unlock level 11.' : `Claim ${Math.round(100 * VOID_TIER_GATES[n])}% of the Void to unlock Rage Hall ${n}.`;
}

export const lvOf = t => S.yard.filter(e => e.t === t).reduce((m, e) => Math.max(m, e.lv), 0);
export const countOf = t => S.yard.filter(e => e.t === t).length;
export const limitOf = t => (B[t].limit || [])[hallLv() - 1] || 0;

export function capOf() {
  let c = 800 + 700 * hallLv();
  for (const e of S.yard) if (e.t === 'shed') c += B.shed.cap(e.lv);
  return Math.round(c * (1 + fx().cap));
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
// Land in the Void pays VOID_PAY times as much as land on the Sprawl.
export const VOID_PAY = 2;
function voidPay(b, R) { if ((R || WORLD_R) > WORLD_R) for (const r in b.income) b.income[r] *= VOID_PAY; return b; }
function mapBonus(tiles, world, posts, pb, roles) {
  const b = landBonus(tiles, world.owned, lvOf('maptable') || 1, posts, pb);
  if ((world.R || WORLD_R) > WORLD_R) addRoleIncome(b.income, world.owned, roles);
  return voidPay(b, world.R);
}
export function bonus() {
  const b = mapBonus(getWorld(), S.world, S.posts, S.pb, S.postRoles), p = S.parked;
  if (!p) return b;
  const income = { ...b.income }; for (const r in p.income) income[r] = (income[r] || 0) + p.income[r];
  return { land: b.land + p.land, prod: Math.min(1.2, b.prod + p.prod), income };
}

// ---- relics: what the ones on display add up to (see relics.js) ----
// Relics on display, plus the lasting bonuses from Rage Ranks and finished rings (S.perm).
export const fx = () => { const o = relicFx(S.relics, S.relicOn), p = S.perm; if (p) for (const k in p) if (k in o) o[k] += p[k]; return o; };
export const slots = () => relicSlots(hallLv());
// A relic turns up: a new one, or a level for one you have. Past the top level it pays Golden Ducks instead.
export function addRelic(id) {
  const lv = S.relics[id] || 0;
  if (lv >= RELIC_MAX) { S.gold += 3 * RELICS[id].rar; return { id, lv, gold: 3 * RELICS[id].rar }; }
  S.relics[id] = lv + 1; if (!lv) S.relicNew[id] = 1;
  if (!lv && S.relicOn.length < slots()) S.relicOn.push(id);
  return { id, lv: lv + 1, fresh: !lv };
}
export const findRelic = (luck = 0) => addRelic(rollRelic(Math.random, S.relics, luck));
// How much more a resource building makes: land, boosters in reach and relics.
export function prodX(e, land = bonus().prod) { const f = fx(); return (1 + land + boostsFor(S.yard, e).prod) * (1 + f.prod + (f[B[e.t].res] || 0)) * gildMul(S.glim && S.glim.b[e.t]); }
// Gilding (gild.js): each star makes that kind of building or crew 6% better.
export const GILD_MAX = 5, gildMul = n => 1 + .06 * Math.min(GILD_MAX, n || 0);
export const gildU = k => gildMul(S.glim && S.glim.u[k]);
// Everything that helps turrets and crew in Hold the Line.
export function siegeGear() { const f = fx(); return { ...f, dmg: (1 + f.dmg) * (1 + siegeAmp(lvOf('amp'))) - 1, rate: (1 + f.rate) * (1 + siegeData(lvOf('data'))) - 1 }; }

// ---- hunting: champions with a ground go out by themselves ----
export const gearLv = id => S.hgear[id] || 0;
// A champion's extra health and damage from their own gear and your relics, in every mode.
export const heroX = id => (1 + GEAR_PLUS * gearLv(id)) * (1 + fx().champ) * ascensionHero(S, id);
export const huntRating = id => rating(heroLv(id), gearLv(id));
const newBag = () => ({ n: 0, bad: 0, res: {}, xp: 0, gold: 0, relics: [] });
export function setHunt(id, g) {
  if (!hasHero(id) || !GROUNDS[g] || lvOf('lodge') < GROUNDS[g].lodge) return false;
  const h = S.hunts[id]; S.hunts[id] = { g, t0: Date.now(), bag: h ? h.bag : newBag() }; return true;
}
export function stopHunt(id) { const h = S.hunts[id]; if (!h) return; if (h.bag.n) h.g = -1; else delete S.hunts[id]; }
function huntTick(now, notes) {
  const top = lvOf('lodge'), plus = fx().hunt;
  for (const id in S.hunts) {
    const h = S.hunts[id], G = GROUNDS[h.g]; if (!G) continue;
    while (h.bag.n < BAG && now - h.t0 >= G.t * 1000) {
      const o = trip(h.g, huntRating(id), Math.random, plus), b = h.bag; h.t0 += G.t * 1000; b.n++; if (!o.ok) b.bad++;
      for (const k in o.got) b.res[k] = (b.res[k] || 0) + o.got[k];
      b.xp += o.xp; b.gold += o.gold; S.huntN++;
      if (o.relic || S.huntN === 1) b.relics.push(o.luck); // the first trip ever always finds one
      S.hcoin[id] = (S.hcoin[id] || 0) + o.coins;
      while (gearLv(id) < top && S.hcoin[id] >= gearCost(gearLv(id) + 1)) { S.hcoin[id] -= gearCost(gearLv(id) + 1); S.hgear[id] = gearLv(id) + 1; notes.push(`${HEROES[id].name} bought better gear: level ${S.hgear[id]}!`); }
      if (b.n === BAG) notes.push(`${HEROES[id].name}'s hunting bag is full.`);
    }
    if (h.bag.n >= BAG) h.t0 = now;
  }
}
// Empty a champion's bag. What doesn't fit in storage stays in it. Returns what you got.
export function emptyBag(id) {
  const h = S.hunts[id]; if (!h || !h.bag.n) return null;
  const b = h.bag, got = gain(b.res), left = {}; for (const k in b.res) if (b.res[k] - (got[k] || 0) >= 1) left[k] = b.res[k] - got[k];
  const out = { got, full: Object.keys(left).length > 0, xp: b.xp, gold: b.gold, relics: b.relics.map(l => findRelic(l)) };
  S.gold += b.gold; h.bag = newBag(); if (out.full) { h.bag.res = left; h.bag.n = 1; }
  if (h.g < 0 && !h.bag.n) delete S.hunts[id];
  return out;
}

export function afford(c) { for (const k in c) if ((S.res[k] || 0) < c[k]) return false; return true; }
export function pay(c) { for (const k in c) S.res[k] -= c[k]; }
// Ordinary resource collection is storage-limited, but must never erase an existing reward surplus.
export function gain(c) {
  const cap = capOf(), got = {};
  for (const k of RES_KEYS) if (c[k]) { const before = S.res[k]; S.res[k] = Math.max(before, Math.min(cap, before + c[k])); got[k] = Math.round(S.res[k] - before); }
  return got;
}

// Earned mission, rank and event prizes are yours in full, even if the stores are already full.
// Keep the excess in the same spendable balances, with no expiration and no separate save format.
export function gainReward(c) {
  const got = {};
  for (const k of RES_KEYS) if (Number.isFinite(c[k]) && c[k] > 0) {
    const n = Math.round(c[k]);
    S.res[k] += n; got[k] = n;
  }
  return got;
}

// ---- jump to level 10: every level on the way at once, for the total price and the total time ----
// step(n) gives level n's { c, t }, or a reason it is locked. The plan stops at the first locked level,
// and the part you can pay for now is 'to'. No plan below two levels: one level is the normal button.
export const JUMP_TO = 10;
export function jumpPlan(lv, max, step) {
  const goal = Math.min(JUMP_TO, max); if (goal < lv + 2) return null;
  let c = {}, t = 0, to = lv, top = lv, all = {}, allT = 0, lock = '';
  for (let n = lv + 1; n <= goal; n++) {
    const s = step(n); if (typeof s === 'string') { lock = s; break; }
    for (const k in s.c) all[k] = (all[k] || 0) + s.c[k]; allT += s.t || 0; top = n;
    if (to === n - 1 && afford(all)) { c = { ...all }; t = allT; to = n; }
  }
  if (top < lv + 2) return null;
  // top: as high as the rules allow now (its total is all). to: as high as you can pay for now.
  return { from: lv, top, all, allT, to, c, t, ok: to >= lv + 2, lock };
}
const buildSecs = (t, n) => Math.round(buildTime(t, n) * (1 - fx().build));
export const upJump = e => e && !e.up && !e.fresh && B[e.t] && !(B[e.t].kind === 'deco') ? jumpPlan(e.lv, B[e.t].max, n => {
  const lock = upgradeLock({ t: e.t, lv: n - 1 }); return lock || { c: cost(e.t, n), t: buildSecs(e.t, n) };
}) : null;
export function startUpgrade(e, upTo = e.lv + 1) {
  let to = e.lv + 1, c = cost(e.t, to), t = buildSecs(e.t, to);
  if (upTo > to) { const p = upJump(e); if (!p || !p.ok || p.to !== upTo) return false; to = p.to; c = p.c; t = p.t; }
  if (upgradeLock(e) || e.up || (t > 0 && busy() >= builders()) || !afford(c)) return false;
  pay(c); S.stats.ups = (S.stats.ups || 0) + (to - e.lv);
  if (t <= 0) e.lv = to; else e.up = { to, end: Date.now() + t * 1000, total: t };
  return true;
}

export function placeNew(t, x, y) {
  const c = cost(t, 1), bt = Math.round(buildTime(t, 1) * (1 - fx().build));
  if (countOf(t) >= limitOf(t) || !afford(c) || (bt > 0 && busy() >= builders())) return null;
  pay(c);
  const e = { id: newId(), t, lv: 1, x, y, buf: 0, last: Date.now() };
  if (bt > 0) { e.up = { to: 1, end: Date.now() + bt * 1000, total: bt }; e.fresh = 1; }
  S.yard.push(e); S.stats.ups = (S.stats.ups || 0) + 1;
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
export const unitCap = () => Math.min(UNIT_MAX, Math.max(PRE_VOID_MAX, hallLv()), 1 + lvOf('garage'), hallCap());
// The Data Center, a maxed Garage and relics all make research quicker.
export const researchSecs = to => Math.max(1, Math.round(researchTime(to) * (1 - fx().research) * (1 - .04 * lvOf('data')) * (lvOf('garage') >= 10 ? .67 : 1) * (1 - postResearch())));
export const researchJump = u => S.research || !lvOf('garage') ? null : jumpPlan(unitLv(u), UNIT_MAX, n => n > unitCap() ? 'cap' : { c: researchCost(u, n), t: researchSecs(n) });
export function startResearch(u, upTo = unitLv(u) + 1) {
  let to = unitLv(u) + 1, c = researchCost(u, to), t = researchSecs(to);
  if (upTo > to) { const p = researchJump(u); if (!p || !p.ok || p.to !== upTo) return false; to = p.to; c = p.c; t = p.t; }
  if (S.research || !lvOf('garage') || to > unitCap() || !afford(c)) return false;
  pay(c);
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
export const armyPower = g => { let n = 0; for (const k in g || {}) n += g[k] * U[k].house * unitMul(unitLv(k)) * gildU(k); return Math.round(n); };
export const postLv = k => S.posts[k] || 0;
export const postEffect = k => inVoid() ? roleEffects(S.postRoles, S.world.owned, k) : { role: null, links: 0, room: 0, hold: 0, research: 0, sight: 0, income: 0 };
export function postResearch() { const v = inVoid() ? S : S.maps.void; return v ? networkResearch(v.world, v.postRoles) : 0; }
export function specializePost(k, role) {
  const d = Object.hasOwn(ROLES, role) ? ROLES[role] : null, t = getWorld().get(k);
  if (!inVoid() || !d || !t || t.type === 'home' || t.type === 'lair' || !S.world.owned[k] || postLv(k) < ROLE_NEED || S.postRoles[k] === role || !afford(d.cost)) return false;
  pay(d.cost); S.postRoles[k] = role; return true;
}
export const barrLv = k => (S.barr[k] && S.barr[k].lv) || 0;
// Bigger hexes hold more: every level of the land itself adds 2 room.
export function garrisonCap(k) { const t = getWorld().get(k); return 24 + 2 * ((t && t.L) || 0) + 4 * postLv(k) + BARR.room * barrLv(k) + (t && t.type === 'stronghold' ? 16 : 0) + (S.pb[k] === 'den' ? 16 : 0) + postEffect(k).room; }
// What an attacker has to beat: the crew there, plus the outpost's own walls and barracks.
export const holdPower = k => Math.round(terrainGuard(getWorld().get(k)) * (armyPower(S.garrison[k]) + 2 * postLv(k) + 5 * barrLv(k) + FORT.hold * fortsAt(k).reduce((n, f) => n + f.lv, 0) + (S.pb[k] === 'den' ? 10 : 0) + postEffect(k).hold) * (1 + (perk().hold || 0)));
// ---- turrets that live on an outpost: [{ i: pad beside the road, t, lv }] ----
export const fortsAt = k => S.forts[k] || [];
export const fortSlots = k => FORT.slots(postLv(k));
export function buildFort(k, i, t) {
  const l = fortsAt(k); if (!S.world.owned[k] || l.length >= fortSlots(k) || l.some(f => f.i === i) || !afford(FORT.cost(t, 1))) return false;
  pay(FORT.cost(t, 1)); S.forts[k] = [...l, { i, t, lv: 1 }]; return true;
}
export function upFort(k, i) {
  const f = fortsAt(k).find(f => f.i === i); if (!f || f.lv >= FORT.max || !afford(FORT.cost(f.t, f.lv + 1))) return false;
  pay(FORT.cost(f.t, f.lv + 1)); f.lv++; return true;
}
// Taking one down gives back half of its last price.
export const fortBack = f => Object.fromEntries(Object.entries(FORT.cost(f.t, f.lv)).map(([r, v]) => [r, Math.round(v / 2)]));
export function dropFort(k, i) { const f = fortsAt(k).find(f => f.i === i); if (!f) return false; gain(fortBack(f)); S.forts[k] = fortsAt(k).filter(o => o !== f); return true; }
export const HOME = '0,0';
export const addArmy = (to, g) => { for (const k in g) if (g[k] > 0) to[k] = (to[k] || 0) + g[k]; return to; };
export const marchingTo = k => S.marches.filter(m => m.to === k && !m.back && !m.atk).reduce((g, m) => addArmy(g, m.units), {});
export const attacksOn = k => S.marches.filter(m => m.to === k && m.atk);
export const armyAt = k => (k === HOME ? S.crew : S.garrison[k]) || {};
export const marchTime = (from, to) => { const [a, b] = unkey(from), [c, d] = unkey(to); return Math.ceil((4 + hexDist(a - c, b - d) * 4) * terrainMarch(getWorld().get(to))); };
// Crew march between any two places you hold. '0,0' is your Yard.
// atk: march on a hex you don't hold and fight for it when they get there (see conquer.js).
export function sendMarch(from, to, units, atk = false) {
  const src = armyAt(from), out = {};
  for (const u in units) { const n = Math.min(units[u], src[u] || 0); if (n > 0) { out[u] = n; src[u] -= n; } }
  if (!Object.keys(out).length) return false;
  if (from !== HOME && !armyRoom(S.garrison[from])) delete S.garrison[from];
  const now = Date.now();
  S.marches.push({ id: 'm' + newId(), from, to, back: to === HOME, ...(atk ? { atk: 1 } : {}), units: out, t0: now, eta: now + marchTime(from, to) * 1000 * (1 - fx().march) * (1 - (perk().spd || 0)) });
  return true;
}
// Troops heading somewhere without a fight (coming home, or back to where they set out).
export function walk(from, to, units, quiet = false) {
  if (!armyRoom(units)) return;
  const now = Date.now();
  S.marches.push({ id: 'm' + newId(), from, to, back: to === HOME, units, ...(quiet ? { sp: 1 } : {}), t0: now, eta: now + marchTime(from, to) * 1000 * (1 - fx().march) * (1 - (perk().spd || 0)) });
}
// ---- feeding the army: troops out on your land eat EAT Snacks an hour for each room they take.
// Crew at home in your Yard eat for free, and BBQ Pits that are full feed the army before your stores do. ----
export const EAT = 1;
export function armyRoomAll() {
  let n = 0;
  for (const k in S.garrison) n += armyRoom(S.garrison[k]);
  for (const m of S.marches) n += armyRoom(m.units);
  for (const id in S.maps) { const o = S.maps[id]; for (const k in o.garrison || {}) n += armyRoom(o.garrison[k]); for (const m of o.marches || []) n += armyRoom(m.units); }
  return n;
}
export const eatRate = () => armyRoomAll() * EAT;
// Snacks coming in an hour: BBQ Pits plus land income.
export function snackRate() {
  const b = bonus(); let n = (b.income.snacks || 0) * 3600;
  for (const e of S.yard) { const d = B[e.t]; if (d.kind === 'prod' && d.res === 'snacks' && !e.fresh) n += d.rate(e.lv) * prodX(e, b.prod) * 3600; }
  return Math.round(n);
}
// Hours until your Snacks run out at this rate, or 0 if they never do.
export function snackHours() { const net = snackRate() - eatRate(); return net >= 0 ? 0 : S.res.snacks / -net; }
export const trainStep = (u, k = null) => U[u].time * (1 - fx().train) / (k ? BARR.fast(barrLv(k)) : yardTrainSpeed(lvOf('lawn')));
// ---- overflow: land over its room sends the extra to your nearest land with space, a little every minute,
// so a full spill takes about an hour ----
export const SPILL_MINS = 60;
export const overBy = k => isRally(k) ? 0 : Math.max(0, armyRoom(S.garrison[k]) - garrisonCap(k));
// Your land nearest to k (walking over land you hold) that still has room.
function roomNear(k) {
  const own = S.world.owned, seen = new Set([k]); let ring = [k];
  for (let d = 1; d <= 6 && ring.length; d++) {
    const next = [];
    for (const c of ring) { const [q, r] = unkey(c); for (const [dq, dr] of NB) { const n = (q + dq) + ',' + (r + dr); if (seen.has(n) || !own[n]) continue; seen.add(n); next.push(n); } }
    const ok = next.filter(n => n !== HOME && roomLeft(n) > 0).sort((a, b) => roomLeft(b) - roomLeft(a));
    if (ok.length) return ok[0];
    ring = next;
  }
  return null;
}
// ---- rally point: one hex of yours (per map) with no room limit, so a big army stays in one place ----
export const isRally = k => !!k && k !== HOME && S.rally === k;
export const setRally = k => { S.rally = k && k !== HOME && S.world.owned[k] ? k : null; return S.rally; };
// Every crew member that is free (in the Yard or on your land, not already heading somewhere) marches to k.
// Land in keep is left alone, so a hex with a war party on the way keeps its guards.
export function rallyAll(k, keep = []) {
  if (!setRally(k)) return 0;
  let n = 0;
  for (const from of [HOME, ...Object.keys(S.garrison)]) {
    if (from === k || keep.includes(from)) continue;
    const a = armyAt(from), u = {}; for (const x in a) if (a[x] > 0) u[x] = a[x];
    const r = armyRoom(u); if (r && sendMarch(from, k, u)) { n += r; S.marches[S.marches.length - 1].ral = 1; }
  }
  return n;
}
function spillTick(now) {
  if (!S.spill) S.spill = {};
  if (now < (S.spillAt || 0)) return;
  S.spillAt = now + 60e3;
  if (S.rally && !S.world.owned[S.rally]) S.rally = null;
  for (const k in S.spill) if (!overBy(k)) delete S.spill[k];
  for (const k in S.garrison) {
    const over = overBy(k); if (!over) continue;
    const rate = S.spill[k] = Math.max(S.spill[k] || 0, Math.ceil(over / SPILL_MINS));
    let left = Math.min(rate, over);
    while (left > 0) {
      const to = roomNear(k); if (!to) break;
      const g = S.garrison[k], fit = Math.min(left, roomLeft(to)), out = {};
      let used = 0;
      for (const u of Object.keys(g).sort((a, b) => U[a].house - U[b].house)) while (g[u] > (out[u] || 0) && used + U[u].house <= fit) { out[u] = (out[u] || 0) + 1; used += U[u].house; }
      if (!used) break;
      for (const u in out) { g[u] -= out[u]; if (!g[u]) delete g[u]; }
      walk(k, to, out, true); left -= used;
    }
  }
}
let atkHook = null;
export const setAttackHook = f => { atkHook = f; };
let mapHook = null;
export const setMapHook = f => { mapHook = f; };
// Other modules that want a turn on the clock (rank.js). Each returns notes to show.
const tickHooks = [];
export const addTickHook = f => { tickHooks.push(f); };
function marchTick(now, notes) {
  for (const m of S.marches.slice()) {
    if (now < m.eta || !S.marches.includes(m)) continue;
    S.marches.splice(S.marches.indexOf(m), 1);
    if (m.atk && atkHook && !S.world.owned[m.to]) { atkHook(m, now, notes); continue; }
    if (m.back || !S.world.owned[m.to]) { addArmy(S.crew, m.units); if (!m.back) notes.push('That land was lost, so your reinforcements came home.'); }
    else {
      addArmy(S.garrison[m.to] || (S.garrison[m.to] = {}), m.units);
      // the last group reaching the rally point: your big army is ready
      if (m.ral && isRally(m.to) && !S.marches.some(x => x.to === m.to && x.ral)) report({ kind: 'army', k: m.to, where: 'rally point', sent: { ...S.garrison[m.to] }, mine: holdPower(m.to), note: 'Send it from there to take land, or keep it as a wall.' });
      else if (!m.sp) notes.push('Reinforcements arrived.');
    }
  }
}
// A hex was lost: half the garrison is bonked, the rest (and anyone still training there) run home.
export function loseLand(k) {
  const g = S.garrison[k], b = S.barr[k]; delete S.world.owned[k]; delete S.garrison[k]; delete S.posts[k]; delete S.barr[k]; delete S.forts[k]; delete S.pb[k]; delete S.postRoles[k];
  if (g) for (const u in g) S.crew[u] = (S.crew[u] || 0) + Math.ceil(g[u] / 2);
  if (b) for (const q of b.q) S.crew[q.u] = (S.crew[q.u] || 0) + 1;
}

// ---- outpost levels: win them, or pay to skip ones you have already proven ----
export const skipWins = L => S.tdWins[L] || 0;
export const canSkip = k => skipWins(postLv(k) + 1) >= SKIP_NEED;
// Skipping several levels: each one on the way must be proven, and you pay for every one.
export const postJump = k => !S.world.owned[k] || k === HOME ? null : jumpPlan(postLv(k), JUMP_TO, n => skipWins(n) >= SKIP_NEED ? { c: skipCost(n) } : 'unproven');
export function skipPost(k, upTo = postLv(k) + 1) {
  let L = postLv(k) + 1, c = skipCost(L);
  if (upTo > L) { const p = postJump(k); if (!p || !p.ok || p.to !== upTo) return false; L = p.to; c = p.c; }
  if (!S.world.owned[k] || k === HOME || !canSkip(k) || !afford(c)) return false;
  pay(c); S.posts[k] = L; return true;
}
// ---- barracks on land you hold ----
// Barracks top out at level 3, so their jump goes to the top level the outpost allows.
export const barrJump = k => !S.world.owned[k] || k === HOME || (S.barr[k] && S.barr[k].up) ? null : jumpPlan(barrLv(k), BARR.max, n => postLv(k) < BARR.need[n - 1] ? 'post' : { c: BARR.cost(n), t: BARR.t[n - 1] });
export function buildBarracks(k, upTo = barrLv(k) + 1) {
  const b = S.barr[k]; let to = barrLv(k) + 1, c = to <= BARR.max ? BARR.cost(to) : {}, t = BARR.t[to - 1] || 0;
  if (upTo > to) { const p = barrJump(k); if (!p || !p.ok || p.to !== upTo) return false; to = p.to; c = p.c; t = p.t; }
  if (!S.world.owned[k] || k === HOME || to > BARR.max || (b && b.up) || postLv(k) < BARR.need[to - 1] || !afford(c)) return false;
  pay(c);
  (S.barr[k] || (S.barr[k] = { lv: 0, q: [] })).up = { to, end: Date.now() + t * 1000, total: t };
  return true;
}

// ---- training. k: an outpost with barracks, or nothing for the Training Lawn ----
export const queueAt = k => k ? (S.barr[k] ? S.barr[k].q : []) : S.queue;
export const roomLeft = k => k ? garrisonCap(k) - armyRoom(S.garrison[k]) - armyRoom(marchingTo(k)) - queueAt(k).reduce((n, q) => n + U[q.u].house, 0) : roomOf() - crewUsed();
// How many more of this crew you could start right now.
export function canTrain(u, k) {
  const d = U[u]; if (lvOf('lawn') < d.lawn || (k && !barrLv(k))) return 0;
  return Math.max(0, Math.min(Math.floor(roomLeft(k) / d.house), Math.floor(S.res.snacks / d.cost)));
}
export function train(u, n = 1, k = null) {
  n = Math.min(n, canTrain(u, k)); if (n < 1) return 0;
  const q = queueAt(k), step = trainStep(u, k) * 1000;
  S.res.snacks -= U[u].cost * n;
  let end = Math.max(Date.now(), q.length ? q[q.length - 1].end : 0);
  for (let i = 0; i < n; i++) { end += step; q.push({ u, end }); }
  S.stats.trained = (S.stats.trained || 0) + n;
  return n;
}
// Battle speed, remembered between fights.
export function nextSpeed() { S.speed = S.speed >= 4 ? 1 : S.speed * 2; persist(); return S.speed; }

// Advance the Yard clock. Returns notes worth showing (finished builds, land news).
export function tick(now = Date.now()) {
  const notes = [], b = bonus(), cap = capOf();
  const lastTier = S.voidTier || PRE_VOID_MAX;
  let fed = 0; // Snacks a full grill hands straight to the army
  for (const e of S.yard) {
    if (e.up && now >= e.up.end) { e.lv = e.up.to; delete e.up; notes.push(B[e.t].name + (e.fresh ? ' is built' : ' is now level ' + e.lv)); delete e.fresh; }
    const d = B[e.t];
    if (d.kind === 'prod' && !e.fresh) {
      const dt = Math.min(8 * 3600, Math.max(0, now - (e.last || now)) / 1000), made = d.rate(e.lv) * prodX(e, b.prod) * dt, room = Math.max(0, d.buf(e.lv) - (e.buf || 0));
      if (d.res === 'snacks') fed += Math.max(0, made - room);
      e.buf = Math.min(d.buf(e.lv), (e.buf || 0) + made);
    }
    e.last = now;
  }
  const dt = Math.min(8 * 3600, Math.max(0, now - (S.lastIncome || now)) / 1000);
  S.lastIncome = now;
  for (const k of RES_KEYS) if (b.income[k]) S.res[k] = Math.max(S.res[k], Math.min(cap, S.res[k] + b.income[k] * dt));
  while (S.queue.length && now >= S.queue[0].end) { const q = S.queue.shift(); S.crew[q.u] = (S.crew[q.u] || 0) + 1; }
  if (S.research && now >= S.research.end) { S.levels[S.research.u] = S.research.to; notes.push(U[S.research.u].name + ' reached level ' + S.research.to + '!'); S.research = null; }
  if (S.champ && now >= S.champ.end) { S.heroes.push(S.champ.id); notes.push(HEROES[S.champ.id].name + ' joined your champions!'); S.champ = null; }
  const doneAt = [];
  for (const k in S.barr) {
    const b = S.barr[k];
    if (b.up && now >= b.up.end) { b.lv = b.up.to; delete b.up; notes.push(b.lv > 1 ? `Barracks are now level ${b.lv}` : 'Barracks are built. Train crew right at your outpost!'); }
    let made = 0;
    while (b.q.length && now >= b.q[0].end) { const g = S.garrison[k] || (S.garrison[k] = {}), q = b.q.shift(); g[q.u] = (g[q.u] || 0) + 1; made++; }
    if (made && !b.q.length) doneAt.push(k);
  }
  if (doneAt.length) notes.push(doneAt.length > 1 ? `Training done at ${doneAt.length} outposts. Their barracks are free.` : 'Training done at an outpost. Its barracks are free.');
  marchTick(now, notes); spillTick(now); huntTick(now, notes);
  // the army eats, a little at a time
  if (S.eatAt) { const h = Math.min(8, Math.max(0, now - S.eatAt) / 3600e3), need = eatRate() * h; S.fedBy = Math.min(need, fed); S.res.snacks = Math.max(0, S.res.snacks - Math.max(0, need - fed)); }
  S.eatAt = now;
  const beforeRaids = syncYardSize();
  if (inVoid()) notes.push(...restoreGardens(S, getWorld(), S.world.owned, now, S.world.R));
  else if (S.maps.void && S.maps.void.world && gardenChecked !== S.maps.void.world.seed) {
    // Backfill seals for old saves that start on the home Sprawl. Parked worlds do not change.
    const w = S.maps.void.world; notes.push(...restoreGardens(S, makeWorld(w.seed, w.R), w.owned, now, w.R)); gardenChecked = w.seed;
  }
  if (npcTick) for (const n of npcTick(now)) notes.push(n);
  if (mapHook) for (const n of mapHook(now)) notes.push(n);
  for (const h of tickHooks) for (const n of h(now)) notes.push(n);
  const expanded = syncYardSize() || beforeRaids;
  if (expanded) notes.push(`Your Yard grew to ${expanded} × ${expanded} tiles! More room to build.`);
  if (!npcTick && now >= S.nextRetake) {
    S.nextRetake = now + 10 * 60e3;
    const roll = retakeRoll(getWorld(), S.world.owned, hash(S.world.seed, now / 60e3 | 0), now);
    if (roll) {
      const k = roll.tile.q + ',' + roll.tile.r, where = roll.tile.type === 'outpost' ? 'outpost' : 'hex';
      if (roll.lost) { loseLand(k); report({ kind: 'lost', k, where, foe: 'Ducks', note: 'Raid it again to win it back.' }); }
      else report({ kind: 'held', k, where, foe: 'Ducks', note: roll.strong ? 'Your Stronghold held them off.' : 'They gave up and went home.' });
    }
  }
  const tier = syncVoidTier();
  if (tier > lastTier) notes.push(`Void technology unlocked! Rage Hall can reach level ${tier}.`);
  return notes;
}

// ---- reports: battles and marches, written up so you can read them ----
export function report(r) {
  r.id = S.repN = (S.repN || 0) + 1; r.at = r.at || Date.now(); r.void = inVoid() ? 1 : 0;
  S.reports.unshift(r); if (S.reports.length > 30) S.reports.length = 30;
  return r;
}
export const unread = () => S.reports.filter(r => !r.read).length;
// ---- Collect all: ready once an hour, or after every 5 hexes you take ----
export const COLLECT_MS = 3600e3, COLLECT_TAKES = 5;
const prodBufs = () => S.yard.filter(e => B[e.t].kind === 'prod' && !e.fresh && (e.buf || 0) >= 1);
export const collectReady = () => S.tut >= 99 && (Date.now() - (S.collectAt || 0) >= COLLECT_MS || (S.takes || 0) >= COLLECT_TAKES) && prodBufs().length > 0;
export function collectAll() {
  const got = {};
  for (const e of prodBufs()) { const n = collect(e); if (n) got[B[e.t].res] = (got[B[e.t].res] || 0) + n; }
  if (Object.keys(got).length) { S.collectAt = Date.now(); S.takes = 0; persist(); }
  return got;
}

export function collect(e) {
  const d = B[e.t];
  if (d.kind !== 'prod' || (e.buf || 0) < 1) return 0;
  if (d.res === 'glimmer') { if (!S.glim) return 0; const n = Math.floor(e.buf); S.glim.n += n; e.buf -= n; return n; }
  const got = gain({ [d.res]: Math.floor(e.buf) })[d.res] || 0;
  e.buf -= got;
  return got;
}
