// The Quests menu: archery, hunts and your relics. The rules live in archery.js, hunts.js and relics.js.
import { HEROES, HERO_ORDER, RES, RES_KEYS, B } from './data.js';
import { S, persist, hallLv, lvOf, hasHero, heroLv, gearLv, huntRating, setHunt, stopHunt, emptyBag, slots, fx, capOf } from './save.js';
import { activeHoliday } from './holidays.js';
import { RELICS, RELIC_ORDER, FAMS, RAR, RELIC_MAX, SET, relicDesc, setOn } from './relics.js';
import { RELIC_LORE } from './lore.js';
import { GROUNDS, BAG, GEAR_NAMES, gearCost, odds } from './hunts.js';
import { roundOf } from './archery.js';
import { openSheet, closeSheet, toast, banner, fmt, time } from './ui.js';
import { icon, heroCard, duckCard, buildingCard } from './art.js';
import { relicImg, relicRow, relicFrame, pips } from './relicart.js';
import { champXp } from './champs.js';
import { sfx } from './audio.js';
import { CHAPTERS } from './story.js';
import { expedition, expeditionRewards, echoProgress, ECHO_ATTUNEMENTS, equipEcho } from './endgame.js';

let tab = 'bow', go = null, pickFor = null, look = null;
export const CART_WAIT = 8 * 60e3;
export const cartPay = (L = S.arch.cart) => { const v = Math.min(Math.round(capOf() * .12), Math.round(130 * Math.pow(hallLv(), 1.5) * (1 + .06 * Math.min(20, L)))); return { planks: v, bolts: Math.round(v * .8), snacks: v }; };
const bags = () => HERO_ORDER.filter(id => S.hunts[id] && S.hunts[id].bag.n >= BAG).length;
const fresh = () => Object.keys(S.relicNew).length;
// A red dot means something new: a cart that showed up since you last looked at Archery, or a champion
// who went idle since you last looked at Hunts. Looking at the tab clears it.
const cartNew = () => S.arch.next <= Date.now() && (S.arch.seen ?? -1) < S.arch.next;
const idleIds = () => lvOf('lodge') ? HERO_ORDER.filter(id => hasHero(id) && !S.hunts[id]) : [];
const idleNew = () => idleIds().some(id => !(S.idleSeen || []).includes(id));
// Open the Adventure menu on the tab that has the new thing, so looking clears the dot.
export const questOpen = () => cartNew() ? 'bow' : bags() || idleNew() ? 'hunt' : fresh() ? 'relic' : null;
export const questsDue = () => bags() + fresh() + (cartNew() ? 1 : 0) + (idleNew() ? 1 : 0);

export function questMenu(to = null, nav = null) {
  if (nav) go = nav; if (to) tab = to; pickFor = null;
  if (tab === 'echo' && !echoReady()) tab = 'bow';
  if (tab === 'bow' && cartNew()) { S.arch.seen = Date.now(); persist(); }
  if (tab === 'hunt' && idleNew()) { S.idleSeen = idleIds(); persist(); }
  const tabs = [['bow', 'Archery', cartNew()], ['hunt', 'Hunts', bags() || idleNew()], ['relic', 'Relics', fresh()], ...(echoReady() ? [['echo', 'Echo', false]] : [])].map(([k, n, d]) => `<button data-a="p:tab:${k}" class="${tab === k ? 'on' : ''}">${n}${d ? '<span class="tdot"></span>' : ''}</button>`).join('');
  openSheet('Adventure', `<div class="tabs">${tabs}</div>${tab === 'bow' ? bowBody() : tab === 'hunt' ? huntBody() : tab === 'echo' ? echoBody() : relicBody()}`, [], { wide: true, key: 'quests' + tab, pick, hub: 'quest:quest', onClose: () => { if (tab === 'relic') S.relicNew = {}; } });
}

