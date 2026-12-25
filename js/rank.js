// Rage Rank, daily jobs and map rings: the long grind that every mode feeds.
// Rank points come from what you have already done (raids, land, lairs, hunts, upgrades...) plus S.rxp,
// which jobs and finished rings add. Older saves start at whatever rank their stats are worth.
import { S, persist, gainReward, capOf, findRelic, hallLv, getWorld, addTickHook } from './save.js';
import { WORLD_R, RES_KEYS, RES } from './data.js';
import { RELICS } from './relics.js';
import { makeWorld, hexDist } from './world.js';
import { hash } from './rng.js';
import { openSheet, toast, backgroundNotice, banner, burst, flyTo, haptic, fmt, $ } from './ui.js';
import { icon } from './art.js';
import { sfx } from './audio.js';
import { cheer as holCheer, activeHoliday, HOLIDAYS } from './holidays.js';

const st = () => S.stats;
// [stat, points each]
const PTS = [['raids', 10], ['wins', 15], ['stars', 3], ['defends', 15], ['cleared', 5], ['parties', 20], ['lairs', 150], ['sieges', 20], ['shows', 25], ['bow', 10], ['carts', 10], ['ups', 8], ['trained', .5], ['ducks', .1]];
export function rankPts() {
  let n = S.rxp || 0;
  for (const [k, w] of PTS) n += (st()[k] || 0) * w;
  n += (S.huntN || 0) * 3 + (hallLv() - 1) * 60 + ((S.story && S.story.ch) || 0) * 40 + (S.heroes.length - 1) * 50;
  return Math.floor(n);
}
// Points to go from rank r to r + 1, and the total needed to reach rank r.
export const stepPts = r => 80 + 40 * r;
export const needPts = r => 80 * (r - 1) + 20 * r * (r - 1);
export function rankOf(p = rankPts()) { let r = 1; while (p >= needPts(r + 1)) r++; return r; }
export const claimedRank = () => S.rank || 1;
export const rankDue = () => S.tut >= 99 ? Math.max(0, rankOf() - claimedRank()) : 0;

// What reaching each rank gives. Gifts are things you can only get here.
export const GIFTS = { 5: ['flag', 'sunset', 'Sunset orange Hall flag'], 10: ['suit', 'captain', 'Sky Captain suit'], 15: ['flag', 'night', 'Midnight Hall flag'], 20: ['suit', 'knight', 'Yard Knight suit'], 30: ['suit', 'royal', 'Royal Rager suit'], 40: ['flag', 'rage', 'Rage red-and-gold Hall flag'] };
export const PROD_STEP = .005, PROD_TOP = 51;
export function rankReward(r) {
  return { gold: 2 + Math.floor(r / 10) + (r % 10 === 0 ? 10 : 0), crate: r % 10 === 0 ? .3 : .12, relic: r % 5 === 0 ? .2 + Math.min(.5, r / 100) : null, prod: r <= PROD_TOP ? PROD_STEP : 0, gift: GIFTS[r] || null };
}
const giftOwned = ([kind, id]) => kind === 'suit' ? (S.cos.suits || []).includes(id) : (S.cos.owned || ['red']).includes(id);
function giveGift([kind, id]) {
  if (kind === 'suit') S.cos.suits = [...new Set([...(S.cos.suits || []), id])];
  else S.cos.owned = [...new Set([...(S.cos.owned || ['red']), id])];
}

// Pay out one bundle: { gold, crate (share of storage), relic (luck), rxp, prod }. Returns the words for it.
function payOut(r) {
  const out = [];
  if (r.gold) { S.gold += r.gold; out.push(`${r.gold} Golden Ducks`); }
  if (r.crate) { const c = Math.round(capOf() * r.crate), got = gainReward({ planks: c, bolts: c, snacks: c }); const n = RES_KEYS.reduce((a, k) => a + (got[k] || 0), 0); if (n) out.push(`a crate (${RES_KEYS.filter(k => got[k] > 0).map(k => fmt(got[k]) + ' ' + RES[k].name).join(', ')})`); }
  if (r.relic != null) { const f = findRelic(r.relic); out.push(f.gold ? `${f.gold} Golden Ducks from a relic you maxed` : `${RELICS[f.id].name} relic${f.fresh ? ' (new!)' : ' level ' + f.lv}`); }
  if (r.rxp) { S.rxp = (S.rxp || 0) + r.rxp; out.push(`${r.rxp} rank points`); }
  if (r.prod) { S.perm = S.perm || {}; S.perm.prod = (S.perm.prod || 0) + r.prod; }
  return out;
}
function cheer(n) {
  sfx('cheer'); setTimeout(() => sfx('coins'), 250); haptic(2);
  const el = $('#sheet .card'), b = (el || document.body).getBoundingClientRect();
  flyTo(b.left + b.width / 2, b.top + b.height / 2, 'gold', '#res-gold', Math.min(10, 3 + (n / 4 | 0)));
}
export function claimRanks(all = true) {
  const top = rankOf(); let r = claimedRank(), gold = 0; const lines = [];
  while (r < top) {
    r++; const w = rankReward(r); gold += w.gold;
    const got = payOut(w);
    if (w.gift && !giftOwned(w.gift)) { giveGift(w.gift); got.push(`<b>${w.gift[2]}</b>`); }
    lines.push(`<li><b>Rank ${r}:</b> ${got.join(', ')}</li>`);
    if (!all) break;
  }
  if (r === claimedRank()) return;
  S.rank = r; S.rankSeen = Math.max(S.rankSeen || 1, r); persist(); cheer(gold);
  banner(`${icon('star', 40)} Rage Rank ${r}!`);
  rankMenu(lines.join(''));
}

