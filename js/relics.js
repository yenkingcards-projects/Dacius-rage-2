// Relics: lucky things you find out in the Sprawl. Display some and they change the whole game.
// No DOM and no save here: just data and the sums. The menu and the drops are in quests.js.
// fx: what one level adds. fam: wear three of a family and its set bonus switches on.
//   dmg rate range   your turrets (Yard and Hold the Line)        burn   hits also burn for this share of the damage
//   chill            every 8th shot freezes for this many seconds  prod planks bolts snacks   production
//   cap              storage        build train research march     that much less time
//   crew champ       health and damage      loot  raid and ambush loot
//   coins flag       Hold the Line: extra Rage Coins, extra flag health      quiver  arrows in archery   hunt  hunting loot
//   snow pop ring    Hold the Line: every 6th shot is a snowball, bonked ducks pop, ALL IN fills faster
// holiday: only comes from that event's pass and merchant, never from a random find. It works all year.
import { EV } from './events.js';
const pc = v => Math.round(v * 100) + '%';
export const FAMS = {
  music:  { name: 'The Band', col: '#e8402a', fx: { dmg: .15, rate: .1 }, desc: 'Turrets hit 15% harder and fire 10% faster' },
  grill:  { name: 'Cookout', col: '#e8a830', fx: { prod: .2, crew: .05 }, desc: '20% more of everything made, crew 5% stronger' },
  coffee: { name: 'Night Shift', col: '#8a5a32', fx: { build: .12, research: .12, train: .12 }, desc: 'Building, training and research 12% quicker' },
  road:   { name: 'Road Trip', col: '#3a8ae0', fx: { loot: .2, hunt: .2 }, desc: '20% more loot from raids, ambushes and hunts' },
  north:  { name: 'The North Pole', col: '#2c9a4a', holiday: 'christmas', fx: { dmg: .1, champ: .1 }, desc: 'Turrets hit 10% harder, champions 10% stronger' },
};
// rar 1 common, 2 rare, 3 epic
export const RELICS = {
  fuzz:    { name: 'Fuzz Pedal', fam: 'music', rar: 1, fx: { dmg: .05 }, desc: v => `Turrets deal ${pc(v.dmg)} more damage` },
  delay:   { name: 'Delay Pedal', fam: 'music', rar: 1, fx: { rate: .04 }, desc: v => `Turrets fire ${pc(v.rate)} faster` },
  wah:     { name: 'Wah Wah Pedal', fam: 'music', rar: 2, fx: { range: .04 }, desc: v => `Turrets reach ${pc(v.range)} farther` },
  pick:    { name: 'Lucky Guitar Pick', fam: 'music', rar: 2, fx: { champ: .06 }, desc: v => `Champions get ${pc(v.champ)} more health and damage` },
  vinyl:   { name: 'Cold Cuts Vinyl', fam: 'music', rar: 3, fx: { chill: .3 }, desc: v => `Every 8th turret shot freezes ducks for ${v.chill.toFixed(1)}s` },
  tongs:   { name: 'Golden Tongs', fam: 'grill', rar: 1, fx: { snacks: .08 }, desc: v => `${pc(v.snacks)} more Snacks` },
  skewer:  { name: 'Super Skewer', fam: 'grill', rar: 1, fx: { crew: .03 }, desc: v => `Crew get ${pc(v.crew)} more health and damage` },
  chips:   { name: 'Hickory Chips', fam: 'grill', rar: 1, fx: { planks: .08 }, desc: v => `${pc(v.planks)} more Planks` },
  pepper:  { name: 'Ghost Pepper Sauce', fam: 'grill', rar: 3, fx: { burn: .08 }, desc: v => `Turret hits burn for ${pc(v.burn)} extra damage` },
  cooler:  { name: 'Bottomless Cooler', fam: 'grill', rar: 2, fx: { cap: .06 }, desc: v => `Storage holds ${pc(v.cap)} more` },
  mug:     { name: 'Boss Mug', fam: 'coffee', rar: 1, fx: { train: .06 }, desc: v => `Crew train ${pc(v.train)} quicker` },
  thermos: { name: 'Night Shift Thermos', fam: 'coffee', rar: 1, fx: { build: .05 }, desc: v => `Builds finish ${pc(v.build)} quicker` },
  beans:   { name: 'Rocket Beans', fam: 'coffee', rar: 2, fx: { research: .07 }, desc: v => `Garage research is ${pc(v.research)} quicker` },
  grinder: { name: 'Hand Grinder', fam: 'coffee', rar: 1, fx: { bolts: .08 }, desc: v => `${pc(v.bolts)} more Bolts` },
  siphon:  { name: 'Perfect Pour', fam: 'coffee', rar: 3, fx: { coins: 25, flag: 1 }, desc: v => `Hold the Line: ${v.coins} more coins and ${v.flag} more flag health` },
  keys:    { name: 'Silver Sedan Keys', fam: 'road', rar: 2, fx: { march: .08 }, desc: v => `Troops march ${pc(v.march)} quicker` },
  dice:    { name: 'Fuzzy Dice', fam: 'road', rar: 1, fx: { loot: .05 }, desc: v => `${pc(v.loot)} more loot from raids and ambushes` },
  freshy:  { name: 'Pine Air Freshener', fam: 'road', rar: 1, fx: { hunt: .08 }, desc: v => `${pc(v.hunt)} more loot from hunts` },
  quiver:  { name: 'Roof Rack Quiver', fam: 'road', rar: 2, fx: { quiver: 1 }, desc: v => `${v.quiver} more arrow${v.quiver > 1 ? 's' : ''} in archery` },
  hubcap:  { name: 'Golden Hubcap', fam: 'road', rar: 3, fx: { prod: .05, loot: .04 }, desc: v => `${pc(v.prod)} more of everything, ${pc(v.loot)} more loot` },
  gingerfists: { name: 'Gingerbread Fists', fam: 'north', holiday: 'christmas', rar: 1, fx: { crew: .03, snacks: .04 }, desc: v => `Crew get ${pc(v.crew)} more health and damage, ${pc(v.snacks)} more Snacks` },
  snowcannon:  { name: 'Snowball Cannon', fam: 'north', holiday: 'christmas', rar: 2, fx: { snow: .4 }, desc: v => `Hold the Line: every 6th turret shot is a snowball that hits ${pc(v.snow)} harder and slows` },
  ornaments:   { name: 'Exploding Ornaments', fam: 'north', holiday: 'christmas', rar: 2, fx: { pop: .04 }, desc: v => `Hold the Line: bonked ducks pop and hurt ducks close by for ${pc(v.pop)} of their health` },
  jinglebell:  { name: 'Big Jingle Bell', fam: 'north', holiday: 'christmas', rar: 2, fx: { ring: .07 }, desc: v => `Hold the Line: ALL IN fills ${pc(v.ring)} faster` },
  candycane:   { name: 'Candy Cane Blade', fam: 'north', holiday: 'christmas', rar: 3, fx: { champ: .05, loot: .03 }, desc: v => `Champions get ${pc(v.champ)} more health and damage, ${pc(v.loot)} more loot` },
};
// The other months' relics and set bonuses come from events.js. Their words are made from what they do.
const WORDS = { dmg: v => `turrets deal ${pc(v)} more damage`, rate: v => `turrets fire ${pc(v)} faster`, range: v => `turrets reach ${pc(v)} farther`, burn: v => `turret hits burn for ${pc(v)} extra damage`,
  chill: v => `every 8th turret shot freezes ducks for ${v.toFixed(1)}s`, prod: v => `${pc(v)} more of everything made`, planks: v => `${pc(v)} more Planks`, bolts: v => `${pc(v)} more Bolts`, snacks: v => `${pc(v)} more Snacks`,
  cap: v => `storage holds ${pc(v)} more`, build: v => `builds finish ${pc(v)} quicker`, train: v => `crew train ${pc(v)} quicker`, research: v => `Garage research is ${pc(v)} quicker`, march: v => `troops march ${pc(v)} quicker`,
  crew: v => `crew get ${pc(v)} more health and damage`, champ: v => `champions get ${pc(v)} more health and damage`, loot: v => `${pc(v)} more loot from raids and ambushes`, hunt: v => `${pc(v)} more loot from hunts`,
  coins: v => `Hold the Line: ${Math.round(v)} more coins`, flag: v => `${Math.round(v)} more flag health`, quiver: v => `${Math.round(v)} more arrow${v > 1 ? 's' : ''} in archery` };
