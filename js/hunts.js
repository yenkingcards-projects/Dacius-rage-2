// Hunting grounds: rules and numbers, no DOM and no save. Champions hunt on their own once you give them a ground.
// Each trip fills their bag; with their own pocket money they buy better gear by themselves.
// lodge: Hunting Lodge level that opens it. need: hunter rating for a fair trip. t: seconds a trip. pay: of each resource in res.
export const GROUNDS = [
  { name: 'Breadcrumb Meadow', lodge: 1, need: 1, t: 180, pay: 70, res: ['snacks'], relic: .04, foe: 'waddler' },
  { name: 'Whispering Reeds', lodge: 2, need: 4, t: 360, pay: 220, res: ['bolts', 'planks'], relic: .06, foe: 'gunner' },
  { name: 'Honk Hollow', lodge: 4, need: 9, t: 720, pay: 600, res: ['planks', 'bolts', 'snacks'], relic: .09, foe: 'honker' },
  { name: 'Foghorn Marsh', lodge: 6, need: 15, t: 1200, pay: 1600, res: ['planks', 'bolts', 'snacks'], relic: .13, foe: 'drake' },
  { name: 'Thunder Pond', lodge: 8, need: 22, t: 2100, pay: 4200, res: ['planks', 'bolts', 'snacks'], relic: .18, foe: 'tosser' },
  { name: 'The Golden Nest', lodge: 10, need: 30, t: 3600, pay: 9000, res: ['planks', 'bolts', 'snacks'], relic: .25, gold: 1, foe: 'knight' },
  // Appended so saved hunting-ground indices still point to the original locations.
  { name: 'The Upside-Down Orchard', lodge: 11, need: 36, t: 3600, pay: 13500, res: ['planks', 'snacks'], relic: .28, gold: 1, foe: 'tosser' },
  { name: 'Moonlit Crystal Hollow', lodge: 13, need: 43, t: 4200, pay: 20000, res: ['bolts', 'planks'], relic: .34, gold: 1, foe: 'drake' },
  { name: 'The Vanishing Nest', lodge: 15, need: 51, t: 4800, pay: 28000, res: ['planks', 'bolts', 'snacks'], relic: .42, gold: 1, foe: 'knight' },
];
export const BAG = 8;       // trips until the bag is full and they wait for you
export const GEAR_MAX = 15; // one gear level per Lodge level
export const GEAR_NAMES = ['Bare hands', 'Foam Mitts', 'Garden Gloves', 'Trash Lid Shield', 'Hockey Pads', 'Skate Armor', 'Grill Master Plate', 'Chrome Bumper Suit', 'Amp-Powered Suit', 'Starlight Armor', 'Suit of Pure Rage', 'Moonstone Plate', 'Gravity Boots', 'Crystal-Woven Armor', 'Starforge Suit', 'Crown of the Void'];
export const GEAR_PLUS = .05;           // health and damage per gear level, in every mode
export const gearCost = lv => 20 * lv * lv; // pocket coins for gear level lv
export const rating = (lv, gear) => lv + gear * 2;
export const odds = (g, rate) => Math.max(.15, Math.min(.97, .3 + .55 * rate / GROUNDS[g].need));
// One trip. r: random. A trip that goes badly still brings back a quarter.
export function trip(g, rate, r, plus = 0) {
  const G = GROUNDS[g], ok = r() < odds(g, rate), k = (ok ? 1 : .25) * (1 + plus) * (.85 + r() * .3), got = {};
  for (const res of G.res) got[res] = Math.round(G.pay * k);
  return { ok, got, coins: Math.round((5 + G.need * 3) * (ok ? 1 : .3)), xp: ok ? Math.round(4 + G.need * .9) : 2, gold: ok && G.gold ? G.gold : 0, relic: ok && r() < G.relic, luck: Math.min(1, g / 5) };
}