// ---- the rank road ----
function rewardWords(r, w = rankReward(r)) {
  const bits = [`${w.gold} ${icon('gold')}`, 'a crate'];
  if (w.relic != null) bits.push('a relic');
  if (w.gift) bits.push(`<b>${w.gift[2]}</b>`);
  return bits.join(' · ');
}
export function rankMenu(got = '') {
  const p = rankPts(), r = rankOf(p), c = claimedRank(), into = p - needPts(r), step = stepPts(r);
  const due = r - c, permP = Math.round(((S.perm && S.perm.prod) || 0) * 1000) / 10;
  const nextGift = Object.keys(GIFTS).map(Number).find(n => n > c);
  const road = [];
  for (let n = c + 1; n <= Math.max(r, c) + 5; n++) {
    const ready = n <= r, w = rankReward(n), big = !!w.gift || n % 10 === 0;
    road.push(`<div class="ucard ${ready ? 'claim' : ''} ${big ? 'bigrank' : ''}"><span class="rbadge">${n}</span><div><b>Rank ${n}</b><br><small>${rewardWords(n, w)}</small></div><div class="r">${ready ? icon('chest', 26) : n === r + 1 ? `<small>${fmt(step - into)} to go</small>` : icon('lock', 22)}</div></div>`);
  }
  openSheet('Rage Rank', `${got ? `<div class="ucard claim"><div><b>You got</b><ul class="got">${got}</ul></div></div>` : ''}
    <div class="rankhead"><span class="rbadge big">${r}</span><div><b>Rage Rank ${r}</b><div class="meter"><i style="width:${Math.min(100, into / step * 100)}%"></i></div><small>${fmt(into)} / ${fmt(step)} rank points to Rank ${r + 1}</small></div></div>
    <p class="sub">Everything you do earns rank points: raids, land, lairs, Showdowns, hunts, archery, upgrades and training. Daily jobs and finished map rings add more.</p>
    <p class="sub">${icon('up')} Ranks so far add <b>+${permP}%</b> to everything your Yard makes, for good.${nextGift ? ` Next special unlock: <b>${GIFTS[nextGift][2]}</b> at Rank ${nextGift}.` : ''}</p>
    <div class="list">${road.join('')}</div>`,
    due > 0 ? [{ label: due > 1 ? `Claim ${due} ranks` : `Claim Rank ${c + 1}`, cls: 'gold', fn: () => claimRanks(true) }] : [], { wide: true, hub: 'quest:rank', key: 'rank' });
}

