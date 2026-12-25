// Golden Ducks: the daily streak, trophies, and the Golden Duck shop. Golden Ducks are earned in play only.
import { S, persist, gain, gainReward, capOf, builders, hallLv, collectReady, findRelic, ornLeft } from './save.js';
import { RES_KEYS, RES, B, ORNS, EV_DECO, LUX } from './data.js';
import './luxart.js';
import { RELICS } from './relics.js';
import { openSheet, closeSheet, toast, backgroundNotice, banner, burst, flyTo, $, haptic, fmt, time } from './ui.js';
import { icon, HALL_FLAG, buildingCard, heroCard, HOL } from './art.js';
import { sfx } from './audio.js';
import { storyMenu, chapter } from './story.js';
import { SUITS } from './holidays.js';
import { wearSuit } from './merchant.js';
import { awaySummary, reportsMenu } from './reports.js';
import { jobsHtml, tapJob, tapWeek } from './rank.js';
import { MGR_COST, hireMgr, mgrTick } from './upgrades.js';

const storyClaim = () => S.tut >= 99 && !!chapter() && chapter().done();

// ---- daily streak ----
// Day 1-7 of each week pays more each day, day 7 is the big one, and every full week adds +2 to every day (up to +10).
const BASE = [3, 4, 5, 6, 8, 10, 25];
export const dayReward = n => BASE[(n - 1) % 7] + Math.min(10, 2 * Math.floor((n - 1) / 7));
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const dayNum = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(new Date(y, m - 1, d).getTime() / 864e5); };
const st = () => S.daily || (S.daily = { n: 0, last: '', shield: 1, best: 0 });
export function today() {
  const d = st(), k = dayKey();
  if (d.last === k) return { claimed: true, n: d.n };
  if (!d.last) return { n: 1 };
  const gap = dayNum(k) - dayNum(d.last);
  if (gap < 1) return { claimed: true, n: d.n };
  if (gap === 1) return { n: d.n + 1 };
  if (gap === 2 && d.shield > 0) return { n: d.n + 1, saved: true };
  return { n: 1, broke: d.n > 1 ? d.n : 0 };
}
export const dailyDue = () => S.tut >= 99 && !today().claimed;
function claimDaily(btn) {
  const t = today(); if (t.claimed) return;
  const d = st(), r = dayReward(t.n), big = t.n % 7 === 0;
  d.n = t.n; d.last = dayKey(); d.best = Math.max(d.best || 0, d.n);
  if (t.saved) d.shield = 0;
  if (big) d.shield = 1;
  S.gold += r;
  let extra = '';
  if (big) { const c = Math.round(capOf() * .25), got = gainReward({ planks: c, bolts: c, snacks: c }); const parts = RES_KEYS.filter(k => got[k] > 0).map(k => fmt(got[k]) + ' ' + RES[k].name); extra = ' plus a crate of ' + parts.join(', '); }
  persist(); reward(btn, r);
  banner(`${icon('gold', 40)} +${r} Golden Ducks!`);
  if (big) setTimeout(() => backgroundNotice('Big day! You got' + extra + '.'), 600);
  setTimeout(() => ducksMenu('daily'), 700);
}
function reward(btn, n) {
  sfx('cheer'); setTimeout(() => sfx('coins'), 250); haptic(2);
  const r = (btn || $('#sheet .card') || document.body).getBoundingClientRect();
  if (btn) burst(btn);
  flyTo(r.left + r.width / 2, r.top + r.height / 2, 'gold', '#res-gold', Math.min(10, 3 + (n / 4 | 0)));
}
function dailyBody() {
  const t = today(), d = st(), n = t.claimed ? d.n : t.n, wk = Math.floor((n - 1) / 7), first = wk * 7 + 1;
  const tiles = [];
  for (let i = first; i < first + 7; i++) {
    const done = t.claimed ? i <= d.n : i < t.n, now = !t.claimed && i === t.n, big = i % 7 === 0;
    tiles.push(`<div class="dday ${done ? 'done' : ''} ${now ? 'now' : ''} ${big ? 'big' : ''}"><small>Day ${i}</small>${icon(big ? 'chest' : 'gold', big ? 40 : 28)}<b>${dayReward(i)}</b>${done ? '<i>✓</i>' : ''}</div>`);
  }
  let note;
  if (t.claimed) note = `Day ${d.n} done. Come back tomorrow for <b>${dayReward(d.n + 1)}</b> ${icon('gold')}.`;
  else if (t.broke) note = `You missed a couple of days, so your ${t.broke}-day streak started over. Day 1 again!`;
  else if (t.saved) note = `You missed yesterday, but your Streak Saver kept your streak going.`;
  else note = `Play every day for more Golden Ducks. Each full week adds <b>+2</b> to every day.`;
  const shield = (t.saved ? 0 : d.shield) > 0 ? `${icon('shield')} Streak Saver ready: miss one day and keep your streak.` : `${icon('shield')} Streak Saver used. Reach Day ${Math.ceil((n + 1) / 7) * 7} to get it back.`;
  return `<div class="dweek">${tiles.join('')}</div><p class="c">${note}</p><p class="sub c">${shield}</p>${S.tut >= 99 ? jobsHtml() : ''}`;
}

