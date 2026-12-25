// Game data. Most tuning lives here. Every number is per level unless noted.
// Units: tiles (the Yard is GRID x GRID tiles), seconds.

export const GRID = 24;
export const RAID_TIME = 150;
export const POWER_CD = 20;
export const BUILDERS = 2;
export const PRE_VOID_MAX = 10, VOID_MAX = 15;
// Each unlock is permanent even when a rival takes back a hex.
export const VOID_TIER_GATES = { 11: 0, 12: .25, 13: .5, 14: .75, 15: .9 };
export const FREE_FINISH = 30; // timers with this many seconds or less left finish for free

export const RES = {
  planks: { name: 'Planks', color: '#d2914e' },
  bolts:  { name: 'Bolts',  color: '#a9bfd6' },
  snacks: { name: 'Snacks', color: '#f2b23a' },
};
export const RES_KEYS = ['planks', 'bolts', 'snacks'];

const sc = (lv, k) => 1 + k * (lv - 1);
const big = lv => lv * (1 + .5 * Math.max(0, lv - 6)); // levels 7 and up hold a lot more

// kind: core | prod | store | army | def | wall | boost | boss
// cost(lv) is the cost to reach level lv (lv 1 = build it). time in seconds.
// knee: the level where prices stop growing by `grow` and rise gently instead (6 if not set).
// limit[h-1]: how many you may own at Rage Hall level h.
export const B = {
  hall:     { name: 'Rage Hall', kind: 'core', size: 4, max: VOID_MAX, late: [1, 1.2, 2.1, 3.1, 5], hp: lv => 1500 * sc(lv, .45), base: { planks: 400, bolts: 300 }, grow: 2.3, t: 12,
              def: { range: 6, rate: .5, dmg: lv => 9 * sc(lv, .45), air: 1, ground: 1, shot: 'bullet' },
              limit: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], desc: 'Your HQ. Its level caps every other building. Holds some of everything, and has a little roof gun that guards your own Yard.' },
  lumber:   { name: 'Lumber Yard', kind: 'prod', size: 2, max: VOID_MAX, hp: lv => 360 * sc(lv, .35), base: { planks: 60, bolts: 40 }, grow: 1.9, t: 4,
              res: 'planks', rate: lv => .5 * lv, buf: lv => 200 * big(lv), limit: [1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8], desc: 'Makes Planks. Tap it to collect.' },
  scrap:    { name: 'Scrap Shop', kind: 'prod', size: 2, max: VOID_MAX, hp: lv => 360 * sc(lv, .35), base: { planks: 80 }, grow: 1.9, t: 4,
              res: 'bolts', rate: lv => .38 * lv, buf: lv => 160 * big(lv), limit: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8], desc: 'Makes Bolts. Tap it to collect.' },
  bbq:      { name: 'BBQ Pit', kind: 'prod', size: 2, max: VOID_MAX, hp: lv => 360 * sc(lv, .35), base: { planks: 60, bolts: 30 }, grow: 1.9, t: 4,
              res: 'snacks', rate: lv => .5 * lv, buf: lv => 200 * big(lv), limit: [1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8], desc: 'Grills Snacks. Snacks pay for training your crew.' },
  shed:     { name: 'Storage Shed', kind: 'store', size: 2, max: VOID_MAX, hp: lv => 500 * sc(lv, .4), base: { planks: 120, bolts: 60 }, grow: 2, t: 5,
              cap: lv => 1500 * [0, 1, 2, 3, 4, 5, 6, 10, 14, 20, 28, 36, 46, 58, 72, 90][lv], limit: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8], desc: 'Holds more of every resource.' },
  lawn:     { name: 'Training Lawn', kind: 'army', size: 3, max: VOID_MAX, hp: lv => 500 * sc(lv, .4), base: { planks: 150, bolts: 100 }, grow: 2.1, t: 6,
              limit: [1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4], desc: 'Trains your crew. Higher levels unlock new crew and make everyone tougher; Void lawns train faster.' },
  bunk:     { name: 'Bunkhouse', kind: 'army', size: 3, max: VOID_MAX, hp: lv => 450 * sc(lv, .4), base: { planks: 120, bolts: 60 }, grow: 2, t: 5,
              room: lv => 12 * lv, limit: [1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7], desc: 'Room for more crew.' },
  garage:   { name: 'Gadget Garage', kind: 'army', size: 3, max: VOID_MAX, hp: lv => 600 * sc(lv, .4), base: { planks: 300, bolts: 350 }, grow: 2.6, t: 10, knee: 4,
              limit: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], desc: 'Upgrades your crew. Each level lets crew train one level higher. Level 10 works a third faster; Void research levels unlock with the Rage Hall.' },
  maptable: { name: 'Map Table', kind: 'army', size: 2, max: VOID_MAX, hp: lv => 400 * sc(lv, .4), base: { planks: 100, bolts: 100 }, grow: 3, t: 8, knee: 3,
              limit: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], desc: 'Opens the Sprawl. Each level adds +5% to land bonuses.' },
  gerald:   { name: 'Gerald Turret', kind: 'def', size: 2, max: VOID_MAX, hp: lv => 420 * sc(lv, .4), base: { planks: 100, bolts: 120 }, grow: 2, t: 5,
              def: { range: 5, rate: .25, dmg: lv => 6 * sc(lv, .45), air: 1, ground: 1, shot: 'bullet' },
              limit: [2, 2, 3, 4, 5, 6, 6, 7, 7, 8, 10, 11, 12, 13, 14], desc: 'A little minigun, named after the big one. Fast, hits air and ground.' },
  clap:     { name: 'Clap Cannon', kind: 'def', size: 2, max: VOID_MAX, hp: lv => 600 * sc(lv, .4), base: { planks: 150, bolts: 200 }, grow: 2, t: 6,
              def: { range: 6, rate: 2.2, dmg: lv => 42 * sc(lv, .45), splash: 1.4, stun: .5, air: 0, ground: 1, shot: 'clap' },
              limit: [0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5, 6, 6, 7, 8], desc: 'Claps a shockwave that hits a crowd and stuns. Ground only.' },
  laser:    { name: 'Laser Post', kind: 'def', size: 2, max: VOID_MAX, hp: lv => 500 * sc(lv, .4), base: { planks: 200, bolts: 260 }, grow: 2, t: 7,
              def: { range: 8, rate: 1.3, dmg: lv => 55 * sc(lv, .45), air: 1, ground: 1, shot: 'beam' },
              limit: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8], desc: 'Long range green beam. Burns from green to red.' },
  paint:    { name: 'Paint Sprayer', kind: 'def', size: 2, max: VOID_MAX, hp: lv => 460 * sc(lv, .4), base: { planks: 140, bolts: 120 }, grow: 2, t: 6,
              def: { range: 4.5, rate: .6, dmg: lv => 4 * sc(lv, .45), slow: .5, slowT: 1.6, air: 1, ground: 1, shot: 'paint' },
              limit: [0, 1, 1, 1, 2, 2, 3, 3, 3, 4, 5, 5, 6, 7, 8], desc: 'Sprays paint that slows everything it hits.' },
  fence:    { name: 'Fence', kind: 'wall', size: 1, max: VOID_MAX, hp: lv => 300 * sc(lv, .6), base: { planks: 20 }, grow: 2, t: 0,
              limit: [12, 20, 30, 40, 50, 60, 64, 68, 72, 80, 100, 115, 130, 150, 170], desc: 'Slows raiders down. Bruisers smash them fast.' },
  throne:   { name: 'Duck Throne', kind: 'boss', size: 4, max: 6, hp: lv => 4200 * sc(lv, .6), noBuild: 1,
              def: { range: 6.5, rate: 1.5, dmg: lv => 70 * sc(lv, .5), splash: 1.8, air: 1, ground: 1, shot: 'honk' },
              desc: 'A big honking throne. Knock it over to free the lair.' },
  // Things growing in your Yard. Clear them for room (and sometimes a Golden Duck).
  rock:     { name: 'Big Rock', kind: 'deco', size: 2, max: 1, hp: () => 1, noBuild: 1, clear: { snacks: 60 }, desc: 'A boulder. Your crew can roll it away.' },
  tree:     { name: 'Old Oak', kind: 'deco', size: 2, max: 1, hp: () => 1, noBuild: 1, clear: { snacks: 40 }, back: { planks: 120 }, desc: 'Chop it down for Planks.' },
  bush:     { name: 'Berry Bush', kind: 'deco', size: 1, max: 1, hp: () => 1, noBuild: 1, clear: { snacks: 15 }, back: { snacks: 30 }, desc: 'Full of berries. Clear it for a snack.' },
  stump:    { name: 'Stump', kind: 'deco', size: 1, max: 1, hp: () => 1, noBuild: 1, clear: { snacks: 20 }, desc: 'In the way. Dig it out.' },
  // New buildings go at the end: friend codes store a building as its place in this list.
  flak:     { name: 'Firework Rack', kind: 'def', size: 2, max: VOID_MAX, hp: lv => 480 * sc(lv, .4), base: { planks: 160, bolts: 180 }, grow: 2, t: 6,
              def: { range: 8, rate: 1.1, dmg: lv => 48 * sc(lv, .45), splash: 1.6, air: 1, ground: 0, shot: 'rocket' },
              limit: [0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 6, 7, 8], desc: 'Air defense. Rockets with a long reach that burst on a whole flock. Flyers only.' },
  // Boosters: everything in reach gets better. Boosters of the same kind don't stack; the best one counts.
  // boost: { prod | dmg | rate: lv => extra }. mend: share of health a second it gives buildings in reach during a duck raid.
  fountain: { name: 'Soda Fountain', kind: 'boost', size: 2, max: VOID_MAX, hp: lv => 420 * sc(lv, .4), base: { planks: 180, snacks: 160 }, grow: 2, t: 6,
              reach: 4.5, boost: { prod: lv => .1 + .03 * lv }, mend: lv => .004 + .001 * lv, limit: [0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6], desc: 'Free refills! Resource buildings in reach make more, and the fizz patches up buildings while ducks attack.' },
  amp:      { name: 'Amp Stack', kind: 'boost', size: 2, max: VOID_MAX, hp: lv => 520 * sc(lv, .4), base: { planks: 220, bolts: 260 }, grow: 2, t: 7,
              reach: 4.5, boost: { dmg: lv => .1 + .04 * lv }, limit: [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 6], desc: 'Turned up to eleven. Turrets in reach hit harder. Your best one also helps in Hold the Line.' },
  data:     { name: 'Data Center', kind: 'boost', size: 3, max: VOID_MAX, hp: lv => 700 * sc(lv, .4), base: { planks: 400, bolts: 700 }, grow: 2, t: 10,
              reach: 5, boost: { rate: lv => .08 + .03 * lv }, limit: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5], desc: 'Does the aiming math. Turrets in reach fire faster, and Gadget Garage research is quicker. Your best one also helps in Hold the Line.' },
  lodge:    { name: 'Hunting Lodge', kind: 'army', size: 2, max: VOID_MAX, hp: lv => 450 * sc(lv, .4), base: { planks: 160, snacks: 120 }, grow: 2, t: 6,
              limit: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], desc: 'Give each champion a hunting ground and they go out on their own, bring back loot and relics, and buy better gear. Higher levels open new grounds and better gear.' },
  // Yard decorations: bought with Golden Ducks in the Duck shop and placed anywhere. orn: the price. Ducks ignore them.
  statue:   { name: 'Hero Statue', kind: 'deco', orn: 60, size: 2, max: 1, hp: () => 1, noBuild: 1, desc: 'A stone champion in a gold crown on a stone base. Pure bragging rights.' },
  flowers:  { name: 'Flower Bed', kind: 'deco', orn: 12, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: 'Bright flowers in a wooden planter.' },
  lamp:     { name: 'Garden Lamp', kind: 'deco', orn: 18, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: 'A warm little lamp on an iron post.' },
  arch:     { name: 'Rage Arch', kind: 'deco', orn: 45, size: 2, max: 1, hp: () => 1, noBuild: 1, desc: 'Two stone posts under an arch of flowers. Walk through it like a champion.' },
  // one Yard decoration for each monthly event, from its reward pass or the merchant (drawn from its icon)
  d_xtree: { name: "Duckmas Tree", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "Lights, baubles and a gold star. Zhür says it is not suspicious. From Duckmas.", pic: 'xtree', ev: 'christmas' },
  d_cake: { name: "Giant Party Cake", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "Two candles, one for each beard. From Twobeard's Birthday Bash.", pic: 'tb_cake', ev: 'twobeard' },
  d_heart: { name: "Big Heart", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "A heart the size of a duck, on a little stand. From Love in the Air.", pic: 'lv_heart', ev: 'love' },
  d_pot: { name: "Pot of Gold", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "Full to the top. Nobody counts it twice. From The Luck of the Irish.", pic: 'ir_pot', ev: 'irish' },
  d_teacup: { name: "Giant Teacup", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "Big enough to sit in. Please do not. From The Queen's Birthday.", pic: 'qn_teacup', ev: 'queen' },
  d_ragecake: { name: "Rage Day Cake", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "It is on fire. That is how Dacius likes it. From Dacius Rage Birthday Extravaganza.", pic: 'rf_cake', ev: 'ragefest' },
  d_grill: { name: "Backyard Grill", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "Always lit. The smell brings the whole crew. From The Great Grill-Off.", pic: 'gr_grill', ev: 'grill' },
  d_rocket: { name: "Rocket Stand", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "Ready to launch. Any minute now. From The Starfire Festival.", pic: 'sf_rocket', ev: 'starfire' },
  d_ferris: { name: "Little Ferris Wheel", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "It turns. That is the whole trick. From The County Fair.", pic: 'mw_ferris', ev: 'midway' },
  d_apple: { name: "Giant Apple", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "For the teacher. A very big teacher. From Recess Rumble.", pic: 'rc_apple', ev: 'recess' },
  d_pumpkin: { name: "Jack-o'-Lantern", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "It smiles at the ducks. They do not smile back. From Spooky Season.", pic: 'hn_pumpkin', ev: 'haunt' },
  d_horn: { name: "Harvest Horn", kind: 'deco', orn: 40, size: 1, max: 1, hp: () => 1, noBuild: 1, desc: "A horn of plenty, always full. From The Great Gobble.", pic: 'gb_cornucopia', ev: 'gobble' },
  // The Treasury: ornate, one-of-a-kind decorations for big Golden Duck savers. lux: the order they show in the shop.
  lx_hoard: { name: 'Royal Treasure Hoard', kind: 'deco', orn: 120, lux: 1, size: 1, max: 1, hp: () => 1, noBuild: 1, head: 70, desc: 'An open chest spilling gold coins and gems, with a little crown on the pile.' },
  lx_clock: { name: 'Grand Clock Tower', kind: 'deco', orn: 150, lux: 2, size: 1, max: 1, hp: () => 1, noBuild: 1, head: 124, crop: 104, desc: 'Marble and gold, a clock on two faces and a blue bell roof with a ruby on top.' },
  lx_gazebo: { name: 'Crystal Gazebo', kind: 'deco', orn: 200, lux: 3, size: 2, max: 1, hp: () => 1, noBuild: 1, head: 110, crop: 76, desc: 'Six white columns under a glass dome with gold ribs, and a velvet bench inside.' },
  lx_fountain: { name: 'Gilded Duck Fountain', kind: 'deco', orn: 260, lux: 4, size: 2, max: 1, hp: () => 1, noBuild: 1, head: 110, crop: 76, desc: 'Three marble basins with gold rims. A crowned gold duck on top spouts water.' },
  lx_colossus: { name: 'Golden Duck Colossus', kind: 'deco', orn: 400, lux: 5, size: 2, max: 1, hp: () => 1, noBuild: 1, head: 124, crop: 92, desc: 'A giant gold duck in a red cape and jeweled crown, sceptre raised, on a marble plinth. The biggest flex in the Yard.' },
  lx_palace: { name: 'Sunspire Palace', kind: 'deco', orn: 2000, lux: 6, size: 3, max: 1, hp: () => 1, noBuild: 1, head: 130, crop: 120, desc: 'The crown jewel. A marble palace with three ruby-domed towers, a red carpet to its door and a golden dome under a blazing sun spire.' },
  // Opens late (js/gild.js keeps it out of the Shop until then). Makes Glimmer, which gilds buildings and crew.
  well:     { name: 'Glimmer Well', kind: 'prod', size: 2, max: VOID_MAX, late: [1, 1.35, 1.8, 2.4, 3.1], hp: lv => 620 * sc(lv, .4), base: { planks: 1500, bolts: 1500, snacks: 1200 }, grow: 1.6, t: 8, head: 104,
              res: 'glimmer', rate: lv => .004 * (1 + .25 * (lv - 1)), buf: lv => 120 + 30 * lv, limit: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3], desc: 'Draws up Glimmer from deep under the Void. Tap it to collect. Spend Glimmer to gild your buildings and crew.' },
};
export const DECO = ['rock', 'tree', 'bush', 'stump'];
export const ORNS = ['flowers', 'lamp', 'arch', 'statue'];
export const EV_DECO = Object.keys(B).filter(t => B[t].ev);
export const LUX = Object.keys(B).filter(t => B[t].lux).sort((a, b) => B[a].lux - B[b].lux);
export const BUILD_ORDER = ['lumber', 'scrap', 'bbq', 'shed', 'lawn', 'bunk', 'garage', 'maptable', 'gerald', 'clap', 'laser', 'paint', 'flak', 'fence', 'fountain', 'amp', 'data', 'lodge'];
export const SHOP_TABS = { res: { name: 'Resources', list: ['lumber', 'scrap', 'bbq', 'shed'] }, army: { name: 'Army', list: ['lawn', 'bunk', 'garage', 'maptable', 'lodge'] }, def: { name: 'Defense', list: ['gerald', 'clap', 'laser', 'paint', 'flak', 'fence'] }, boost: { name: 'Boosts', list: ['fountain', 'amp', 'data'] } };

