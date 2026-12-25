// Void progression, rules only. All persistent changes are applied to the supplied save.
import { hash } from './rng.js';

export const ASCENSIONS = {
  vanguard: { name: 'Starbreaker', desc: 'Lead the charge. Stronger marches, fewer casualties and a harder-hitting champion.', perks: { atk: .10, loss: .08 }, hero: .07, signature: '+2 Power in Showdowns', tactic: { pow: 2 } },
  scout: { name: 'Rift Runner', desc: 'Find the short way. Faster marches and weaker enemy hexes; your leader is quicker to strike.', perks: { spd: .10, foe: .06 }, hero: .04, signature: '+1 move and +2 Speed in Showdowns', tactic: { mov: 1, spd: 2 } },
  guardian: { name: 'Garden Keeper', desc: 'Hold what you have. Stronger garrisons, safer retreats and a tougher champion.', perks: { hold: .12, safe: .10 }, hero: .06, signature: '+2 Guard in Showdowns', tactic: { def: 2 } },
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
export function expedition(s) {
  const stage = Math.max(1, Math.floor(Number(s.echo?.stage) || 1)), seed = (s.mapOn === 'void' ? s.world : s.maps?.void?.world)?.seed || s.world.seed;
  const rule = ECHO_RULES[(stage - 1) % ECHO_RULES.length];
  return { stage, rule, level: Math.min(30, 10 + Math.floor((stage - 1) / 2)), seed: hash(seed, 9137, stage) };
}
export function expeditionRewards(stage, stars = 1) {
  return { gold: Math.min(8, 2 + Math.floor((stage - 1) / 5)) + (stars === 3 ? 2 : 0), rxp: 40 + Math.min(160, 5 * stage), crate: .1 + Math.min(.15, .005 * stage), relic: stage % 5 === 0 };
}
// Claim only the current round. A lost / abandoned run pays nothing and retries the same deterministic layout.
export function finishExpedition(s, stage, stars) {
  if (!s.voidChamp || stage !== expedition(s).stage || !Number.isInteger(stars) || stars < 1 || stars > 3) return null;
  const r = expeditionRewards(stage, stars), e = s.echo || (s.echo = {});
  e.stage = stage + 1; e.stars = (e.stars || 0) + stars; e.best = Math.max(stage, e.best || 0);
  s.gold += r.gold; s.rxp = (s.rxp || 0) + r.rxp;
  return r;
}