// ---- trophies ----
const TR = [
  ['raid', 'Raider', 'Raid duck camps', () => S.stats.raids, [1, 10, 50]],
  ['star', 'Duck Collector', 'Win ducks in raids', () => S.stats.stars, [10, 50, 150]],
  ['land', 'Land Grabber', 'Claim hexes on the Sprawl', () => S.stats.wins, [3, 10, 30]],
  ['bonk', 'Duck Bonker', 'Bonk ducks', () => S.stats.ducks, [100, 1000, 5000]],
  ['guard', 'Yard Guard', 'Hold off duck raids', () => S.stats.defends, [3, 15, 50]],
  ['clear', 'Groundskeeper', 'Clear rocks and trees', () => S.stats.cleared || 0, [5, 15, 30]],
  ['hall', 'Big Boss Hall', 'Upgrade your Rage Hall', () => hallLv(), [2, 5, 10]],
  ['lair', 'Lair Breaker', 'Beat Duck Throne lairs', () => S.stats.lairs || 0, [1, 3, 7]],
  ['ambush', 'Ambusher', 'Beat marching war parties', () => S.stats.parties || 0, [3, 15, 40]],
  ['streak', 'Daily Rager', 'Reach a daily streak', () => st().best || 0, [3, 7, 30]],
  ['post', 'Line Holder', 'Hold the line at your land', () => S.stats.sieges || 0, [1, 10, 30]],
  ['show', 'Tactician', 'Win Showdowns', () => S.stats.shows || 0, [1, 8, 25]],
  ['champ', 'Dream Team', 'Have champions on your side', () => S.heroes.length, [2, 4, 6]],
  ['story', 'Story Time', 'Finish story chapters', () => (S.story && S.story.ch) || 0, [2, 4, 7]],
  ['bow', 'Sharpshooter', 'Win archery contests and ambushes', () => (S.stats.bow || 0) + (S.stats.carts || 0), [1, 10, 40]],
  ['relic', 'Curator', 'Find different relics', () => Object.keys(S.relics).length, [3, 10, 20]],
  ['hunt', 'Happy Hunter', 'Send champions on hunting trips', () => S.huntN, [5, 100, 500]],
  ['pals', 'Good Friend', 'Add friends', () => (S.friends || []).length, [1, 3, 8]],
];
const TR_PAY = [5, 15, 40];
const trTier = id => (S.trophies || (S.trophies = {}))[id] || 0;
export const trophiesDue = () => TR.filter(([id, , , val, goals]) => trTier(id) < 3 && val() >= goals[trTier(id)]).length;
export const missionsDue = () => trophiesDue() + (storyClaim() ? 1 : 0);
// Ready to claim first, then whatever is closest to done, finished ones at the bottom.
export function missionsMenu() {
  const rows = TR.map(([id, name, what, val, goals]) => {
    const k = trTier(id), v = val(), maxed = k >= 3, goal = goals[Math.min(2, k)], ok = !maxed && v >= goal;
    const stars = [0, 1, 2].map(i => `<span class="tst ${i < k ? 'on' : ''}">${icon('rduck', 16)}</span>`).join('');
    return { sort: ok ? 2 : maxed ? -1 : v / goal, ok, html: `<div class="ucard ${maxed ? 'maxed' : ''} ${ok ? 'claim' : ''}"><div><b>${name}</b> ${stars}<br><small>${maxed ? 'All done!' : what + ': ' + fmt(Math.min(v, goal)) + ' / ' + fmt(goal)}</small>
      ${maxed ? '' : `<div class="meter"><i style="width:${Math.min(100, v / goal * 100)}%"></i></div>`}</div>
      <div class="r">${ok ? `<button class="mini gold" data-a="p:dk:tr:${id}">Claim ${TR_PAY[k]} ${icon('gold')}</button>` : maxed ? icon('rduck', 26) : `<small>${TR_PAY[k]} ${icon('gold')}</small>`}</div></div>` };
  }).sort((a, b) => b.sort - a.sort);
  const ch = chapter(), ready = rows.filter(r => r.ok).length, story = storyClaim();
  if (ch) rows.splice(story ? 0 : ready, 0, { html: `<div class="ucard ${story ? 'claim' : ''}"><div><b>Story: ${ch.title}</b><br><small>${ch.goal}</small></div><div class="r"><button class="mini ${story ? 'gold' : ''}" data-a="p:dk:story:go">${story ? 'Claim' : 'Open'}</button></div></div>` });
  openSheet('Missions', `<p class="sub">Mission resources are awarded in full, even over storage capacity.</p>${missionsDue() ? '' : '<p class="sub">Nothing to claim yet. Finished missions show up at the top.</p>'}<div class="list">${rows.map(r => r.html).join('')}</div>`,
    ready > 1 ? [{ label: `Claim all ${ready}`, cls: 'gold', fn: () => claimAll() }] : [], { wide: true, hub: 'quest:missions' });
}
function claimAll() {
  let n = 0;
  for (const [id, , , val, goals] of TR) while (trTier(id) < 3 && val() >= goals[trTier(id)]) { n += TR_PAY[trTier(id)]; S.trophies[id] = trTier(id) + 1; }
  if (!n) return;
  S.gold += n; persist(); reward(null, n); banner(`${icon('gold', 40)} +${n} Golden Ducks!`); missionsMenu();
}
function claimTrophy(id, btn) {
  const t = TR.find(x => x[0] === id); if (!t) return;
  const k = trTier(id); if (k >= 3 || t[3]() < t[4][k]) return;
  S.trophies[id] = k + 1; S.gold += TR_PAY[k]; persist();
  reward(btn, TR_PAY[k]); banner(`${icon('rduck', 40)} ${t[1]} ${icon('rduck', 28).repeat(k + 1)}`);
  missionsMenu();
}