export function cost(type, lv) {
  // The Void starts with a known level-10 economy; costs then climb steadily, not exponentially from level 1.
  if (lv > PRE_VOID_MAX) return Object.fromEntries(Object.entries(cost(type, PRE_VOID_MAX)).map(([k, n]) => [k, Math.round(n * Math.pow(type === 'hall' ? 1.26 : 1.24, lv - PRE_VOID_MAX) / 5) * 5]));
  const b = B[type], k0 = b.knee || 6, over = Math.max(0, lv - k0), m = Math.pow(b.grow, Math.min(lv, k0) - 1) * (b.late ? b.late[over] : Math.pow(1.55, over)), o = {};
  for (const k in b.base) o[k] = Math.round(b.base[k] * m / 5) * 5;
  return o;
}
// Void upgrades also expand a booster's physical coverage.
export const boostReach = (type, lv = 1) => (B[type].reach || 0) + (B[type].reach ? Math.max(0, lv - PRE_VOID_MAX) * .5 : 0);
export const yardTrainSpeed = lv => 1 + .12 * Math.max(0, lv - PRE_VOID_MAX);
// What the boosters in a layout do for building e: { prod, dmg, rate, mend }, each the best one in reach.
export function boostsFor(list, e) {
  const o = { prod: 0, dmg: 0, rate: 0, mend: 0 }, s = B[e.t].size / 2;
  for (const b of list) {
    const d = B[b.t]; if (d.kind !== 'boost' || b.fresh || b.dead || b === e) continue;
    const r = d.size / 2; if (Math.hypot(b.x + r - e.x - s, b.y + r - e.y - s) > boostReach(b.t, b.lv) + s) continue;
    for (const k in d.boost) o[k] = Math.max(o[k], d.boost[k](b.lv));
    if (d.mend) o.mend = Math.max(o.mend, d.mend(b.lv));
  }
  return o;
}
export const boostWorks = (b, t) => !!(B[b].boost.prod ? B[t].kind === 'prod' : B[t].def);
// How much your best Amp Stack and Data Center add in Hold the Line.
export const siegeAmp = lv => .02 * lv, siegeData = lv => .015 * lv;
export const buildTime = (type, lv) => Math.round(B[type].t * lv * lv);

