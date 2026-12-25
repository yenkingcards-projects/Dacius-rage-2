// Holiday events: when they run, the reward pass, the merchant's stock and your progress. Data and rules, no drawing.
// Nothing has to be switched on or off: an event opens and closes by the date on the player's device, every year.
// Test any date with ?debug&holiday=christmas (forces it on) or ?debug&holiday=off.
//
// HOLIDAYS[id]: name, icon, from/to [month, day] (both days included; may run over New Year), colours,
//   xp and cash (what you earn), pass (one reward per tier), shop (what the merchant sells), lines (what he mutters),
//   lair (the five rooms, see siegesim.js LAIR for the bosses).
// Rewards: { cash: n } { gold: n } { crate: share of your storage, of each resource } { relic: id } { suit: id }
// Cash and relics and suits are yours for good. The pass starts over each year.
// The rest of an event is tagged with its id: boons (holidayboons.js), relics (relics.js `holiday`), suits (holidayart.js).
// Duckmas is written out below. The other eleven months are data in events.js and are turned into the same shape here.
import { S, persist, capOf, gainReward, addRelic, hallLv } from './save.js';
import { RELIC_MAX } from './relics.js';
import { EV } from './events.js';

export const HOLIDAYS = {
  christmas: {
    name: 'Merry Duckmas', short: 'Duckmas', icon: 'xtree', from: [12, 10], to: [12, 31], col: '#e03c32', col2: '#2c9a4a',
    xp: { name: 'Cheer', icon: 'cheer' }, cash: { name: 'Candy Canes', icon: 'candy' }, lair: 'Christmas Lair',
    merchant: 'Zhür, Agent of the North', face: 'zhur', won: 'Merry Duckmas!',
    hi: [['m', 'You have found my cart. Or my cart has found you. I am Zhür, Agent of the North.'], ['q', 'He is harmless, Rager. Mostly. Every fight, hex and daily job pays Cheer until the 31st.'], ['m', 'Bring me Candy Canes. The portal leads to the Christmas Lair. Do not lick the portal.']],
    goals: [['win', 10, 'Deck the halls: win 10 fights'], ['claim', 6, 'Spread the cheer: claim 6 hexes'], ['room', 5, 'Raid the Christmas Lair: win 5 rooms'], ['job', 8, 'Wrap the presents: finish 8 daily jobs']],
    pass: [
      { cash: 25 }, { gold: 5 }, { relic: 'snowcannon' }, { crate: .2 }, { suit: 'santa' },
      { cash: 40 }, { crate: .25 }, { relic: 'gingerfists' }, { gold: 8 }, { cash: 60 },
      { crate: .3 }, { relic: 'ornaments' }, { gold: 10 }, { cash: 60 }, { suit: 'elf' },
      { crate: .4 }, { relic: 'jinglebell' }, { gold: 15 }, { cash: 100 }, { relic: 'candycane' },
    ],
    shop: [
      { id: 's_santa', suit: 'santa', cost: 120 }, { id: 's_elf', suit: 'elf', cost: 90 },
      { id: 'r_snowcannon', relic: 'snowcannon', cost: 70 }, { id: 'r_gingerfists', relic: 'gingerfists', cost: 60 }, { id: 'r_ornaments', relic: 'ornaments', cost: 70 },
      { id: 'r_jinglebell', relic: 'jinglebell', cost: 70 }, { id: 'r_candycane', relic: 'candycane', cost: 110 },
      { id: 'd_xtree', deco: 'd_xtree', cost: 50 }, { id: 'g_gold', gold: 5, cost: 25 }, { id: 'g_crate', crate: .2, cost: 25 },
    ],
    lines: [
      'I come from the North. Or the North comes from me. It is... unclear.',
      'My will is not my own. It belongs to the one who checks the list. Twice.',
      'Do not be alarmed by the tentacles. They are only cold.',
      'You have built a Yard. I have built a cart. We are not so different.',
      'He sees you when you are sleeping. I have asked him to stop.',
      'These gifts were not stolen from elves. Please do not ask the elves.',
      'I may leave at any moment. On the thirty-first, precisely.',
      'So much cheer. It burns. Would you like to buy a hat?',
      'There is a duck within every snowflake. Look closer. Closer. No.',
    ],
  },
};
// The other months: the same reward pass and wares for every event, filled in with its own relics, suits and decoration.
for (const [id, e] of Object.entries(EV)) {
  const [r0, r1, r2] = e.relics.map(r => r[0]), [s0, s1] = e.suits.map(x => x[0]), d = e.deco[0];
  HOLIDAYS[id] = { ...e, pass: [
    { cash: 25 }, { gold: 5 }, { relic: r0 }, { crate: .2 }, { suit: s0 },
    { cash: 40 }, { crate: .25 }, { relic: r1 }, { gold: 8 }, { cash: 60 },
    { crate: .3 }, { deco: d }, { gold: 10 }, { cash: 60 }, { suit: s1 },
    { crate: .4 }, { relic: r0 }, { gold: 15 }, { cash: 100 }, { relic: r2 },
  ], shop: [
    { id: 's_' + s0, suit: s0, cost: 120 }, { id: 's_' + s1, suit: s1, cost: 90 },
    { id: 'r_' + r0, relic: r0, cost: 60 }, { id: 'r_' + r1, relic: r1, cost: 70 }, { id: 'r_' + r2, relic: r2, cost: 110 },
    { id: d, deco: d, cost: 50 }, { id: 'g_gold', gold: 5, cost: 25 }, { id: 'g_crate', crate: .2, cost: 25 },
  ] };
}
// The calendar, January first.
export const YEAR = Object.keys(HOLIDAYS).sort((a, b) => HOLIDAYS[a].from[0] * 100 + HOLIDAYS[a].from[1] - HOLIDAYS[b].from[0] * 100 - HOLIDAYS[b].from[1]);
export const SUITS = { santa: { name: 'Santa Suit', desc: 'Red coat, white trim and the hat. Every champion wears it.' }, elf: { name: 'Elf Outfit', desc: 'Green tunic and a hat with a bell. Every champion wears it.' },
  captain: { name: 'Sky Captain', desc: 'Blue coat, gold buttons and a peaked cap. Every champion wears it.' },
  knight: { name: 'Yard Knight', desc: 'Silver armour and a red plume. Every champion wears it.' },
  royal: { name: 'Royal Rager', desc: 'A purple robe and a little gold crown. Every champion wears it.' },
  pirate: { name: 'Sea Dog outfit', desc: 'Striped shirt, a red sash and a captain\'s hat. Every champion wears it.' },
  astro: { name: 'Space Cadet suit', desc: 'A white space suit with a bubble helmet. Every champion wears it.' },
  chef: { name: 'Grill Master apron', desc: 'A white apron and a tall chef\'s hat. Every champion wears it.' },
  gilded: { name: 'Gilded Regalia', desc: 'Cloth of gold, an ermine collar, a ruby brooch and a tall jeweled crown. Every champion wears it.' },
  starlit: { name: 'Starlit Sovereign', desc: 'Midnight velvet with silver stars, a silver sash and a moonstone circlet. Every champion wears it.' } };