// ---- archery ----
function bowBody() {
  const a = S.arch, left = a.next - Date.now(), p = cartPay(), R = roundOf(a.range), big = a.range % 5 === 0;
  return `<p class="sub">Hold to lean out and draw, drag to aim, let go to shoot. Arrows drop and take a moment to fly.</p><div class="list">
    <div class="ucard ${left <= 0 ? 'claim' : ''}">${icon('bow', 52)}<div><b>Cart Ambush</b> <span class="lvb">Level ${a.cart}</span><br><small>Knock the loot off duck carts before they roll away. Let go and hide when a guard winds up to throw.</small><br>${RES_KEYS.map(k => `<span class="cost">${icon(k)} ${fmt(p[k])}</span>`).join(' ')}</div>
      <div class="r"><button class="mini ${left <= 0 ? 'main' : 'off'}" data-a="p:cart">${left <= 0 ? 'Ambush' : time(left / 1000)}</button></div></div>
    <div class="ucard">${icon('rduck', 52)}<div><b>Duck Pond Open</b> <span class="lvb">Round ${a.range}</span><br><small>Eight arrows at a target. Score ${R.need} of 80 to win the round.${R.slide ? ' The target moves.' : ''}${R.wind ? ' Mind the wind.' : ''}</small><br><span class="cost">${icon('gold')} ${big ? 5 : 2}</span>${big ? ` <span class="cost">${icon('relic')} a relic</span>` : ` <small>Round ${Math.ceil(a.range / 5) * 5} pays a relic</small>`}</div>
      <div class="r"><button class="mini main" data-a="p:range">Enter</button></div></div></div>
    <p class="sub c">Supply carts you spot on the World map can be ambushed with your bow too.${a.best ? ` Best tournament score: ${a.best}.` : ''}</p>`;
}

