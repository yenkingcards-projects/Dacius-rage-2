// Taking land with troops (rules, no DOM). Crew posted on your land can march onto a hex next to it.
// When they get there they fight for it: their strength (times how surrounded the hex is) against the
// hex's. Win and they move in, so they can march on again from there. Lose and the rest walk back.
// Also: the black hole that opens once the whole first Sprawl is yours, and the Void behind it.
import { FOE, foeOf, MARCH, POSSUM_B, VOID_R, WORLD_R, LAIRS, U } from './data.js';
import { S, getWorld, armyPower, armyRoom, walk, garrisonCap, setAttackHook, setMapHook, gain, perk, swapMap, inVoid, HOME, sendMarch } from './save.js';
import { key, unkey, surround, canRaid } from './world.js';
import { rivalOf, flatUntil, claimed, possumAt, RIVALS } from './npc.js';
import { hash } from './rng.js';
import { makeCamp, lootTotal } from './camp.js';

export function campFor(t) { return makeCamp(t.L, t.type === 'home' ? 'camp' : t.type, t.seed, t.res || 'planks'); }
// Hex as it plays right now: rival forts are a level tougher, flattened camps much weaker.
export function liveTile(t) {
  const k = key(t.q, t.r), rv = rivalOf(k);
  if (rv >= 0) return { ...t, L: Math.min(15, t.L + 1), type: t.type === 'camp' ? 'stronghold' : t.type, rival: rv, seed: hash(t.seed, 9 + rv) };
  if (flatUntil(k) > Date.now()) return { ...t, L: Math.max(1, t.L - 2), flat: true, seed: hash(t.seed, 3) };
  return t;
}
// How hard a hex fights back against a march.
export function foePower(t) {
  const lt = liveTile(t), pb = possumAt(key(t.q, t.r));
  let p = foeOf(lt.L) * (lt.type === 'stronghold' ? FOE.stronghold : lt.type === 'outpost' ? FOE.outpost : 1);
  if (pb) p *= 1 + POSSUM_B[pb].foe;
  return Math.max(1, Math.round(p * (1 - (perk().foe || 0))));
}
// Your march's strength against a hex: crew strength, times surround, plus perks.
export function atkPower(units, from, to) {
  const W = getWorld(), [q, r] = unkey(to), sr = surround(W, S.world.owned, q, r), base = armyPower(units);
  const plus = (perk().atk || 0) + (S.pb[from] === 'tower' ? .2 : 0);
  return { base, sr, mul: sr.mul, plus, power: Math.round(base * sr.mul * (1 + plus)) };
}
// Can troops march on it? Lairs only fall to a Showdown.
export function marchable(k) {
  const W = getWorld(), t = W.get(k);
  return !!t && t.type !== 'lair' && t.type !== 'home' && canRaid(W, S.world.owned, t.q, t.r);
}
export const tileName = t => { const lt = liveTile(t); return lt.rival !== undefined ? RIVALS[lt.rival].short + ' fort' : t.type === 'outpost' ? 'outpost' : t.type === 'stronghold' ? 'Stronghold' : t.type === 'lair' ? t.name + '\'s lair' : 'duck camp'; };

// Everyone loses about the same share; rounding keeps whole crew.
function cut(units, f) {
  const out = {}; let lost = 0;
  for (const u in units) { const n = units[u], gone = Math.min(n, Math.round(n * f)); if (n - gone > 0) out[u] = n - gone; lost += gone; }
  return { left: out, lost };
}
// The hex is yours. Possum buildings on it stay up, for you now.
export function claimHex(k) {
  const pb = possumAt(k);
  S.world.owned[k] = Date.now(); claimed(k);
  if (pb) S.pb[k] = pb;
}
function arrive(m, now, notes) {
  const W = getWorld(), k = m.to, t = W.get(k), back = S.world.owned[m.from] ? m.from : HOME;
  if (!t || t.type === 'lair' || t.land === 'lake') return walk(k, back, m.units);
  const name = tileName(t), a = atkPower(m.units, m.from, k), f = foePower(t);
  if (a.power >= f) {
    const { left, lost } = cut(m.units, Math.min(MARCH.winLoss, MARCH.winLoss * f / a.power) * (1 - (perk().loss || 0)));
    const pb = possumAt(k);
    claimHex(k); S.stats.wins++;
    const loot = lootTotal(campFor(liveTile(t))); for (const r in loot) loot[r] = Math.round(loot[r] * MARCH.loot); gain(loot);
    // survivors move in, as many as there is room for; the rest walk home
    const stay = {}, home = {}; let room = garrisonCap(k);
    for (const u of Object.keys(left).sort((x, y) => U[y].house - U[x].house)) {
      const n = Math.min(left[u], Math.floor(room / U[u].house)); room -= n * U[u].house;
      if (n) stay[u] = n; if (left[u] - n) home[u] = left[u] - n;
    }
    if (armyRoom(stay)) S.garrison[k] = stay;
    walk(k, HOME, home);
    notes.push(`Your troops took a ${name}!${pb ? ` You got the possums' ${POSSUM_B[pb].name}.` : ''}${lost ? ` ${lost} bonked.` : ''}`);
  } else {
    const { left, lost } = cut(m.units, MARCH.loseLoss * (1 - (perk().safe || 0)));
    walk(k, back, left);
    notes.push(`Your troops got pushed back from a ${name}. They needed ${f} strength, they had ${a.power}.${lost ? ` ${lost} bonked.` : ''}`);
  }
}
setAttackHook(arrive);
// March troops from one of your places onto a hex. Returns false if it can't go.
export const marchOn = (from, to, units) => marchable(to) && sendMarch(from, to, units, true);

// ---- the black hole ----
let claimN = 0, claimSeed = null;
// Every hex that can be yours (ponds can't).
export function claimable() {
  if (claimSeed !== S.world.seed) { claimSeed = S.world.seed; claimN = 0; for (const t of getWorld().values()) if (t.land !== 'lake') claimN++; }
  return claimN;
}
export const cleared = () => Object.keys(S.world.owned).length;
// It opens once, the first time the whole first Sprawl is yours, and stays open.
function holeTick(now) {
  if (S.hole || inVoid() || cleared() < claimable()) return [];
  S.hole = now;
  return ['A black hole opened on the Sprawl! Tap it to see where it goes.'];
}
setMapHook(holeTick);
// Where it swirls: the Duck Emperor's old lair at the edge of the map.
export function holeHex() {
  for (const t of getWorld().values()) if (t.type === 'lair' && t.name === LAIRS[3]) return key(t.q, t.r);
  return HOME;
}
// Jump through. The first time, pick the champion who leads you there.
export function enterVoid(champ) {
  if (!S.hole) return false;
  if (!S.voidChamp) S.voidChamp = champ || 'dacius';
  swapMap('void', () => ({ world: { seed: hash(S.world.seed, 7777), owned: { [HOME]: Date.now() }, R: VOID_R }, garrison: {}, marches: [], posts: {}, barr: {}, forts: {}, npc: null, pb: {} }));
  return true;
}
export const leaveVoid = () => swapMap('home');
export const voidSize = () => Math.round(((3 * VOID_R * (VOID_R + 1) + 1) / (3 * WORLD_R * (WORLD_R + 1) + 1)) * 10) / 10;