for (const e of Object.values(EV)) for (const [k, name, words] of e.suits) SUITS[k] = { name, desc: words + ' Every champion wears it.' };

// ---- the calendar ----
const DAY = 864e5, q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search), force = q.has('debug') ? q.get('holiday') : null;
// The season a date falls in: { on, y (the year it starts in), end }
export function season(id, now = new Date()) {
  const h = HOLIDAYS[id], at = (y, [m, d], plus = 0) => new Date(y, m - 1, d + plus).getTime(), t = now.getTime();
  const wrap = h.to[0] * 100 + h.to[1] < h.from[0] * 100 + h.from[1];
  for (const y of [now.getFullYear(), now.getFullYear() - 1]) {
    const a = at(y, h.from), b = at(y + (wrap ? 1 : 0), h.to, 1); // ends at midnight after the last day
    if (t >= a && t < b) return { on: !(force && force !== id && (force === 'off' || HOLIDAYS[force])), y, end: b }; // forcing one event switches the others off
  }
  return force === id ? { on: true, y: now.getFullYear(), end: t + 10 * DAY } : { on: false, y: now.getFullYear(), end: 0 };
}
export const holidayOn = id => !!HOLIDAYS[id] && season(id).on;
// The event that is on right now, or null. Cheap enough to ask every frame: the answer is kept for a second.
let seen = null, seenAt = -1e9;
export function activeHoliday() { const t = Date.now(); if (Math.abs(t - seenAt) > 1000) { seenAt = t; seen = (force && force !== 'off' && HOLIDAYS[force] ? force : Object.keys(HOLIDAYS).find(holidayOn)) || null; } return seen; }
export const daysLeft = id => Math.max(1, Math.ceil((season(id).end - Date.now()) / DAY));

