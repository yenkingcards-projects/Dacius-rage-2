// Void progression, rules only. All persistent changes are applied to the supplied save.
import { hash } from './rng.js';

export const ASCENSIONS = {
  vanguard: { name: 'Starbreaker', desc: 'Lead the charge. Stronger marches, fewer casualties and a harder-hitting champion.', lore: 'The first one across holds the door for the others.', perks: { atk: .10, loss: .08 }, hero: .07, signature: '+2 Power in Showdowns', tactic: { pow: 2 } },
  scout: { name: 'Rift Runner', desc: 'Find the short way. Faster marches and weaker enemy hexes; your leader is quicker to strike.', lore: 'Measure the old road. Make a new turn when the old one ends.', perks: { spd: .10, foe: .06 }, hero: .04, signature: '+1 move and +2 Speed in Showdowns', tactic: { mov: 1, spd: 2 } },
  guardian: { name: 'Garden Keeper', desc: 'Hold what you have. Stronger garrisons, safer retreats and a tougher champion.', lore: 'A flag is a promise to the people who will come home.', perks: { hold: .12, safe: .10 }, hero: .06, signature: '+2 Guard in Showdowns', tactic: { def: 2 } },
};
export const ASC_LEVELS = [1, 8, 15];
export function ascensionRank(s) {
  if (!s.voidChamp || !s.heroes.includes(s.voidChamp)) return 0;
  const lv = s.hlv[s.voidChamp]?.lv || 1;
  return ASC_LEVELS.filter(n => lv >= n).length;
}
export function chooseAscension(s, id) {
  if (!ascensionRank(s) || (id !== null && !Object.hasOwn(ASCENSIONS, id))) return false;
  s.ascension = id; return true;
}
export function ascend(s) {
  const rank = ascensionRank(s), a = Object.hasOwn(ASCENSIONS, s.ascension) ? ASCENSIONS[s.ascension] : null;
  return rank && a ? { id: s.ascension, rank, ...a } : null;
}
export function ascensionHero(s, id) {
  const a = ascend(s);
  return a && s.voidChamp === id ? 1 + a.hero * a.rank : 1;
}
export function ascensionTactic(s, u) {
  const a = ascend(s);
  if (a && a.rank === 3 && u.hid === s.voidChamp) for (const [k, v] of Object.entries(a.tactic)) u[k] += v;
  return u;
}
export function ascensionPerk(s, original) {
  const a = ascend(s); if (!a) return original;
  const result = { ...original };
  for (const [k, bonus] of Object.entries(a.perks)) result[k] = Math.min(k === 'spd' ? .65 : k === 'loss' || k === 'safe' ? .75 : .8, (result[k] || 0) + bonus * a.rank);
  return result;
}

export const VOID_BOSSES = {
  'Sergeant Squall': { type: 'gunner', first: 'Covering fire', second: 'Boots on the march', desc: 'Squall holds his fort with a long-range attack. Wound him and he leaves cover, charging into the fight.', initial: { rng: [2, 3] }, phase: { rng: [1, 2], mobile: true, mov: 5, spd: 2, def: -2 } },
  'Madame Molt': { type: 'tosser', first: 'Feather guard', second: 'Feather flurry', desc: 'Molt starts behind feathers and a strong guard. At half health she sheds them, sends a healing feather to surviving guards and attacks faster.', initial: { def: 3 }, phase: { def: -4, spd: 3, healGuards: true } },
  'The Hollow Honker': { type: 'knight', first: 'Empty armor', second: 'Unmasked', desc: 'The armor has extra Guard. At half health its shell cracks; the Echo changes from Muscle to Trick. Adjust your attack type.', initial: { def: 2 }, phase: { def: -4, kind: 'trick', rng: [1, 2], mobile: true, mov: 4 } },
  'Overgoose Nox': { type: 'honker', first: 'Throne', second: 'Honk unleashed', desc: 'Nox rules from his throne, then leaves it at half health. His attack and speed rise, but his Guard drops.', initial: { def: 2, rng: [1, 2] }, phase: { pow: 2, spd: 3, def: -2, mobile: true, mov: 4, rng: [1, 2] } },
};