export const fxWords = v => { const t = Object.keys(v).map(k => WORDS[k](v[k])).join(', '); return t[0].toUpperCase() + t.slice(1); };
for (const [ev, e] of Object.entries(EV)) {
  FAMS['ev_' + ev] = { name: e.fam.name, col: e.col, holiday: ev, fx: e.fam.fx, desc: fxWords(e.fam.fx) };
  for (const [id, name, rar, fx] of e.relics) RELICS[id] = { name, fam: 'ev_' + ev, holiday: ev, rar, fx, desc: fxWords };
}
export const RELIC_ORDER = Object.keys(RELICS), RELIC_MAX = 5, SET = 3;
export const RAR = { 1: ['Common', '#8a7a68'], 2: ['Rare', '#3a7ae0'], 3: ['Epic', '#9a4ad0'] };
// How many you can display at once: 3, then one more at Hall 4, 6, 8 and 10.
export const relicSlots = hall => 3 + Math.max(0, Math.floor((hall - 2) / 2));
export const relicVals = (id, lv) => { const o = {}; for (const k in RELICS[id].fx) o[k] = RELICS[id].fx[k] * lv; return o; };
export const relicDesc = (id, lv) => RELICS[id].desc(relicVals(id, Math.max(1, lv)));
export const setOn = (on, fam) => on.filter(id => RELICS[id] && RELICS[id].fam === fam).length >= SET;
// Everything the displayed relics add up to. Every key is always there, so callers never check.
const NONE = { dmg: 0, rate: 0, range: 0, burn: 0, chill: 0, prod: 0, planks: 0, bolts: 0, snacks: 0, cap: 0, build: 0, train: 0, research: 0, march: 0, crew: 0, champ: 0, loot: 0, coins: 0, flag: 0, quiver: 0, hunt: 0, snow: 0, pop: 0, ring: 0 };
export function relicFx(have = {}, on = []) {
  const o = { ...NONE };
  for (const id of on) if (RELICS[id] && have[id]) { const v = relicVals(id, have[id]); for (const k in v) o[k] += v[k]; }
  for (const f in FAMS) if (setOn(on.filter(id => have[id]), f)) for (const k in FAMS[f].fx) o[k] += FAMS[f].fx[k];
  return o;
}
// Pick a random relic. luck 0 to 1 tilts it toward the rare ones. Maxed relics come up less often.
export function rollRelic(r, have = {}, luck = 0) {
  const w = RELIC_ORDER.map(id => RELICS[id].holiday ? 0 : [0, 60 * (1 - .6 * luck), 26 + 14 * luck, 8 + 18 * luck][RELICS[id].rar] * ((have[id] || 0) >= RELIC_MAX ? .15 : 1));
  let n = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if (w[i] && (n -= w[i]) <= 0) return RELIC_ORDER[i];
  return RELIC_ORDER[0];
}