// ---- progress ----
export const TIER_XP = i => 100 + 5 * i; // XP to finish tier i (0-based)
export function progress(id) {
  const s = season(id), p = S.hol[id] || (S.hol[id] = { y: s.y, xp: 0, cash: 0, got: 0, day: '', wins: 0, best: 0, run: null, g: {}, gg: 0 });
  if (s.on && p.y !== s.y) Object.assign(p, { y: s.y, xp: 0, got: 0, day: '', wins: 0, best: 0, run: null, seen: 0, g: {}, gg: 0 }); // a new year, a new pass (you keep your money and unlocks)
  if (!p.g) p.g = {};
  return p;
}
export function passLevel(id) { // tiers finished, and how far into the next one
  const n = HOLIDAYS[id].pass.length; let x = progress(id).xp, t = 0;
  while (t < n && x >= TIER_XP(t)) { x -= TIER_XP(t); t++; }
  return { tier: t, into: x, need: t < n ? TIER_XP(t) : 0, max: n };
}
export const unclaimed = id => Math.max(0, passLevel(id).tier - progress(id).got);

// ---- rewards ----
export const hasSuit = s => S.cos.suits ? S.cos.suits.includes(s) : false;
export const hasDeco = d => ((S.cos.orn || {})[d] || 0) > 0 || S.yard.some(e => e.t === d);
export const owned = r => r.suit ? hasSuit(r.suit) : r.relic ? (S.relics[r.relic] || 0) >= RELIC_MAX : r.deco ? hasDeco(r.deco) : false;
const SPARE = 60; // a suit you already bought pays this from the pass instead
// Hand over a reward. Returns what was really given; a relic comes with `found` for relicRow().
export function give(id, r) {
  if (r.suit && hasSuit(r.suit)) r = { cash: SPARE, spare: true };
  if (r.suit) S.cos.suits = [...(S.cos.suits || []), r.suit];
  if (r.deco) { S.cos.orn = S.cos.orn || {}; S.cos.orn[r.deco] = (S.cos.orn[r.deco] || 0) + 1; }
  if (r.relic) r = { ...r, found: addRelic(r.relic) };
  if (r.cash) progress(id).cash += r.cash;
  if (r.gold) S.gold += r.gold;
  if (r.crate) { const n = crateSize(r); gainReward({ planks: n, bolts: n, snacks: n }); r = { ...r, n }; } // a present may pile up past your storage
  return r;
}
export const TIER_RXP = 15; // every reward you claim is also worth Rage Rank points
export const crateSize = r => Math.round(capOf() * r.crate / 5) * 5;
export function claimAll(id) {
  const p = progress(id), out = [], t = passLevel(id).tier;
  while (p.got < t) out.push(give(id, HOLIDAYS[id].pass[p.got++]));
  if (out.length) { S.rxp = (S.rxp || 0) + TIER_RXP * out.length; persist(); } return out;
}
// Rewards nobody picked up before an event closed: handed over the next time you open your Yard.
export function lateClaims() {
  const out = []; for (const id in HOLIDAYS) if (S.hol[id] && !holidayOn(id) && unclaimed(id)) out.push(...claimAll(id)); return out;
}