export const ECHO_RULES = [
  { id: 'quick', name: 'Quick Echoes', desc: 'Ducks move one extra tile and have +2 Speed.' },
  { id: 'armored', name: 'Armored Echoes', desc: 'Every duck has +2 Guard. Plan class matchups.' },
  { id: 'fog', name: 'Fog of Echoes', desc: 'Forts offer no healing or cover, and ducks have +2 Skill.' },
  { id: 'press', name: 'Echo Rush', desc: 'Every duck moves from the start. The fight must end in 13 turns.' },
];
// Each five-stage expedition realm ends with a familiar boss's distorted memory.
// Realms repeat, but seeded layouts, rules, and the player's selected route change.
export const ECHO_REALMS = [
  { id: 'garden', name: 'The Astral Gardens', desc: 'Luminous groves and scattered sanctuaries. Something in the roots remembers the wrong flowerpot.', col: '#75dcae', boss: 'Madame Molt' },
  { id: 'shard', name: 'The Shattered Causeway', desc: 'Ridges of floating stone split the approach into lanes. An unfinished bridge waits for the next plank.', col: '#dda0ff', boss: 'The Hollow Honker' },
  { id: 'mirror', name: 'The Mirror Basin', desc: 'Silver channels and narrow islands reflect the crew. Watch for the reflection that puts its hand down first.', col: '#79dffa', boss: 'Sergeant Squall' },
  { id: 'cinder', name: 'The Cinder Citadel', desc: 'Ember-lit ramparts shelter the Echo garrison. A chair is waiting by the window.', col: '#ffb184', boss: 'Overgoose Nox' },
];
export const ECHO_ATTUNEMENTS = {
  stride: { name: 'Rift Strider', cost: 4, desc: '+1 movement for every crew member during the first two turns.', lore: 'A way to take the next step, not an order to follow the old path.' },
  lantern: { name: 'Lantern of Memory', cost: 6, desc: 'Every third turn, surviving crew recover 15% of their maximum health.', lore: 'Light for somebody who may be looking for the way home.' },
  ward: { name: 'Mirror Ward', cost: 8, desc: 'Braced crew take 2 less damage from each hit.', lore: 'What we learned from holding the line beside somebody.' },
};
const count = n => Math.max(0, Math.floor(Number(n) || 0));
export function echoProgress(s) {
  const e = s.echo || {};
  const stage = Math.max(1, Math.min(Number.MAX_SAFE_INTEGER - 2, count(e.stage) || 1));
  const owned = Array.isArray(e.owned) ? [...new Set(e.owned.filter(id => Object.hasOwn(ECHO_ATTUNEMENTS, id)))] : [];
  // Old expedition saves migrate naturally, without losing stage, stars or prior clear totals.
  return { ...e, stage, stars: count(e.stars), best: count(e.best), shards: e.shards == null ? Math.floor((stage - 1) / 2) : count(e.shards),
    seals: e.seals == null ? Math.floor((stage - 1) / 5) : count(e.seals), fractures: count(e.fractures), owned,
    attune: owned.includes(e.attune) ? e.attune : null };
}
export function equipEcho(s, id) {
  if (!s.voidChamp || id !== null && !Object.hasOwn(ECHO_ATTUNEMENTS,id)) return false;
  const e = echoProgress(s);
  if (id && !e.owned.includes(id)) {
    const cost = ECHO_ATTUNEMENTS[id].cost;
    if (e.shards < cost) return false;
    e.shards -= cost; e.owned.push(id);
  }
  e.attune = id; s.echo = e; return true;
}
export function expedition(s, route = 'trail') {
  const stage = echoProgress(s).stage, seed = (s.mapOn === 'void' ? s.world : s.maps?.void?.world)?.seed || s.world.seed;
  const fractured = route === 'fracture', realmN = Math.floor((stage - 1) / 5), part = (stage - 1) % 5 + 1;
  const realm = ECHO_REALMS[realmN % ECHO_REALMS.length], rule = ECHO_RULES[(stage - 1) % ECHO_RULES.length];
  const extra = fractured ? ECHO_RULES[(stage + 1) % ECHO_RULES.length] : null;
  const boss = part === 5 ? realm.boss : null;
  const objective = boss ? { id: 'boss', title: "Warden’s Memory", desc: 'Break both phases of the Warden. Its followers do not need to be defeated.' }
    : part === 2 ? { id: 'anchor', title: 'Seal the Rift', hold: fractured ? 3 : 2, desc: 'Hold the glowing central anchor with a crew member and no adjacent duck for consecutive complete rounds, or defeat the whole enemy squad.' }
    : part === 3 ? { id: 'survive', title: 'Weather the Storm', rounds: fractured ? 7 : 6, desc: 'Survive the indicated number of rounds or defeat all ducks. Reinforcements arrive at rounds 3 and 5.' }
    : { id: 'rout', title: part === 4 ? 'Break the Vanguard' : 'First Contact', desc: 'Defeat the enemy squad.' };
  return { stage, route: fractured ? 'fracture' : 'trail', rule, extra, realm, realmN: realmN + 1, part, objective, boss,
    attune: echoProgress(s).attune, level: Math.min(30, 10 + Math.floor((stage - 1) / 2) + (fractured ? 2 : 0)), seed: hash(seed, 9137, stage, fractured ? 1 : 0) };
}
export function expeditionRewards(stage, stars = 1, route = 'trail') {
  const risk = route === 'fracture', warden = stage % 5 === 0;
  return { gold: Math.min(8, 2 + Math.floor((stage - 1) / 5)) + (stars === 3 ? 2 : 0) + (risk ? 3 : 0) + (warden ? 3 : 0),
    rxp: 40 + Math.min(160, 5 * stage) + (risk ? 45 : 0) + (warden ? 80 : 0),
    crate: .1 + Math.min(.15, .005 * stage) + (risk ? .1 : 0) + (warden ? .1 : 0),
    relic: warden, shards: 1 + (stars === 3 ? 1 : 0) + (risk ? 2 : 0) + (warden ? 1 : 0), seal: warden ? 1 : 0 };
}
// Claim only the current round: either route advances one step; never pay twice.
export function finishExpedition(s, stage, stars, route = 'trail') {
  if (!s.voidChamp || stage !== expedition(s).stage || !Number.isInteger(stars) || stars < 1 || stars > 3 || !['trail', 'fracture'].includes(route)) return null;
  const r = expeditionRewards(stage, stars, route), e = echoProgress(s);
  e.stage = stage + 1; e.stars += stars; e.best = Math.max(stage, e.best);
  e.shards += r.shards; e.seals += r.seal; if (route === 'fracture') e.fractures++;
  s.echo = e; s.gold += r.gold; s.rxp = (s.rxp || 0) + r.rxp;
  return r;
}