// ---- the Golden Duck shop ----
const HUT = [0, 0, 60, 150];
// [name, colour, Golden Ducks, Rage Rank that unlocks it (those are never sold)]
const FLAGS = { red: ['Classic red', '#e8402a', 0], gold: ['Solid gold', '#f2c03a', 25], purple: ['Royal purple', '#8a4ad0', 15], blue: ['Ocean blue', '#2a8ae8', 15], green: ['Lawn green', '#3ab048', 15],
  pink: ['Bubblegum pink', '#ff6ab4', 20], black: ['Shadow black', '#2a2a30', 20], sunset: ['Sunset orange', '#ff7a2a', 0, 5], night: ['Midnight', '#2a3a8a', 0, 15], rage: ['Rage red and gold', '#c8201a', 0, 40] };
// Suits sold here, and the ones only Rage Ranks give.
const SUIT_SHOP = { pirate: 40, astro: 40, chef: 30 }, LUX_SUITS = { gilded: 180, starlit: 220 }, SUIT_RANK = { captain: 10, knight: 20, royal: 30 };
export const RELIC_ROLL = 30;
let placeFn = null;
export const setPlaceFn = f => { placeFn = f; };
const wearing = id => id.startsWith('suit:') && S.cos.suit === id.slice(5);
// Dacius wearing a suit, for the shop list.
function suitPic(k, size = 40) { const was = HOL.suit; HOL.suit = k; const p = heroCard('dacius', size); HOL.suit = was; return p; }
export function applyCosmetics() { HALL_FLAG.c = (FLAGS[(S.cos || {}).flag] || FLAGS.red)[1]; }
const trainLeft = () => S.queue.length ? Math.max(0, (S.queue[S.queue.length - 1].end - Date.now()) / 1000) : 0;
const trainCost = () => Math.max(1, Math.ceil(trainLeft() / 180));
// The Treasury: one of each, priced as a goal worth saving for (a steady week of play earns about 100 to 150).
const onYard = t => S.yard.filter(e => e.t === t).length;
function treasury() {
  const items = [];
  for (const t of LUX) { const n = ornLeft(t), own = n + onYard(t) > 0; items.push({ id: 'orn:' + t, pic: buildingCard(t, 1, 40), name: B[t].name, desc: B[t].desc + (n ? ' Yours. Tap Place to put it in your Yard.' : own ? ' Yours, and standing in your Yard.' : ''), cost: B[t].orn, place: n > 0, off: own ? 'Yours' : '', lux: true, jewel: B[t].orn >= 1000, save: !own && S.gold < B[t].orn }); }
  for (const [k, c] of Object.entries(LUX_SUITS)) items.push((S.cos.suits || []).includes(k)
    ? { id: 'suit:' + k, pic: suitPic(k), name: SUITS[k].name, desc: S.cos.suit === k ? 'Every champion is wearing it.' : 'Yours. ' + SUITS[k].desc, cost: 0, own: true, lux: true }
    : { id: 'buysuit:' + k, pic: suitPic(k), name: SUITS[k].name, desc: SUITS[k].desc, cost: c, lux: true });
  if (items.length) items[0].head = 'The Treasury';
  return items;
}
function shopItems() {
  const nb = builders(), cap = capOf(), items = treasury();
  const first = items.length;
  items.push(nb < 4
    ? { id: 'hut', name: `Builder Hut #${nb + 1}`, desc: 'One more builder, for good. Build or upgrade one more thing at a time.', cost: HUT[nb] }
    : { id: 'hut', name: 'Builder Huts', desc: 'You have all 4 builders. Nice.', cost: 0, off: 'Max' });
  items.push({ id: 'mgr', ico: 'crew', name: 'Manager Station', desc: S.mgr ? 'Yours. Find it at the top of Upgrades, where you can pause it.' : 'Every hour it starts the best Yard upgrade you can afford with a free builder. Skips the Rage Hall and never spends more than half of anything. Pause it any time in Upgrades.', cost: S.mgr ? 0 : MGR_COST, off: S.mgr ? 'Hired' : '' });
  for (const k of RES_KEYS) { const add = Math.round(cap * .4); items.push({ id: 'crate:' + k, ico: k, name: `${RES[k].name} crate`, desc: `+${fmt(add)} ${RES[k].name} (40% of your storage).`, cost: 12, off: S.res[k] >= cap ? 'Full' : '' }); }
  items.push({ id: 'train', ico: 'crew', name: 'Finish training now', desc: S.queue.length ? `${S.queue.length} crew in training, ${time(trainLeft())} left.` : 'Nobody is training right now.', cost: S.queue.length ? trainCost() : 0, off: S.queue.length ? '' : 'Empty' });
  const shielded = S.nextRaid - Date.now() > 90 * 60e3;
  items.push({ id: 'shield', ico: 'shield', name: 'Duck Shield', desc: shielded ? `Ducks are kept away for ${time((S.nextRaid - Date.now()) / 1000)}.` : 'No duck raids on your Yard for 2 hours.', cost: 8, off: shielded ? 'On' : '' });
  items.push({ id: 'relic', ico: 'relic', name: 'Relic roll', desc: 'A random relic, or a level for one you have. Rare ones turn up more often than in raids.', cost: RELIC_ROLL });
  for (const t of ORNS) { const n = ornLeft(t); items.push({ id: 'orn:' + t, pic: buildingCard(t, 1, 40), name: B[t].name, desc: B[t].desc + (n ? ` You have ${n} to place.` : ''), cost: B[t].orn, place: n > 0 }); }
  // event decorations: this month's is for sale while it runs, and any you own can be placed all year
  for (const t of EV_DECO) { const n = ornLeft(t), now = HOL.on && HOL.ev === B[t].ev; if (!n && !now) continue; items.push({ id: 'orn:' + t, pic: buildingCard(t, 1, 40), name: B[t].name, desc: B[t].desc + (n ? ` You have ${n} to place.` : ''), cost: B[t].orn, place: n > 0, off: now ? '' : 'Event only' }); }
  for (const [k, [name, , c, rank]] of Object.entries(FLAGS)) {
    const own = (S.cos.owned || ['red']).includes(k), on = S.cos.flag === k;
    items.push({ id: 'flag:' + k, ico: 'flag', col: FLAGS[k][1], name: `Hall flag: ${name}`, desc: on ? 'Flying on your Rage Hall now.' : own ? 'Yours. Tap to fly it.' : rank ? `Unlocks at Rage Rank ${rank}.` : 'A new flag for your Rage Hall.', cost: own ? 0 : c, off: on ? 'On' : !own && rank ? 'Rank ' + rank : '', own });
  }
  for (const k of S.cos.suits || []) if (!LUX_SUITS[k]) items.push({ id: 'suit:' + k, pic: suitPic(k), name: SUITS[k].name, desc: S.cos.suit === k ? 'Every champion is wearing it.' : SUITS[k].desc, cost: 0, own: true });
  for (const [k, c] of Object.entries(SUIT_SHOP)) if (!(S.cos.suits || []).includes(k)) items.push({ id: 'buysuit:' + k, pic: suitPic(k), name: SUITS[k].name, desc: SUITS[k].desc, cost: c });
  for (const [k, r] of Object.entries(SUIT_RANK)) if (!(S.cos.suits || []).includes(k)) items.push({ id: 'ranksuit:' + k, pic: suitPic(k), name: SUITS[k].name, desc: `${SUITS[k].desc} Unlocks at Rage Rank ${r}.`, cost: 0, off: 'Rank ' + r });
  if (first) items[first].head = 'Everyday';
  return items;
}
function shopBody() {
  return `<p class="sub c">You have <b>${S.gold}</b> ${icon('gold')}. Earn more from the daily streak, missions, story, raids and clearing rocks.</p><div class="list">` + shopItems().map(it => {
    const poor = it.cost > S.gold; let btn = it.off ? `<small>${it.off}</small>` : it.own ? `<button class="mini" data-a="p:dk:buy:${it.id}">${wearing(it.id) ? 'Take off' : it.id.startsWith('suit:') ? 'Wear' : 'Use'}</button>` : `<button class="mini gold ${poor ? 'off' : ''}" data-a="p:dk:buy:${it.id}">${it.cost} ${icon('gold')}</button>`;
    if (it.place) btn = `<button class="mini" data-a="p:dk:place:${it.id.slice(4)}">Place</button>` + btn;
    return (it.head ? `<h4 class="c shead">${it.head}</h4>${it.head === 'The Treasury' ? '<p class="sub c">One of each. Big goals for big savers.</p>' : ''}` : '') + `<div class="ucard${it.lux ? ' lux' : ''}${it.jewel ? ' jewel' : ''}"><span class="sico" ${it.col ? `style="--fc:${it.col}"` : ''}>${it.col ? '<i class="fl"></i>' : it.pic ? `<img src="${it.pic}" width="36" height="36" alt="">` : icon(it.ico || 'hammer', 30)}</span><div><b>${it.name}</b><br><small>${it.desc}</small>${it.save ? `<i class="save"><b style="width:${Math.floor(100 * S.gold / it.cost)}%"></b></i><small>Saved ${S.gold.toLocaleString()} of ${it.cost.toLocaleString()}</small>` : ''}</div><div class="r">${btn}</div></div>`;
  }).join('') + '</div>';
}
function buy(id, btn) {
  const it = shopItems().find(x => x.id === id); if (!it || it.off) return;
  if (it.own && id.startsWith('suit:')) { wearSuit(wearing(id) ? null : id.slice(5)); sfx('build'); return ducksMenu('shop'); }
  if (it.own) { S.cos.flag = id.split(':')[1]; applyCosmetics(); persist(); sfx('build'); return ducksMenu('shop'); }
  if (S.gold < it.cost) return toast(`You need ${it.cost - S.gold} more Golden Ducks.`);
  // spending asks once before it happens
  openSheet(it.name, `${it.lux ? `<p class="c"><img src="${id.startsWith('orn:') ? buildingCard(id.slice(4), 1, 64) : suitPic(id.split(':')[1], 64)}" width="112" height="112" alt=""></p>` : ''}<p class="c">${it.desc}</p><p class="c">Costs <b>${it.cost}</b> ${icon('gold')}. You have ${S.gold}.</p>`, [
    { label: 'Back', fn: () => ducksMenu('shop') },
    { label: `Buy for ${it.cost}`, cls: 'gold', fn: () => {
      if (S.gold < it.cost) return;
      S.gold -= it.cost;
      if (id === 'hut') S.builders = builders() + 1;
      else if (id === 'mgr') { hireMgr(); persist(); for (const n of mgrTick()) toast(n); }
      else if (id.startsWith('crate:')) gain({ [id.split(':')[1]]: Math.round(capOf() * .4) });
      else if (id === 'train') { const now = Date.now(); for (const q of S.queue) q.end = now; }
      else if (id === 'shield') S.nextRaid = Math.max(S.nextRaid, Date.now() + 2 * 3600e3);
      else if (id.startsWith('flag:')) { const k = id.split(':')[1]; S.cos.owned = [...new Set([...(S.cos.owned || ['red']), k])]; S.cos.flag = k; applyCosmetics(); }
      else if (id.startsWith('buysuit:')) { const k = id.split(':')[1]; S.cos.suits = [...new Set([...(S.cos.suits || []), k])]; wearSuit(k); }
      else if (id === 'relic') { const f = findRelic(.35); persist(); sfx('build'); haptic(2); toast(f.gold ? `That relic was maxed, so you got ${f.gold} Golden Ducks back.` : `${RELICS[f.id].name}${f.fresh ? ': a new relic!' : ' is now level ' + f.lv + '.'}`); return ducksMenu('shop'); }
      else if (id.startsWith('orn:')) { const t = id.slice(4); S.cos.orn = S.cos.orn || {}; S.cos.orn[t] = ornLeft(t) + 1; persist(); sfx('build'); haptic(2); return placeFn ? placeFn(t) : ducksMenu('shop'); }
      persist(); sfx('build'); haptic(2); toast(`${it.name}: done!`);
      ducksMenu('shop');
    } },
  ]);
}