// ---- the merchant ----
export function dealOfDay(id, now = new Date()) { const L = HOLIDAYS[id].shop; return L[(now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate()) % L.length].id; }
export const price = (id, it) => dealOfDay(id) === it.id ? Math.ceil(it.cost / 2) : it.cost; // one thing a day is half price
export function buy(id, it) {
  const p = progress(id), c = price(id, it); if (!holidayOn(id) || p.cash < c || owned(it)) return null;
  p.cash -= c; const r = give(id, it); persist(); return r;
}

// ---- earning: every kind of fight pays Cheer and Candy Canes while an event is on ----
// [Cheer, Candy] for a win. A loss pays about a third of the Cheer, if you put up a fight.
// claim: taking a hex on the Sprawl. job: finishing a daily job.
const PAY = { raid: [25, 5], defend: [20, 4], siege: [35, 7], show: [35, 7], bow: [15, 3], lair: [45, 12], claim: [12, 3], job: [30, 6] };
export const FIRST = [60, 10], CLEAR = [120, 40];
export function cheer(kind, win, o = {}) {
  const id = activeHoliday(); if (!id || (!win && !o.tried)) return null;
  const p = progress(id), was = passLevel(id).tier, day = new Date().toDateString(), first = p.day !== day; let [xp, cash] = PAY[kind];
  if (!win) { xp = Math.round(xp * .3); cash = 1; }
  if (o.clear) { xp += CLEAR[0]; cash += CLEAR[1]; }
  if (first) { xp += FIRST[0]; cash += FIRST[1]; p.day = day; }
  p.xp += xp; p.cash += cash; if (win) p.g[kind === 'claim' || kind === 'job' ? kind : 'win'] = (p.g[kind === 'claim' || kind === 'job' ? kind : 'win'] || 0) + 1; persist();
  return { id, xp, cash, first, up: passLevel(id).tier - was };
}

// ---- goals: four things to do this event, each with its own prize. Counted from the day you first play it each year ----
export const GOAL_PAY = [{ cash: 30, gold: 3 }, { cash: 40, gold: 4 }, { cash: 60, gold: 6 }, { cash: 100, gold: 10 }];
export function goals(id) {
  const p = progress(id);
  return (HOLIDAYS[id].goals || []).map(([k, n, words], i) => { const have = Math.min(n, p.g[k] || 0); return { i, k, n, words, have, done: have >= n, got: !!(p.gg >> i & 1), pay: GOAL_PAY[i] }; });
}
export const goalsDue = id => goals(id).filter(G => G.done && !G.got).length;
export function claimGoal(id, i) {
  const G = goals(id)[i]; if (!G || !G.done || G.got || !holidayOn(id)) return null;
  const p = progress(id); p.gg |= 1 << i; const out = [give(id, { cash: G.pay.cash }), give(id, { gold: G.pay.gold })]; persist(); return out;
}

// ---- the lair: five rooms in a row. Boons and flag damage come with you, and you have three candles (tries) ----
export const ROOMS = 5, CANDLES = 3;
export const lairLevel = (room, hall, wins) => Math.max(1, hall * 2 - 2) + room + wins * 2;
export function lairRun(id) { const p = progress(id); return p.run || (p.run = { room: 0, lit: CANDLES, lives: 0, boons: {} }); }
// Starting a room burns a candle, so closing the game can't undo a bad fight. Winning lights it again.
export function startRoom(id) { const r = lairRun(id); r.lit--; persist(); return r; }
export function endRoom(id, win, sg) {
  const p = progress(id), r = lairRun(id); let clear = false;
  if (win) { p.g.room = (p.g.room || 0) + 1; r.lit++; r.room++; r.boons = { ...sg.boons }; r.lives = Math.min(sg.maxLives, sg.lives + 4); p.best = Math.max(p.best, r.room); if (r.room >= ROOMS) { clear = true; p.wins++; p.run = null; } }
  else { r.lives = 0; if (r.lit <= 0) p.run = null; } // a fresh flag for the next try
  persist(); return { clear, over: !win && !p.run, lit: r.lit };
}
// Candles can all be out if the game was closed in the last try: that run is over.
export function checkRun(id) { const p = progress(id); if (p.run && p.run.lit <= 0) { p.run = null; persist(); } return lairRun(id); }
export const lairLv = (id, room) => lairLevel(room, hallLv(), progress(id).wins);
