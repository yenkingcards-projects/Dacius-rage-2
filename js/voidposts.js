// A network of specialized Void outposts. Pure helpers, no DOM or save dependency.
// Adjacent specialized posts link, regardless of role (up to three links per post).
import { RES_KEYS, WORLD_R } from './data.js';
import { key, unkey, NB } from './world.js';
export const ROLE_NEED = 3;
export const ROLES = Object.freeze({
  resource: { name: 'Resource Hub', icon: 'planks', desc: 'Produces 7 of every resource per minute, plus 2 per link (before the Void multiplier).', cost: { planks: 1600, bolts: 1000, snacks: 600 } },
  research: { name: 'Research Station', icon: 'bolts', desc: 'Garage research 2% quicker, plus 1% per link. Total station bonus is capped at 20%.', cost: { planks: 1000, bolts: 1800, snacks: 600 } },
  military: { name: 'Military Base', icon: 'shield', desc: '+12 garrison room and +8 defense strength, plus 4 room and 3 strength per link.', cost: { planks: 1400, bolts: 900, snacks: 1300 } },
  scouting: { name: 'Watchtower', icon: 'tower', desc: 'See 4 hexes away; if linked to another specialized post, see 5.', cost: { planks: 1000, bolts: 700, snacks: 500 } },
});
export const validRole = (roles, owned, k) => owned[k] && Object.hasOwn(ROLES, roles?.[k]) ? roles[k] : null;
export function linksAt(roles, owned, k) {
  if (!validRole(roles, owned, k)) return 0;
  const [q, r] = unkey(k);
  return Math.min(3, NB.filter(([dq, dr]) => validRole(roles, owned, key(q + dq, r + dr))).length);
}
export function roleEffects(roles, owned, k) {
  const role = validRole(roles, owned, k), links = linksAt(roles, owned, k);
  return { role, links, room: role === 'military' ? 12 + 4 * links : 0,
    hold: role === 'military' ? 8 + 3 * links : 0,
    research: role === 'research' ? .02 + .01 * links : 0,
    sight: role === 'scouting' ? (links ? 5 : 4) : 0,
    income: role === 'resource' ? (7 + 2 * links) / 60 : 0 };
}
export function networkResearch(world, roles) {
  if (!world || (world.R || WORLD_R) <= WORLD_R) return 0;
  let quick = 0;
  for (const k in roles || {}) quick += roleEffects(roles, world.owned, k).research;
  return Math.min(.2, quick);
}
export function addRoleIncome(income, owned, roles) {
  for (const k in roles || {}) {
    const e = roleEffects(roles, owned, k);
    if (e.income) for (const r of RES_KEYS) income[r] += e.income;
  }
  return income;
}