// ---- hunts ----
const status = id => { const h = S.hunts[id]; if (!h) return 'Resting in the Yard'; if (h.g < 0) return 'Back home with a bag'; const G = GROUNDS[h.g]; return h.bag.n >= BAG ? 'Bag full! Waiting for you' : `Next trip done in ${time(G.t - (Date.now() - h.t0) / 1000)}`; };
function huntBody() {
  const L = lvOf('lodge');
  if (!L) return `<div class="ucard"><img src="${buildingCard('lodge', 1, 64)}" width="64" height="64" alt=""><div><b>Build a Hunting Lodge</b><br><small>${hallLv() < 2 ? 'It opens at Rage Hall 2.' : 'Find it in the Shop under Army.'} Then your champions can go hunting on their own, even while you are away. They bring back loot and relics, and spend their own pocket money on better gear.</small></div></div>`;
  const rows = HERO_ORDER.filter(hasHero).map(id => {
    const h = S.hunts[id], b = h && h.bag, gl = gearLv(id), next = gl < L ? gearCost(gl + 1) : 0, n = b ? b.n : 0;
    const loot = b ? RES_KEYS.filter(k => b.res[k]).map(k => `${icon(k)} ${fmt(b.res[k])}`).join(' ') + (b.gold ? ` ${icon('gold')} ${b.gold}` : '') + (b.relics.length ? ` ${icon('relic', 18)} ${b.relics.length}` : '') : '';
    return `<div class="ucard ${n >= BAG ? 'claim' : ''}"><img src="${heroCard(id, 52)}" width="52" height="52" alt=""><div><b>${HEROES[id].name}</b> <span class="lvb">Hunter ${huntRating(id)}</span><br><small>${h && h.g >= 0 ? `<b>${GROUNDS[h.g].name}</b> · ` : ''}${status(id)}</small>
      ${h ? `<div class="meter thin"><i style="width:${n / BAG * 100}%"></i></div><small>${loot || 'Nothing in the bag yet'}</small>` : ''}<br><small>${gl ? `${GEAR_NAMES[gl]} (gear ${gl})` : 'No gear yet'}${next ? ` · saving ${Math.floor(S.hcoin[id] || 0)}/${next}` : gl >= B.lodge.max ? ' · the best there is' : ' · upgrade the Lodge for better'}</small></div>
      <div class="r">${n ? `<button class="mini gold" data-a="p:bag:${id}">Empty bag</button>` : ''}<button class="mini ${h && h.g >= 0 ? '' : 'main'}" data-a="p:send:${id}">${h && h.g >= 0 ? 'Change' : 'Send out'}</button></div></div>`;
  }).join('');
  const full = HERO_ORDER.filter(id => S.hunts[id] && S.hunts[id].bag.n).length;
  return `<p class="sub">Hunters still fight for you as normal. Bags hold ${BAG} trips. Each gear level gives a champion 5% more health and damage everywhere.</p>${full > 1 ? `<button class="mini gold wideb" data-a="p:bag:all">Empty all ${full} bags</button>` : ''}<div class="list">${rows}</div>`;
}
function groundSheet(id) {
  pickFor = id; const L = lvOf('lodge'), rt = huntRating(id), cur = S.hunts[id] && S.hunts[id].g;
  const rows = GROUNDS.map((G, i) => { const lock = L < G.lodge; return `<button class="ucard ${lock ? 'off' : ''} ${cur === i ? 'claim' : ''}" data-a="p:at:${i}"><img src="${duckCard(G.foe, 48)}" width="48" height="48" alt=""><div><b>${G.name}</b> <small>${time(G.t)} a trip</small><br><small>${lock ? `Needs Hunting Lodge ${G.lodge}` : `${Math.round(odds(i, rt) * 100)}% of trips go well · ${Math.round(G.relic * 100)}% relic chance`}</small><br>${G.res.map(k => `<span class="cost">${icon(k)} ${fmt(G.pay)}</span>`).join(' ')}${G.gold ? ` <span class="cost">${icon('gold')} 1</span>` : ''}</div></button>`; }).join('');
  openSheet(`Where should ${HEROES[id].name} hunt?`, `<p class="sub">Hunter rating ${rt}: their level plus twice their gear. Tough grounds go badly for a weak hunter.</p><div class="list">${rows}</div>`, [{ label: 'Back', fn: () => questMenu('hunt') }, ...(cur >= 0 ? [{ label: 'Call home', fn: () => { stopHunt(id); persist(); questMenu('hunt'); } }] : [])], { wide: true, pick });
}
function emptyBags(which) {
  const ids = which === 'all' ? HERO_ORDER.filter(id => S.hunts[id] && S.hunts[id].bag.n) : [which], sum = {}; let gold = 0, rel = '', xp = '', full = false;
  for (const id of ids) {
    const o = emptyBag(id); if (!o) continue;
    for (const k in o.got) sum[k] = (sum[k] || 0) + o.got[k]; gold += o.gold; full = full || o.full; rel += o.relics.map(relicRow).join('');
    if (o.xp) { const u = champXp(id, o.xp); xp += `<span class="xpc"><img src="${heroCard(id, 40)}" width="40" height="40" alt=""><em>${u.up ? 'Level ' + heroLv(id) + '!' : '+' + o.xp + ' XP'}</em></span>`; }
  }
  persist(); sfx(rel ? 'cheer' : 'coins');
  openSheet('What they brought back', `<div class="lootrow">${RES_KEYS.filter(k => sum[k]).map(k => `<span>${icon(k, 26)} ${fmt(sum[k])}</span>`).join('')}${gold ? `<span>${icon('gold', 26)} ${gold}</span>` : ''}</div>${rel ? `<div class="list">${rel}</div>` : ''}<div class="queue" style="justify-content:center">${xp}</div>${full ? '<p class="sub c">Your storage is full. The rest stays in the bag for later.</p>' : ''}`, [{ label: 'Nice', cls: 'main', fn: () => questMenu('hunt') }], {});
}