// Crew. lawn: Training Lawn level that unlocks it. house: bunk space. time: seconds to train.
export const U = {
  hooper:  { name: 'Hooper', hp: 70, dmg: 9, rate: .7, range: .6, spd: 2.2, house: 1, cost: 20, time: 2, lawn: 1, desc: 'Quick hoop shoes. Cheap and fast.' },
  sniper:  { name: 'Cat Sniper', hp: 50, dmg: 16, rate: 1.1, range: 3.5, spd: 1.7, house: 2, cost: 45, time: 3, lawn: 1, desc: 'Shoots from far away. Fragile.' },
  skater:  { name: 'Skate Kid', hp: 90, dmg: 12, rate: .6, range: .6, spd: 3.1, house: 2, cost: 40, time: 3, lawn: 2, pref: 'res', resX: 2, desc: 'Zooms straight for loot buildings and hits them twice as hard.' },
  gearbot: { name: 'Gear Bot', hp: 60, dmg: 30, rate: 1, range: .7, spd: 2.6, house: 2, cost: 50, time: 4, lawn: 2, pref: 'wall', boom: 1.5, wall: 20, desc: 'Runs at the nearest fence and pops, blasting a hole for everyone else.' },
  bruiser: { name: 'Bruiser', hp: 420, dmg: 22, rate: 1.1, range: .6, spd: 1.2, house: 4, cost: 100, time: 6, lawn: 3, wall: 2, pref: 'def', desc: 'Big and tough. Walks straight at defenses and soaks up the hits.' },
  medic:   { name: 'Snack Medic', hp: 130, dmg: 0, heal: 26, rate: 1, range: 2.6, spd: 1.9, house: 3, cost: 70, time: 5, lawn: 3, desc: 'Follows the crew and tosses healing snacks. Does not attack.' },
  monarch: { name: 'Monarch', hp: 110, dmg: 14, rate: .9, range: 1.2, spd: 2, house: 3, cost: 85, time: 5, lawn: 4, fly: 1, desc: 'Butterfly flyer. Floats right over fences.' },
  balloon: { name: 'Balloon Lobber', hp: 85, dmg: 28, rate: 1.6, range: 3.3, splash: 1, spd: 1.5, house: 3, cost: 75, time: 5, lawn: 4, desc: 'Lobs water balloons over fences. Splashes a few buildings at once.' },
  tank:    { name: 'Trash Can Tank', hp: 1500, dmg: 40, rate: 1.5, range: .7, spd: .9, house: 8, cost: 220, time: 10, lawn: 5, wall: 3, pref: 'def', desc: 'A rolling trash can of pure stubborn. Huge health, goes for defenses.' },
  kite:    { name: 'Kite Bomber', hp: 230, dmg: 44, rate: 1.7, range: 1, splash: 1.2, spd: 1.6, house: 5, cost: 160, time: 8, lawn: 6, fly: 1, desc: 'Flies over everything and drops paint bombs that splash.' },
};
export const UNIT_ORDER = ['hooper', 'sniper', 'skater', 'gearbot', 'bruiser', 'medic', 'monarch', 'balloon', 'tank', 'kite'];
// Crew levels from the Gadget Garage. Level 1 is where everyone starts.
export const UNIT_MAX = VOID_MAX;
export const unitMul = lv => 1 + .2 * (Math.min(lv || 1, 5) - 1) + .1 * Math.max(0, Math.min(PRE_VOID_MAX, lv || 1) - 5) + .14 * Math.max(0, (lv || 1) - PRE_VOID_MAX);
export const researchCost = (type, lv) => ({ bolts: Math.round(U[type].house * 90 * lv * lv / 5) * 5, snacks: Math.round(U[type].cost * 3 * lv / 5) * 5 });
export const researchTime = lv => 25 * lv * lv;

