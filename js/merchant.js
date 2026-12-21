// The holiday merchant: his menu (reward pass, wares, the lair) and the Cheer line on result screens.
// Everything he sells and gives is data in holidays.js; the pictures are in holidayart.js.
import { S, persist } from './save.js';
import { HOLIDAYS, SUITS, CANDLES, activeHoliday, progress, passLevel, unclaimed, claimAll, lateClaims, crateSize, owned, hasSuit, buy, price, dealOfDay, daysLeft, checkRun, goals, goalsDue, claimGoal } from './holidays.js';
import { LAIR, lairOrder } from './siegesim.js';
import { B, HEROES } from './data.js';
import { play } from './story.js';
import { RELICS, relicDesc } from './relics.js';
import { relicImg, relicRow } from './relicart.js';
import { openSheet, closeSheet, toast, fmt, haptic } from './ui.js';
import { icon, heroCard, duckCard, HOL } from './art.js';
import { sfx } from './audio.js';

let tab = 'pass', go = null, line = 0;
export const wearSuit = s => { S.cos.suit = s; HOL.suit = s; persist(); };
// Keep the drawing code in step with the calendar and with what you wear.
export function syncHoliday() {
  const id = activeHoliday(), T = id && HOLIDAYS[id].theme; HOL.on = !!id; HOL.suit = hasSuit(S.cos.suit) ? S.cos.suit : null;
  HOL.ev = id || ''; HOL.tag = id && id !== 'christmas' ? '_' + id : ''; HOL.snow = id === 'christmas'; HOL.fall = T ? T.fall : ''; HOL.lg = T ? T.lg : null; HOL.yg = T && T.yg || null;
  if (id && typeof document !== 'undefined') { const st = document.documentElement.style, H = HOLIDAYS[id]; st.setProperty('--hol1', H.col); st.setProperty('--hol2', H.col2); }
}
// The round button in the Yard: [icon, name, badge], or null when no event is on.
export function holidayButton() { const id = activeHoliday(); if (!id) return null; const p = progress(id), n = unclaimed(id) + goalsDue(id); return [HOLIDAYS[id].icon, HOLIDAYS[id].short, n || (p.seen ? '' : '!')]; }
// Presents left unclaimed when an event closed.
export function lateGifts() { const out = lateClaims(); if (out.length) { openSheet('Left at the cart', `<p class="c">The event is over, but these were still yours.</p>${got(out)}`, [{ label: 'Nice', cls: 'main', fn: closeSheet }]); } }

// ---- one reward as a picture and a few words ----
function look(id, r) {
  const H = HOLIDAYS[id];
  return r.suit ? { pic: s => suitPic(r.suit, s), n: SUITS[r.suit].name, d: SUITS[r.suit].desc } : r.relic ? { pic: s => relicImg(r.relic, s), n: RELICS[r.relic].name, d: relicDesc(r.relic, Math.min(5, (S.relics[r.relic] || 0) + 1)) }
    : r.deco ? { pic: s => icon(B[r.deco].pic, s), n: B[r.deco].name, d: `${B[r.deco].desc} Place it in your Yard from the Duck shop.` }
    : r.cash ? { pic: s => icon(H.cash.icon, s), n: `${r.cash}`, d: `${r.cash} ${H.cash.name} to spend at the cart` } : r.gold ? { pic: s => icon('gold', s), n: `${r.gold}`, d: `${r.gold} Golden Ducks` } : { pic: s => icon('gift', s), n: 'Supplies', d: `${fmt(r.n || crateSize(r))} Planks, Bolts and Snacks, even past your storage` };
}
const got = (out, id = Object.keys(HOLIDAYS)[0]) => `<div class="list">${out.map(r => r.found ? relicRow(r.found) : (l => `<div class="ucard">${l.pic(40)}<div><b>${r.cash || r.gold ? l.d : l.n}</b>${r.cash || r.gold ? '' : `<br><small>${l.d}</small>`}${r.spare ? '<br><small>You already had that suit.</small>' : ''}</div></div>`)(look(id, r))).join('')}</div>`;