// ---- daily jobs and the weekly chest ----
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const dayNum = (d = new Date()) => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5);
const weekKey = (d = new Date()) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
const s = k => () => st()[k] || 0;
// [id, words, value now, how many, can you do it yet]
export const JOBS = [
  ['raid', 'Raid 2 duck camps', s('raids'), 2, () => true],
  ['star', 'Win 12 ducks in raids', s('stars'), 12, () => true],
  ['bonk', 'Bonk 150 ducks', s('ducks'), 150, () => true],
  ['guard', 'Hold off a duck raid', s('defends'), 1, () => true],
  ['ups', 'Start 2 builds or upgrades', s('ups'), 2, () => true],
  ['train', 'Train 20 crew', s('trained'), 20, () => true],
  ['land', 'Claim 2 hexes on the Sprawl', s('wins'), 2, () => (st().wins || 0) > 0],
  ['clear', 'Clear 2 rocks, trees or bushes', s('cleared'), 2, () => S.yard.filter(e => ['rock', 'tree', 'bush', 'stump'].includes(e.t)).length >= 2],
  ['hunt', 'Bring back 3 hunting trips', () => S.huntN || 0, 3, () => (S.huntN || 0) > 0],
  ['bow', 'Win an archery contest or ambush', () => (st().bow || 0) + (st().carts || 0), 1, () => (st().bow || 0) + (st().carts || 0) > 0],
  ['show', 'Win a Showdown', s('shows'), 1, () => (st().shows || 0) > 0],
  ['siege', 'Hold the line at your land', s('sieges'), 1, () => (st().sieges || 0) > 0],
  ['party', 'Stop a war party or supply cart', s('parties'), 1, () => (st().parties || 0) > 0],
];
export const JOB_PAY = { rxp: 60, gold: 2, crate: .08 };
export const WEEK_NEED = 12, WEEK_PAY = { rxp: 400, gold: 15, crate: .3, relic: .4 };
export function pickJobs(n, ok = () => true) {
  const pool = JOBS.filter(j => ok(j)).map(j => j[0]), out = [];
  for (let i = 0; out.length < 3 && pool.length; i++) out.push(pool.splice((hash(n, 77, i) >>> 0) % pool.length, 1)[0]);
  return out;
}
const job = id => JOBS.find(j => j[0] === id);
// Today's jobs. A new day or week starts fresh; jobs you finished but did not claim are paid for you.
export function jobs() {
  const d = dayKey(), w = weekKey();
  let J = S.jobs;
  if (!J || J.day !== d) {
    if (J) for (const id of J.ids) if (!J.got[id] && jobLeft(J, id) <= 0) { payOut(JOB_PAY); J.got[id] = 1; if (J.wk === w) J.wn++; }
    const keep = J && J.wk === w ? { wk: w, wn: J.wn, wgot: J.wgot } : { wk: w, wn: 0, wgot: 0 };
    if (J && J.wk !== w && !J.wgot && J.wn >= WEEK_NEED) payOut(WEEK_PAY);
    const ids = pickJobs(dayNum(), j => j[4]());
    J = S.jobs = { day: d, ids, base: Object.fromEntries(ids.map(id => [id, job(id)[2]()])), got: {}, ...keep };
  }
  return J;
}
const jobLeft = (J, id) => { const j = job(id); return j ? j[3] - (j[2]() - (J.base[id] || 0)) : 1e9; };
export const jobsDue = () => { if (S.tut < 99) return 0; const J = jobs(); return J.ids.filter(id => !J.got[id] && jobLeft(J, id) <= 0).length + (!J.wgot && J.wn >= WEEK_NEED ? 1 : 0); };
export function jobsHtml() {
  const J = jobs();
  const rows = J.ids.map(id => {
    const j = job(id), left = Math.max(0, jobLeft(J, id)), done = j[3] - left, got = J.got[id], ok = !got && left <= 0;
    return `<div class="ucard ${got ? 'maxed' : ''} ${ok ? 'claim' : ''}"><div><b>${j[1]}</b><br><small>${got ? 'Done!' : `${fmt(done)} / ${fmt(j[3])}`}</small>${got ? '' : `<div class="meter"><i style="width:${Math.min(100, done / j[3] * 100)}%"></i></div>`}</div>
      <div class="r">${ok ? `<button class="mini gold" data-a="p:dk:job:${id}">Claim</button>` : got ? icon('rduck', 24) : `<small>${JOB_PAY.gold} ${icon('gold')}</small>`}</div></div>`;
  }).join('');
  const wok = !J.wgot && J.wn >= WEEK_NEED;
  return `<h4 class="c">Today's jobs</h4><p class="sub c">Each pays ${JOB_PAY.gold} ${icon('gold')}, ${JOB_PAY.rxp} rank points and a small crate. New jobs every day. Reward crates can exceed storage capacity.${(h => h ? ` During ${HOLIDAYS[h].name}, each also pays ${HOLIDAYS[h].xp.name} and ${HOLIDAYS[h].cash.name}.` : '')(activeHoliday())}</p><div class="list">${rows}
    <div class="ucard ${wok ? 'claim' : ''} ${J.wgot ? 'maxed' : ''}">${icon('chest', 36)}<div><b>Weekly chest</b><br><small>${J.wgot ? 'Opened. A new one starts on Monday.' : `Finish ${WEEK_NEED} jobs this week: ${Math.min(J.wn, WEEK_NEED)} / ${WEEK_NEED}`}</small>${J.wgot ? '' : `<div class="meter"><i style="width:${Math.min(100, J.wn / WEEK_NEED * 100)}%"></i></div>`}</div>
    <div class="r">${wok ? '<button class="mini gold" data-a="p:dk:week">Open</button>' : J.wgot ? icon('rduck', 24) : `<small>${WEEK_PAY.gold} ${icon('gold')} + relic</small>`}</div></div></div>`;
}
// Pay a finished job or the weekly chest. Returns what it paid (words), or null.
export function claimJob(id) {
  const J = jobs(); if (!J.ids.includes(id) || J.got[id] || jobLeft(J, id) > 0) return null;
  J.got[id] = 1; J.wn++;
  const got = payOut(JOB_PAY); holCheer('job', true); persist(); return got;
}
export function claimWeek() {
  const J = jobs(); if (J.wgot || J.wn < WEEK_NEED) return null;
  J.wgot = 1; const got = payOut(WEEK_PAY); persist(); return got;
}
// The same, with the cheering, for a tap in the Daily tab.
export function tapJob(id, btn) { const got = claimJob(id); if (!got) return; if (btn) burst(btn); cheer(JOB_PAY.gold); toast(`Job done: ${got.join(', ')}.`); }
export function tapWeek() { const got = claimWeek(); if (!got) return; cheer(WEEK_PAY.gold); banner(`${icon('chest', 40)} Weekly chest!`); setTimeout(() => backgroundNotice(`Inside: ${got.join(', ')}.`), 500); }