// ---- the menu ----
export function ducksMenu(tab = 'daily') {
  S.cos = S.cos || { flag: 'red' };
  const t = today(), body = tab === 'daily' ? dailyBody() : shopBody();
  const acts = tab === 'daily' && !t.claimed && S.tut >= 99 ? [{ label: `Claim ${dayReward(t.n)} Golden Ducks`, cls: 'gold', fn: () => claimDaily($('#sheet .acts button.gold')) }] : [];
  openSheet(tab === 'daily' ? 'Daily Golden Ducks' : 'Duck shop', body, acts, { wide: true, cls: 'ducks', hub: tab === 'daily' ? 'quest:ducks' : 'shop:dshop' });
}
export function ducksPick(v, el) {
  const [a, b] = [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)];
  if (a === 'tab') return ducksMenu(b);
  if (a === 'story') return storyMenu();
  if (a === 'tr') return claimTrophy(b, el);
  if (a === 'buy') return buy(b, el);
  if (a === 'place') return ornLeft(b) > 0 && placeFn && placeFn(b);
  if (a === 'job') { tapJob(b, el); return ducksMenu('daily'); }
  if (a === 'week') { tapWeek(); return ducksMenu('daily'); }
}

// ---- welcome back: what the Yard did while the game was closed ----
export function snapshot() {
  return { away: Date.now() - (S.last || Date.now()), res: { ...S.res }, crew: Object.values(S.crew).reduce((a, b) => a + b, 0), bufs: S.yard.reduce((a, e) => a + (e.buf || 0), 0) };
}
export function welcomeBack(before, notes, done) {
  if (S.tut < 99 || before.away < 10 * 60e3) return done();
  const crew = Object.values(S.crew).reduce((a, b) => a + b, 0) - before.crew;
  const made = Math.max(0, S.yard.reduce((a, e) => a + (e.buf || 0), 0) - before.bufs) + RES_KEYS.reduce((a, k) => a + Math.max(0, S.res[k] - before.res[k]), 0);
  const rows = [];
  if (made >= 1) rows.push([icon('planks', 26), `Your Yard made <b>${fmt(made)}</b> resources. ${collectReady() ? 'Tap Collect all to grab it in one go.' : 'Tap your Lumber Yard, Scrap Shop and BBQ Pit to collect.'}`]);
  const rep = awaySummary();
  if (rep) rows.push([icon('scroll', 26), rep]);
  for (const n of notes) rows.push([icon('clock', 26), n]);
  if (crew > 0) rows.push([icon('crew', 26), `<b>${crew}</b> crew finished training.`]);
  if (dailyDue()) rows.push([icon('gold', 26), `Your daily Golden Ducks are ready: <b>${dayReward(today().n)}</b> today.`]);
  if (!rows.length) return done();
  openSheet(`Welcome back!`, `<p class="sub c">You were away for ${time(before.away / 1000)}.</p><div class="list">${rows.map(([i, t]) => `<div class="ucard"><span class="sico">${i}</span><div>${t}</div></div>`).join('')}</div>`,
    [...(rep ? [{ label: `${icon('scroll', 22)} Read reports`, fn: () => reportsMenu(() => { closeSheet(); done(); }) }] : []), { label: 'Let\'s go', cls: 'main', fn: () => { closeSheet(); } }], { onClose: done });
}