// ---- relics ----
function relicBody() {
  const on = S.relicOn, n = slots(), have = RELIC_ORDER.filter(id => S.relics[id]), sel = look && RELICS[look] ? look : have[0] || RELIC_ORDER[0];
  const shelf = Array.from({ length: 7 }, (_, i) => { const id = on[i]; return i >= n ? `<span class="rel lock">${icon('lock', 24)}<small>Hall ${4 + (i - 3) * 2}</small></span>` : id ? `<button class="rel" style="${relicFrame(id)}" data-a="p:look:${id}">${relicImg(id, 44)}</button>` : '<span class="rel empty"></span>'; }).join('');
  const r = RELICS[sel], lv = S.relics[sel] || 0, isOn = on.includes(sel);
  const card = `<div class="ucard">${lv ? `<span class="rel" style="${relicFrame(sel)}">${relicImg(sel, 60)}</span>` : `<span class="rel dark">${relicImg(sel, 60)}</span>`}<div><b>${r.name}</b> <small style="color:${RAR[r.rar][1]}">${RAR[r.rar][0]}</small><br>${lv ? pips(lv, RELIC_MAX) + '<br>' : ''}<small>${lv ? relicDesc(sel, lv) : 'Not found yet. ' + relicDesc(sel, 1)}${lv && lv < RELIC_MAX ? `<br>Find another for level ${lv + 1}: ${relicDesc(sel, lv + 1)}` : ''}</small>${lv && RELIC_LORE[sel] ? `<em class="flav">${RELIC_LORE[sel]}</em>` : ''}</div>${lv ? `<div class="r"><button class="mini ${isOn ? '' : 'main'}" data-a="p:wear:${sel}">${isOn ? 'Take down' : 'Display'}</button></div>` : ''}</div>`;
  const fams = Object.entries(FAMS).filter(([k, f]) => !f.holiday || f.holiday === activeHoliday() || RELIC_ORDER.some(id => RELICS[id].fam === k && S.relics[id])).map(([k, f]) => { const c = on.filter(id => RELICS[id].fam === k).length, ok = setOn(on, k);
    return `<div class="fam"><div class="fh"><b style="color:${f.col}">${f.name}</b> <small class="${ok ? 'on' : ''}">${Math.min(SET, c)}/${SET} displayed: ${f.desc}</small></div><div class="rgrid">${RELIC_ORDER.filter(id => RELICS[id].fam === k).map(id => `<button class="rel ${S.relics[id] ? '' : 'dark'} ${on.includes(id) ? 'worn' : ''} ${sel === id ? 'sel' : ''}" style="${relicFrame(id)}" data-a="p:look:${id}" aria-label="${RELICS[id].name}">${relicImg(id, 42)}${S.relics[id] ? `<em>${S.relics[id]}</em>` : ''}${S.relicNew[id] ? '<span class="tdot"></span>' : ''}</button>`).join('')}</div></div>`; }).join('');
  return `<p><b>On display</b> <small class="sub">${on.length} of ${n} spots. Only displayed relics work.</small></p><div class="shelf">${shelf}</div>${card}${fams}<p class="sub c">Find relics on hunts, in archery, at boss-level sieges, in boss lairs and after holding off duck raids.</p>`;
}

function pick(v) {
  const i = v.indexOf(':'), a = i < 0 ? v : v.slice(0, i), b = i < 0 ? '' : v.slice(i + 1);
  if (a === 'tab') { if (tab === 'relic') S.relicNew = {}; tab = b; return questMenu(); }
  if (a === 'expedition') { if (!echoReady()) return; closeSheet(); return go('tac', { expedition: expedition(S, b) }); }
  if (a === 'echoequip') {
    if (!echoReady()) return;
    if (!equipEcho(S, b || null)) return toast('Not enough Echo Shards.');
    persist(); sfx('rally'); return questMenu('echo');
  }
  if (a === 'cart') { if (S.arch.next > Date.now()) return toast('No carts on the road right now. Try again soon, or look for one on the World map.'); closeSheet(); return go('bow', { mode: 'cart' }); }
  if (a === 'range') { closeSheet(); return go('bow', { mode: 'range' }); }
  if (a === 'bag') return emptyBags(b);
  if (a === 'send') return groundSheet(b);
  if (a === 'at') { const G = GROUNDS[+b]; if (!setHunt(pickFor, +b)) return toast(`Upgrade your Hunting Lodge to level ${G.lodge} first.`); sfx('rally'); persist(); toast(`${HEROES[pickFor].name} is off to ${G.name}.`); return questMenu('hunt'); }
  if (a === 'look') { look = b; delete S.relicNew[b]; return questMenu(); }
  if (a === 'wear') {
    const on = S.relicOn, k = on.indexOf(b);
    if (k >= 0) on.splice(k, 1); else if (on.length >= slots()) return toast(slots() < 7 ? 'The shelf is full. Take one down, or upgrade your Rage Hall for another spot.' : 'The shelf is full. Take one down first.'); else { const was = setOn(on, RELICS[b].fam); on.push(b); if (!was && setOn(on, RELICS[b].fam)) banner(`${FAMS[RELICS[b].fam].name} set!`); }
    sfx('build'); persist(); return questMenu();
  }
}