// Ducks that raid your Yard.
export const DUCKS = {
  waddler: { name: 'Waddler', hp: 80, dmg: 10, rate: .8, range: .6, spd: 1.9, color: '#f4d35e' },
  honker:  { name: 'Honk Brute', hp: 380, dmg: 26, rate: 1.2, range: .7, spd: 1.1, wall: 4, color: '#e9e4d4', big: 1 },
  gunner:  { name: 'Goose Gunner', hp: 60, dmg: 18, rate: 1.2, range: 3.5, spd: 1.5, color: '#9aa0a8' },
  drake:   { name: 'Drake Drone', hp: 120, dmg: 14, rate: 1, range: 1.2, spd: 1.9, fly: 1, color: '#3aa06a' },
  tosser:  { name: 'Bread Tosser', hp: 90, dmg: 22, rate: 1.6, range: 3.2, splash: .9, spd: 1.4, color: '#d8c8a0' },
  knight:  { name: 'Duck Knight', hp: 600, dmg: 20, rate: 1.1, range: .7, spd: 1, armor: .5, wall: 3, color: '#c4ccd6', big: 1 },
};
export const DUCK_ORDER = ['waddler', 'gunner', 'honker', 'drake', 'tosser', 'knight'];

// Hero commanders: one per raid. power is used with the POWER button.
// look: how they are drawn, taken from each hero's Dacius Rage 1 look (armour, skin, hair style, beard, chest emblem, boots).
export const HEROES = {
  dacius:      { name: 'Dacius', color: '#e8402a', trim: '#e3a83a', hair: '#2a1610', range: 1, power: 'rage',   pname: 'RAGE',        pdesc: 'Crew deals 2x damage and moves 1.5x faster for 8s.', look: { a: '#b8241a', hi: '#ec4a36', skin: '#eba57c', hairStyle: 'short', stub: '#9a6a52', beard: 'stub', emblem: 'flame', boots: '#2a1a1c' } },
  twobeard:    { name: 'Twobeard', color: '#3a6ae0', trim: '#e3a83a', hair: '#5a3418', beard: 2, range: 1, power: 'clap', pname: 'CLAP',  pdesc: 'Stuns every defense near him for 4s.', look: { a: '#2a5ac8', hi: '#5a9aff', skin: '#eba57c', hairStyle: 'short', stub: '#b8401a', beard: 'two', emblem: 'gem', core: '#4ac8ff', boots: '#1a2a3a' } },
  wheresscuba: { name: 'Wheresscuba', color: '#2a2a30', trim: '#e8e8ee', hair: '#141414', range: 4, power: 'hack', pname: 'HACK',      pdesc: 'Shuts off the 3 strongest defenses for 6s.', look: { a: '#2a2a30', hi: '#5a5a66', skin: '#e8b88a', hairStyle: 'mullet', emblem: 'cat', boots: '#d8303a' } },
  barnold:     { name: 'Barnold', color: '#2a9a3a', trim: '#e8e8e8', hair: '#141010', range: 1.3, power: 'sweep', pname: 'LASER SWEEP', pdesc: 'Big laser hit on everything near him.', look: { a: '#2a8a3a', hi: '#4ac85a', skin: '#7a4a2a', hairStyle: 'buzz', emblem: 'eagle', boots: '#1a1a1a' } },
  thrillhouse: { name: 'Thrillhouse', color: '#a0a8b4', trim: '#5ad8ff', hair: '#5a3a20', range: 1, power: 'pals', pname: 'PALS',     pdesc: 'Four friendly pals join the fight.', look: { a: '#a0a8b4', hi: '#e0e6ee', skin: '#eba57c', hairStyle: 'bald', stub: '#8a6a52', beard: 'stub', emblem: 'gem', core: '#3ae07a', boots: '#3a3a44' } },
  bbear:       { name: 'BBear', color: '#3a6ab0', trim: '#ff8a1a', hair: '#f4d35e', wings: 1, range: 1, power: 'heal', pname: 'BUTTERFLIES', pdesc: 'Heals the whole crew and shields them for 4s.', look: { a: '#3a6ab0', hi: '#6a9ad8', skin: '#f0c09a', hairStyle: 'short', emblem: 'butterfly', smile: 1, paint: 1, boots: '#6a4a2a' } },
};
export const BADGES = ['🔥', '🦆', '⚡', '🏀', '🛡️', '👑', '🐻', '🎲', '🚀', '🌵'];
export const HERO_ORDER = ['dacius', 'twobeard', 'wheresscuba', 'barnold', 'thrillhouse', 'bbear'];
// What it takes to research each champion (one at a time, from the Champions button). Dacius is free.
export const CHAMPS = {
  twobeard:    { hall: 2, cost: { planks: 500, snacks: 400 }, t: 60 },
  wheresscuba: { hall: 2, cost: { bolts: 700, snacks: 400 }, t: 120 },
  barnold:     { hall: 3, cost: { planks: 1200, bolts: 1500 }, t: 300 },
  bbear:       { hall: 4, cost: { planks: 2200, snacks: 2600 }, t: 600 },
  thrillhouse: { hall: 5, cost: { planks: 3500, bolts: 3500, snacks: 3500 }, t: 1200 },
};
export const heroMul = lv => 1 + .04 * ((lv || 1) - 1); // champion levels (earned in Showdowns) help everywhere
export const HERO_STATS = { hp: 750, dmg: 28, rate: .8, spd: 1.8 };