// ---- map rings: take every hex at one distance from home and that ring pays a chest and +1% production for good ----
export const RING_PROD = .01;
export const ringPay = d => ({ gold: 2 + Math.ceil(d / 2), crate: .2, rxp: 30 * d, prod: RING_PROD });
const ringCache = new Map();
// distance -> hexes you can claim at that distance
export function ringsOf(tiles, seed) {
  if (seed !== undefined && ringCache.has(seed)) return ringCache.get(seed);
  const m = new Map();
  for (const t of tiles.values()) { if (t.land === 'lake') continue; const d = hexDist(t.q, t.r); if (!d) continue; if (!m.has(d)) m.set(d, []); m.get(d).push(t.q + ',' + t.r); }
  if (seed !== undefined) ringCache.set(seed, m);
  return m;
}
export const fullRings = (rings, owned) => [...rings.keys()].filter(d => rings.get(d).every(k => owned[k])).sort((a, b) => a - b);
// How many hexes are left on the next ring you are working on.
export function nextRing(id = S.mapOn || 'home') {
  const w = S.world, rings = ringsOf(getWorld(), w.seed + ':' + (w.R || WORLD_R)), have = (S.rings[id] || []);
  for (const d of [...rings.keys()].sort((a, b) => a - b)) if (!have.includes(d)) return { d, left: rings.get(d).filter(k => !w.owned[k]).length, of: rings.get(d).length };
  return null;
}
function checkRings(id, tiles, w) {
  const have = S.rings[id] || (S.rings[id] = []), fresh = fullRings(ringsOf(tiles, w.seed + ':' + (w.R || WORLD_R)), w.owned).filter(d => !have.includes(d));
  if (!fresh.length) return [];
  let gold = 0;
  for (const d of fresh) { have.push(d); const p = ringPay(d); gold += p.gold; payOut(p); }
  persist();
  const where = id === 'void' ? 'the Void' : 'the Sprawl';
  return [fresh.length > 1 ? `You finished ${fresh.length} rings of ${where}! +${fresh.length}% production for good, ${gold} Golden Ducks and a crate each.` : `Ring ${fresh[0]} of ${where} is all yours! +1% production for good, ${gold} Golden Ducks and a crate.`];
}
let seenN = -1, seenMap = '', otherDone = false;
addTickHook(() => {
  if (S.tut < 99) return [];
  const notes = [];
  // the map you are not on: check once, so rings finished before this update still pay
  if (!otherDone) { otherDone = true; for (const id in S.maps) { const w = S.maps[id] && S.maps[id].world; if (w) notes.push(...checkRings(id, makeWorld(w.seed, w.R || WORLD_R), w)); } }
  const id = S.mapOn || 'home', n = Object.keys(S.world.owned).length;
  if (n !== seenN || id !== seenMap) { seenN = n; seenMap = id; notes.push(...checkRings(id, getWorld(), S.world)); }
  const r = rankOf();
  if (r > (S.rankSeen || 1)) { S.rankSeen = r; notes.push(`Rage Rank ${r}! Your rewards are waiting in Quests, under Rank.`); }
  return notes;
});