const echoReady = () => !!S.voidChamp && S.story.ch >= CHAPTERS.length;
function echoBody() {
  const e = expedition(S), p = echoProgress(S), routes = [e, expedition(S, 'fracture')], col = e.realm.col;
  const roadmap = Array.from({ length: 5 }, (_, i) => {
    const part = i + 1, done = part < e.part, active = part === e.part;
    return `<span style="flex:1;min-width:0;text-align:center;padding:7px 2px;border-radius:8px;border:1px solid ${active ? col : '#5a4d77'};background:${done ? '#324a54' : active ? '#493b66' : '#27213d'};color:${done || active ? col : '#9487ad'}"><b>${done ? '✓' : part === 5 ? '♛' : part}</b><br><small>${part === 5 ? 'Warden' : ['Scout','Seal','Storm','Assault'][i]}</small></span>`;
  }).join('');
  const cards = routes.map(r => {
    const risk = r.route === 'fracture', pay = expeditionRewards(r.stage, 1, r.route), o = r.objective;
    return `<div class="ucard" style="border-color:${risk ? '#b48ce0' : col};align-items:flex-start"><div style="min-width:0">
      <b style="color:${risk ? '#d7b6ff' : col}">${risk ? '⚡ Fractured Path' : '✦ Memory Trail'}</b> <span class="lvb">Lv ${r.level}</span>
      <br><small>${r.rule.name}${r.extra ? ' + ' + r.extra.name : ''}</small><br><small class="sub">${r.rule.desc}${r.extra ? ' ' + r.extra.desc : ''}</small>
      <br><b>${o.title}</b><small> · ${o.id === 'anchor' ? o.hold + ' rounds' : o.id === 'survive' ? o.rounds + ' rounds' : r.boss || ''}</small>
      <br><small>${o.desc}</small><br><span class="cost">${icon('gold')} ${pay.gold}+</span> · <b style="color:#d5b7ff">${pay.shards}+ shards</b> · ${pay.rxp} rank points · crate${pay.relic ? ' · relic & seal' : ''}</div>
      <div class="r"><button class="mini ${risk ? 'gold' : 'main'}" data-a="p:expedition:${r.route}">Enter</button></div></div>`;
  }).join('');
  const attunements = Object.entries(ECHO_ATTUNEMENTS).map(([id, a]) => {
    const owned = p.owned.includes(id), equipped = p.attune === id, canBuy = p.shards >= a.cost;
    return `<div class="ucard ${equipped ? 'claim' : ''}"><div><b>${a.name}</b>${equipped ? ' · <b class="hl">Active</b>' : ''}<br><small>${a.desc}<br><i>${a.lore}</i></small></div>
    <div class="r"><button class="mini ${equipped || owned ? '' : canBuy ? 'gold' : 'off'}" data-a="p:echoequip:${equipped ? '' : id}">${equipped ? 'Remove' : owned ? 'Equip' : 'Unlock · ' + a.cost}</button></div></div>`;
  }).join('');
  return `<div style="padding:13px;background:radial-gradient(ellipse at top right,#53406a,#252138 65%);border:1px solid ${col};border-radius:14px;margin-bottom:10px">
    <div style="display:flex;align-items:center;gap:12px">${icon('hole', 56)}<div><small style="color:${col}">ECHO ATLAS · REALM ${e.realmN}</small><br><b style="font-size:20px;color:${col}">${e.realm.name}</b><br><small>${e.realm.desc}</small></div></div>
    <p style="margin:8px 0"><b>Expedition ${e.stage}</b> · ${p.best} cleared · ${p.stars} ducks · ${p.fractures} fractured clears</p>
    <div style="display:flex;gap:4px">${roadmap}</div>
    <p style="margin:8px 0 0"><b style="color:#d5b7ff">✦ ${p.shards} Echo Shards</b> · ♛ ${p.seals} Warden Seals</p></div>
    <p class="sub"><b>Thrillhouse:</b> The Atlas remembers pieces of old days. Bring back the parts that disagree with the rest, even the little ones. The Grimoire will open new testimonies as we recover them.</p><p class="sub">Choose a route. The fractured path adds a second modifier and pays more. Both routes advance the same expedition, so you can retry either without losing your progress. The fifth stage of each realm is a two-phase Warden fight.</p>
    <div class="list">${cards}</div>
    <h4>Echo Attunements</h4><p class="sub">Spend shards to permanently unlock an attunement; freely swap your active one between battles. They only work inside Echo.</p><div class="list">${attunements}</div>
    <p class="sub c">Crew losses count normally; champions recover. Every Warden grants a seal, relic, extra gold and a larger crate.</p>`;
}