// ---- land you hold ----
// Outpost levels are won in Hold the Line. Win a level on SKIP_NEED outposts and you can pay to skip it on the rest.
export const SKIP_NEED = 4;
export const POST_PAY = .25;    // extra income per outpost level
export const POST_PROD = .005;  // extra Yard production per outpost level, everywhere
export const skipCost = L => { const v = Math.round(200 * Math.pow(L, 1.3) / 5) * 5; return { planks: v, bolts: Math.round(v * .16) * 5, snacks: v }; };
// Barracks on an outpost: trains crew right there. need: outpost level for each barracks level. t: seconds to build.
export const BARR = { max: 3, need: [0, 3, 6], t: [20, 90, 240], room: 14, fast: lv => 1 + .3 * (lv - 1),
  cost: lv => ({ planks: Math.round(350 * Math.pow(2.3, lv - 1) / 5) * 5, bolts: Math.round(250 * Math.pow(2.3, lv - 1) / 5) * 5 }) };
// Defenses: from outpost level 10 you can put turrets on the land for good. They start every Hold the Line there and add to its strength.
export const FORT = { need: 10, max: 4, slots: pl => pl < 10 ? 0 : Math.min(6, 3 + Math.floor((pl - 10) / 5)), hold: 8, cost: (t, lv) => cost(t, 3 + lv) };
// Crew power against land by how surrounded it is (your hexes around it, out of 6). Health and damage both.
export const SURROUND = [1, 1, 1.15, 1.3, 1.5, 1.75, 2];