// ---- what a fight paid, for result screens. c: what cheer() gave back ----
export const cheerRow = c => { if (!c) return ''; const H = HOLIDAYS[c.id]; return `<div class="cheer">${c.first ? '<small>First fight today!</small>' : ''}<span>${icon(H.xp.icon, 24)} +${c.xp} ${H.xp.name}</span><span>${icon(H.cash.icon, 24)} +${c.cash}</span>${c.up ? `<b>New reward at ${H.merchant.split(',')[0]}'s cart!</b>` : ''}</div>`; };

// ---- the menu ----
export function merchantMenu(nav, t) {
  if (nav) { go = nav; line = Math.floor(Math.random() * 99); } if (t) tab = t;
  const id = activeHoliday(); if (!id) return toast('The cart is gone. It comes back next year.');
  const H = HOLIDAYS[id], p = progress(id), n = unclaimed(id), gd = goalsDue(id);
  if (!p.seen) { p.seen = 1; persist(); if (H.hi) return play(H.hi.map(([w, t]) => [who(H, w), t]), () => merchantMenu()); }
  const tabs = [['pass', 'Rewards', n], ['goals', 'Goals', gd], ['shop', 'Wares'], ['lair', 'Lair']].map(([k, l, d]) => `<button data-a="p:tab:${k}" class="${tab === k ? 'on' : ''}">${l}${d ? '<span class="tdot"></span>' : ''}</button>`).join('');
  const head = `<div class="zhur"><span class="zface">${icon(H.face, 76)}</span><div><p>“${H.lines[line % H.lines.length]}”</p><small>${daysLeft(id) > 1 ? `${daysLeft(id)} days left` : 'Last day!'}</small><span class="purse">${icon(H.cash.icon, 22)}<b>${p.cash}</b></span></div></div>`;
  const [body, acts] = { pass, goals: goalTab, shop, lair }[tab](id, H, p);
  openSheet(H.name, `${head}<div class="tabs">${tabs}</div>${body}`, acts, { wide: true, key: 'zhur' + tab, cls: 'hol', pick: v => {
    const [a, b] = v.split(':');
    if (a === 'tab') { tab = b; return merchantMenu(); }
    if (a === 'tier') { if (+b < p.got) return toast('You have this one.'); if (+b < p.got + unclaimed(id)) return claim(id); const r = H.pass[+b], l = look(id, r); return toast(r.suit || r.relic ? `<b>${l.n}.</b> ${l.d}` : l.d); }
    if (a === 'buy') return purchase(id, H.shop.find(i => i.id === b));
    if (a === 'wear') { wearSuit(HOL.suit === b ? null : b); sfx('build'); haptic(); return merchantMenu(); }
    if (a === 'goal') { const out = claimGoal(id, +b); if (!out) return; sfx('coins'); haptic(2); toast(`Goal done! +${out[0].cash} ${H.cash.name} and +${out[1].gold} Golden Ducks.`); return merchantMenu(); }
    if (a === 'room') { const X = LAIR[lairOrder(id)[+b]]; return toast(`<b>${X.name}.</b> ${X.tip}`); }
  } });
}
// who is talking in the event's first scene: the merchant, Queen L or a champion
const who = (H, w) => w === 'm' ? ['icon:' + H.face, H.merchant.split(',')[0]] : w === 'q' ? ['queen', 'Queen L'] : [w, HEROES[w] ? HEROES[w].name : w];
// four goals for the event, each paying out on its own
function goalTab(id, H) {
  return [`<p class="sub c">Four goals this event. Each one pays ${H.cash.name} and Golden Ducks.</p><div class="list">${goals(id).map(G => `<div class="ucard ${G.done && !G.got ? 'claim' : ''}">${icon(G.k === 'win' ? 'raid' : G.k === 'claim' ? 'world' : G.k === 'room' ? 'portal' : 'scroll', 40)}<div><b>${G.words}</b><div class="meter"><i style="width:${G.have / G.n * 100}%"></i></div><small>${G.have} of ${G.n} · ${G.pay.cash} ${icon(H.cash.icon, 14)} ${G.pay.gold} ${icon('gold', 14)}</small></div><div class="r">${G.got ? '<small>Done</small>' : G.done ? `<button class="mini gold" data-a="p:goal:${G.i}">Claim</button>` : ''}</div></div>`).join('')}</div>`, []];
}
function claim(id) { const out = claimAll(id); if (!out.length) return; sfx('cheer'); haptic(2); openSheet('Presents!', got(out, id), [{ label: 'Nice', cls: 'main', fn: () => merchantMenu() }], { onClose: null }); }

function pass(id, H, p) {
  const L = passLevel(id), full = L.tier >= L.max, n = unclaimed(id);
  const bar = full ? `<p class="hl c">Every reward is yours. ${H.won}</p>` : `<div class="row passbar">${icon(H.xp.icon, 30)}<div><div class="meter"><i style="width:${L.into / L.need * 100}%"></i></div><small>${L.into} of ${L.need} ${H.xp.name} to reward ${L.tier + 1}. Win any fight to earn it.</small></div></div>`;
  return [`${bar}<div class="pgrid">${H.pass.map((r, i) => { const l = look(id, r), big = r.relic || r.suit, st = i < p.got ? 'done' : i < L.tier ? 'now' : ''; return `<button class="dday ${big ? 'gem' : ''} ${st}" data-a="p:tier:${i}" aria-label="Reward ${i + 1}: ${l.n}"><small>${i + 1}</small>${l.pic(38)}${big ? '' : `<b>${r.crate ? '' : l.n}</b>`}${i < p.got ? '<i>✓</i>' : ''}</button>`; }).join('')}</div>`,
    n ? [{ label: `Claim ${n === 1 ? 'your reward' : `all ${n} rewards`}`, cls: 'gold big', fn: () => claim(id) }] : []];
}
function shop(id, H, p) {
  const deal = dealOfDay(id), list = [...H.shop].sort((a, b) => (b.id === deal) - (a.id === deal));
  return [`<div class="list">${list.map(it => { const l = look(id, it), own = owned(it), c = price(id, it), have = it.relic && S.relics[it.relic];
    const btn = own && it.suit ? `<button class="mini ${HOL.suit === it.suit ? '' : 'main'}" data-a="p:wear:${it.suit}">${HOL.suit === it.suit ? 'Take off' : 'Wear'}</button>` : own ? '<small>Maxed out</small>' : `<button class="mini gold ${p.cash < c ? 'off' : ''}" data-a="p:buy:${it.id}">${it.id === deal ? `<s>${it.cost}</s> ` : ''}${c} ${icon(H.cash.icon, 18)}</button>`;
    return `<div class="ucard ${it.id === deal && !own ? 'claim' : ''}">${it.suit ? suitPic(it.suit, 52) : l.pic(46)}<div>${it.id === deal && !own ? '<small class="deal">Half price today</small><br>' : ''}<b>${it.gold ? `${it.gold} Golden Ducks` : l.n}</b>${have ? ` <small>level ${have}</small>` : ''}${it.gold ? '' : `<br><small>${l.d}</small>`}</div><div class="r">${btn}</div></div>`; }).join('')}</div>`, []];
}
// Dacius trying the suit on
const suitPic = (s, size) => { const was = HOL.suit; HOL.suit = s; const u = heroCard('dacius', size); HOL.suit = was; return `<img src="${u}" width="${size}" height="${size}" alt="">`; };
function purchase(id, it) {
  const H = HOLIDAYS[id], c = price(id, it), r = buy(id, it);
  if (!r) return toast(`You need ${c - progress(id).cash} more ${H.cash.name}. Every fight pays some.`);
  sfx('coins'); haptic(2); line++; if (r.suit) wearSuit(r.suit); merchantMenu();
  toast(r.suit ? `Everyone is wearing the ${SUITS[r.suit].name}!` : r.relic ? `${RELICS[r.relic].name}${r.found.fresh ? '! Display it under Quests, Adventure.' : ` is now level ${r.found.lv}.`}` : look(id, r).d + '.');
}
export const candles = lit => `<span class="candles">${Array.from({ length: CANDLES }, (_, i) => icon(i < lit ? 'candle' : 'candleout', 30)).join('')}</span>`;
function lair(id, H, p) {
  const r = checkRun(id), O = lairOrder(id), X = LAIR[O[r.room]];
  return [`<div class="rooms">${O.map((b, i) => `<button class="${i < r.room ? 'done' : i === r.room ? 'now' : ''}" data-a="p:room:${i}" aria-label="${LAIR[b].name}"><img src="${duckCard(LAIR[b].type, 60, b)}" width="60" height="60" alt=""><small>${i + 1}</small>${i < r.room ? '<i>✓</i>' : ''}</button>`).join('')}</div>
    <p class="c"><b>Room ${r.room + 1}: ${X.name}</b><br><small>${X.tip}</small></p><p class="c">${candles(r.lit)}<br><small>${r.lit === CANDLES && !r.room ? 'Five fights in a row. Your boons come with you. Lose three times and you start over.' : `${r.lit} ${r.lit === 1 ? 'try' : 'tries'} left${Object.keys(r.boons).length ? ` · ${Object.keys(r.boons).length} boons with you` : ''}`}</small></p>${p.wins ? `<p class="hl c">Cleared ${p.wins} ${p.wins === 1 ? 'time' : 'times'}. It gets harder every time.</p>` : ''}`,
    [{ label: `${icon('portal', 28)} Enter room ${r.room + 1}`, cls: 'gold big', fn: () => { closeSheet(); go('td', { lair: id }); } }]];
}
