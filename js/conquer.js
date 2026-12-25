// Taking land with troops (rules, no DOM). Crew posted on your land can march onto a hex next to it.
// When they get there they fight for it: their strength (times how surrounded the hex is) against the
// hex's. Win and they move in, so they can march on again from there. Lose and the rest walk back.
// Also: the black hole that opens once the whole first Sprawl is yours, and the Void behind it.
import { FOE, foeOf, MARCH, POSSUM_B, VOID_R, WORLD_R, LAIRS, U, AUTO_NEED, RES_KEYS } from './data.js';
import { S, getWorld, armyPower, armyRoom, walk, setAttackHook, setMapHook, gain, perk, swapMap, inVoid, HOME, sendMarch, report, findRelic, capOf, armyAt, attacksOn, addArmy, addTickHook } from './save.js';
import { key, unkey, surround, canRaid, hexDist } from './world.js';
import { rivalOf, flatUntil, claimed, possumAt, RIVALS, capitalOf, kingdomAura, fortUp } from './npc.js';
import { hash } from './rng.js';
import { makeCamp, lootTotal } from './camp.js';
import { cheer } from './holidays.js';
import { terrainGuard } from './gardens.js';

export function campFor(t) { return makeCamp(t.L, t.type === 'home' ? 'camp' : t.type, t.seed, t.res || 'planks'); }
// Hex as it plays right now: rival forts are a level tougher, flattened camps much weaker.
export function liveTile(t) {
  const k = key(t.q, t.r), rv = rivalOf(k), capital = !S.world.owned[k] && capitalOf(k);
  if (capital) return { ...t, L: Math.min(15, t.L + 3 + fortUp(k)), up: fortUp(k), type: 'stronghold', capital: capital.id, rival: rv >= 0 ? rv : RIVALS.findIndex(r => r.champ === capital.id), seed: hash(t.seed, 75) };
  if (rv >= 0) return { ...t, L: Math.min(15, t.L + 1 + Number(kingdomAura(k, rv)) + fortUp(k)), up: fortUp(k), type: t.type === 'camp' ? 'stronghold' : t.type, rival: rv, seed: hash(t.seed, 9 + rv) };
  if (flatUntil(k) > Date.now()) return { ...t, L: Math.max(1, t.L - 2), flat: true, seed: hash(t.seed, 3) };
  return t;
}
// How hard a hex fights back against a march.
export function foePower(t) {
  const lt = liveTile(t), pb = possumAt(key(t.q, t.r));
  let p = foeOf(lt.L) * (lt.type === 'stronghold' ? FOE.stronghold : lt.type === 'outpost' ? FOE.outpost : 1);
  if (pb) p *= 1 + POSSUM_B[pb].foe;
  return Math.max(1, Math.round(p * terrainGuard(t) * (1 - (perk().foe || 0))));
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
export const tileName = t => { const lt = liveTile(t); return lt.capital ? capitalOf(key(t.q, t.r)).name : lt.rival !== undefined ? RIVALS[lt.rival].short + ' fort' : t.type === 'outpost' ? 'outpost' : t.type === 'stronghold' ? 'Stronghold' : t.type === 'lair' ? t.name + '\'s lair' : 'duck camp'; };

// Everyone loses about the same share; rounding keeps whole crew.
function cut(units, f, tally) {
  const out = {}; let lost = 0;
  for (const u in units) { const n = units[u], gone = Math.min(n, Math.round(n * f)); if (n - gone > 0) out[u] = n - gone; lost += gone; if (tally && gone) tally[u] = (tally[u] || 0) + gone; }
  return { left: out, lost };
}
// The hex is yours. Possum buildings on it stay up, for you now.
export function claimHex(k) {
  const pb = possumAt(k);
  S.world.owned[k] = Date.now(); const reward = claimed(k); S.takes = (S.takes || 0) + 1;
  if (pb) S.pb[k] = pb;
  cheer('claim', true); // an event pays a little for every hex
  return reward;
}
// ---- auto attacks: a hex level goes on autopilot once you have beaten it (or tougher) by hand AUTO_NEED times ----
export const autoWins = L => { let n = 0; for (const l in S.lvWins || {}) if (+l >= L) n += S.lvWins[l]; return n; };
export const autoOK = t => autoWins(liveTile(t).L) >= AUTO_NEED;
export const winAt = L => { S.lvWins = S.lvWins || {}; S.lvWins[L] = (S.lvWins[L] || 0) + 1; };
// Saves from before this rule: every hex you already hold counts as one win at its level.
if (S.lvSeed) { const W = getWorld(); for (const k in S.world.owned) { const t = W.get(k); if (t && t.type !== 'home' && t.type !== 'lair') winAt(t.L); } delete S.lvSeed; }
// Marches that set out together (from several of your hexes) arrive together and fight as one.
function arrive(m0, now, notes) {
  const grp = m0.grp ? S.marches.filter(x => x.grp === m0.grp) : [];
  for (const x of grp) S.marches.splice(S.marches.indexOf(x), 1);
  const ms = [m0, ...grp], k = m0.to, W = getWorld(), t = W.get(k);
  const backOf = m => S.world.owned[m.from] ? m.from : HOME;
  const campaign = S.campaign?.active && S.campaign.ids?.includes(m0.id) ? S.campaign : null;
  if (!t || t.type === 'lair' || t.land === 'lake' || (campaign && (!marchable(k) || !autoOK(t)))) {
    for (const m of ms) walk(k, backOf(m), m.units);
    if (campaign) finishCampaign('stopped', 'This land now needs a raid by hand.', notes);
    return;
  }
  const all = ms.reduce((g, m) => { for (const u in m.units) g[u] = (g[u] || 0) + m.units[u]; return g; }, {});
  const name = tileName(t), a = atkPower(all, m0.from, k), f = foePower(t);
  let lost = 0; const gone = {}, base = { k, where: name, sent: all, lost: gone, mine: a.power, enemy: f, from: ms.length };
  if (a.power >= f) {
    const share = Math.min(MARCH.winLoss, MARCH.winLoss * f / a.power) * (1 - (perk().loss || 0)), pb = possumAt(k);
    const camp = liveTile(t), reward = claimHex(k); S.stats.wins++;
    const loot = lootTotal(campFor(camp)); for (const r in loot) loot[r] = Math.round(loot[r] * MARCH.loot);
    // everyone left moves in; if that is more than the hex holds, the extra spreads to your nearby land over the next hour
    const g = S.garrison[k] = {};
    for (const m of ms) { const c = cut(m.units, share, gone); lost += c.lost; for (const u in c.left) g[u] = (g[u] || 0) + c.left[u]; }
    if (!armyRoom(g)) delete S.garrison[k];
    report({ ...base, kind: 'win', loot: gain(loot), note: [pb ? `You got the possums' ${POSSUM_B[pb].name}.` : '', reward].filter(Boolean).join(' ') });
    if (campaign) {
      campaign.done++;
      if (campaign.done >= campaign.route.length) finishCampaign('complete', 'All campaign targets are yours!', notes);
      else {
        const reason = launchCampaignLeg(k, g, campaign);
        if (reason) finishCampaign('stopped', reason, notes);
      }
    }
  } else {
    for (const m of ms) { const c = cut(m.units, MARCH.loseLoss * (1 - (perk().safe || 0)), gone); lost += c.lost; walk(k, backOf(m), c.left); }
    report({ ...base, kind: 'loss', note: 'The rest are walking home.' });
    if (campaign) finishCampaign('stopped', 'Your crew was driven back; the survivors are returning.', notes);
  }
}
setAttackHook(arrive);
// March troops onto a hex. from: one of your places, or { place: units } to send from several at once
// (they leave together and all arrive when the slowest one does). Returns false if it can't go.
export function marchOn(from, to, units) {
  const t = getWorld().get(to);
  if (!marchable(to) || !autoOK(t)) return false;
  if (typeof from === 'string') return sendMarch(from, to, units, true);
  const n0 = S.marches.length;
  for (const f in from) sendMarch(f, to, from[f], true);
  const ms = S.marches.slice(n0); if (!ms.length) return false;
  const eta = Math.max(...ms.map(m => m.eta)), grp = ms.length > 1 ? 'g' + ms[0].id : null;
  for (const m of ms) { m.eta = eta; if (grp) m.grp = grp; }
  return true;
}

// ---- Void campaigns: plan a chain of adjacent targets and let the same survivors push on. ----
export const CAMPAIGN_MAX = 8;
export const campaignActive = () => !!S.campaign?.active;
export function campaignRouteError(route) {
  if (!Array.isArray(route) || !route.length || route.length > CAMPAIGN_MAX || new Set(route).size !== route.length) return 'Pick up to eight distinct hexes.';
  const W = getWorld();
  for (let i = 0; i < route.length; i++) {
    const k = route[i], t = W.get(k);
    if (!t || S.world.owned[k] || t.type === 'home') return 'Plan a route through land you do not own.';
    if (t.land === 'lake') return 'Ducks own the water. Pick another route.';
    if (i) {
      const a = unkey(route[i - 1]), b = unkey(k);
      if (hexDist(a[0] - b[0], a[1] - b[1]) !== 1) return 'Each target must touch the previous one.';
    }
    if (t.type === 'lair' && i !== route.length - 1) return 'A lair needs its own Showdown. End the route there.';
  }
  return '';
}
function finishCampaign(status, reason, notes = []) {
  const c = S.campaign;
  if (!c?.active) return;
  c.active = false; c.status = status; c.reason = reason; c.ids = [];
  notes.push(`Campaign ${status}: ${reason}`);
}
export function cancelCampaign() {
  if (!campaignActive()) return false;
  finishCampaign('cancelled', 'Current march continues, but there will be no more auto attacks.');
  return true;
}
// The only soldiers in the plan are those actually available at its starting point.
// A multi-origin starting march uses the ordinary grouped attack rule.
function campaignArmy(from, want) {
  const out = {};
  for (const [k, sel] of Object.entries(typeof from === 'string' ? { [from]: want } : from || {})) {
    if (!S.world.owned[k]) continue;
    const pool = armyAt(k), units = {};
    for (const [u, n] of Object.entries(sel || {})) if (U[u] && Number.isFinite(n)) { const m = Math.min(Math.floor(n), pool[u] || 0); if (m > 0) units[u] = m; }
    if (armyRoom(units)) out[k] = units;
  }
  return out;
}
function launchCampaignLeg(from, want, c) {
  const k = c.route[c.done], t = getWorld().get(k);
  if (!t || t.land === 'lake') return 'No land to claim on this route.';
  if (S.world.owned[k]) return 'Target already claimed. Start a fresh route from your land.';
  if (t.type === 'lair') return 'A boss lair needs a Showdown.';
  if (!marchable(k)) return 'The target is no longer next to your land.';
  if (!autoOK(t)) return `Level ${liveTile(t).L} must be mastered by hand first.`;
  if (attacksOn(k).length) return 'Another march is already heading to that target.';
  if (typeof from === 'string' && !S.world.owned[from]) return 'Your starting land was lost.';
  const group = campaignArmy(from, want), combined = Object.values(group).reduce((g, a) => addArmy(g, a), {});
  const origins = Object.keys(group);
  if (!armyRoom(combined)) return 'No crew left to send.';
  const a = atkPower(combined, origins[0], k), f = foePower(t);
  if (a.power < f) return `Next hex needs ${f} strength; your crew has ${a.power}. Reinforce before continuing.`;
  const before = S.marches.length;
  if (!marchOn(group, k)) return 'Unable to start this march.';
  c.ids = S.marches.slice(before).map(m => m.id);
  return '';
}
export function startCampaign(from, route, want) {
  if (!inVoid()) return { ok: false, reason: 'Campaigns unlock in the Void.' };
  if (campaignActive()) return { ok: false, reason: 'Finish or cancel your current campaign first.' };
  const error = campaignRouteError(route);
  if (error) return { ok: false, reason: error };
  const c = { active: true, status: 'marching', route: [...route], done: 0, ids: [] };
  const reason = launchCampaignLeg(from, want, c);
  if (reason) return { ok: false, reason };
  S.campaign = c;
  return { ok: true };
}
// If a target was claimed manually before our march got there, it arrives as ordinary reinforcements.
// Missing IDs can also come from old saves or lost land: never start a new unattended march.
addTickHook(() => {
  const notes = [];
  if (campaignActive() && !S.marches.some(m => S.campaign.ids?.includes(m.id)))
    finishCampaign('stopped', 'The current march has ended outside the campaign. Plan a new route.', notes);
  return notes;
});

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
  return ['A black hole tore open the sky over the Sprawl!'];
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
  riftChest();
  swapMap('void', () => ({ world: { seed: hash(S.world.seed, 7777), owned: { [HOME]: Date.now() }, R: VOID_R }, garrison: {}, marches: [], posts: {}, barr: {}, forts: {}, npc: null, pb: {} }));
  return true;
}
export const leaveVoid = () => swapMap('home');
// The two black hole rewards, each paid once (old saves get theirs the next time they see the scene).
// Opening it: the whole Sprawl is yours, so everything makes RIFT_PROD more for good.
export const RIFT_PROD = .1, RIFT_GOLD = 30;
export function riftOpen() {
  const r = S.rift || (S.rift = {}); if (r.open || !S.hole) return false;
  r.open = Date.now(); S.perm = S.perm || {}; S.perm.prod = (S.perm.prod || 0) + RIFT_PROD; return true;
}
// The first dive through: a chest of Golden Ducks, a relic and full stores.
export function riftChest() {
  const r = S.rift || (S.rift = {}); if (r.dive) return null;
  r.dive = Date.now(); S.gold += RIFT_GOLD; const relic = findRelic(.5), cap = capOf(); r.got = relic ? relic.id : null;
  for (const k of RES_KEYS) S.res[k] = Math.max(S.res[k], cap);
  return relic;
}
export const voidSize = () => Math.round(((3 * VOID_R * (VOID_R + 1) + 1) / (3 * WORLD_R * (WORLD_R + 1) + 1)) * 10) / 10;