// World map
export const WORLD_R = 10;
// Clear every hex of the first Sprawl and a black hole opens to the Void: a Sprawl 3x the size.
export const VOID_R = 18;
// Strength a hex fights back with when your troops march on it (their level, then extras).
export const FOE = { base: 8, grow: 1.28, stronghold: 1.25, outpost: 1.1 };
export const foeOf = L => Math.round(FOE.base * Math.pow(FOE.grow, L - 1));
// What your troops lose when they take a hex (share of the march, at most) and when they get pushed back.
// Beat a hex level by hand this many times (that level or tougher) before troops can take it on their own.
export const AUTO_NEED = 4;
export const MARCH = { winLoss: .5, loseLoss: .6, loot: .35 };
// Your champion in the Void leads every march there. One perk each.
export const PERKS = {
  dacius:      { atk: .25, desc: 'Rage: your troops hit 25% harder.' },
  twobeard:    { spd: .3, desc: 'Marches are 30% faster.' },
  wheresscuba: { foe: .15, desc: 'Hacks their defenses: enemy hexes are 15% weaker.' },
  barnold:     { loss: .5, desc: 'Half the losses when you take a hex.' },
  thrillhouse: { hold: .3, desc: 'Your land holds 30% better against war parties.' },
  bbear:       { safe: .5, desc: 'Half the losses when a march gets pushed back.' },
};
// Possum buildings: possums put these up on their land. Take the hex and you keep it.
export const POSSUM_B = {
  heap:  { name: 'Trash Heap', desc: 'Pays a little of every resource.', foe: .2 },
  den:   { name: 'Hanging Den', desc: 'Room for 16 more crew here, and +10 strength.', foe: .4 },
  tower: { name: 'Tail Tower', desc: 'Marches from here hit 20% harder, and you see further.', foe: .25 },
  nap:   { name: 'Nap Hollow', desc: 'Your land around it plays dead: war parties have a harder time taking it.', foe: .3 },
};
export const POSSUM_ORDER = ['heap', 'den', 'tower', 'nap'];
export const TILE = {
  home:       { name: 'Your Yard' },
  camp:       { name: 'Duck Camp', desc: 'Raid it with 2+ ducks to claim the land.' },
  outpost:    { name: 'Resource Outpost', desc: 'Claim it and it sends you a steady stream of one resource.' },
  stronghold: { name: 'Stronghold', desc: 'Claim it and your land next to it is much harder for ducks to take back.' },
  lair:       { name: 'Boss Lair', desc: 'A duck boss and their guard. Bring your champions and beat them turn by turn. Big loot and Golden Ducks.' },
};
export const LAIRS = ['Sir Quacksalot', 'Baroness Featherfuss', 'Count Honkula', 'The Duck Emperor'];
// The Void's lair bosses, nearest first. Overgoose Nox, at the edge, gave the Duck Emperor his orders.
export const VOID_LAIRS = ['Sergeant Squall', 'Madame Molt', 'The Hollow Honker', 'Overgoose Nox'];
