// The Sprawl: the hex world map. Tap a hex to see it; raid hexes next to your land.
import { TILE, RES, WORLD_R, U, UNIT_ORDER, BARR, FORT, SKIP_NEED, POST_PAY, skipCost, HEROES, HERO_ORDER, PERKS, POSSUM_B, AUTO_NEED } from './data.js';
import { postJump, barrJump, JUMP_TO, S, getWorld, bonus, persist, armyRoom, armyPower, garrisonCap, marchingTo, sendMarch, postLv, barrLv, holdPower, HOME, armyAt, marchTime, roomLeft, afford, canSkip, skipWins, skipPost, buildBarracks, queueAt, fortsAt, fortSlots, inVoid, attacksOn, hasHero, perk, isRally, setRally, rallyAll, postEffect, specializePost } from './save.js';
import { key, unkey, canRaid, visible, ownedNb, surround, hexDist, TERRAIN, NB, seenKeys } from './world.js';
import { npc, RIVALS, flatUntil, where, patrols, possumAt, capitalOf, kingdomAura, KINGDOMS } from './npc.js';
import { lootTotal } from './camp.js';
import { campFor, liveTile, foePower, atkPower, marchable, marchOn, autoOK, autoWins, holeHex, enterVoid, leaveVoid, voidSize, riftOpen, RIFT_PROD, RIFT_GOLD, claimable, cleared, tileName, startCampaign, campaignActive, cancelCampaign, campaignRouteError, CAMPAIGN_MAX } from './conquer.js';
export { campFor, liveTile };
import { V, toScreen, edgeTint, txt } from './view.js';
import { openSheet, closeSheet, costHtml, toast, $, time, patchKids, jumpLine } from './ui.js';
import { icon, iconCanvas, unitCard, heroCard, HOL } from './art.js';
import { drawHex, drawFog, drawDeep, drawMark } from './mapart.js';
import { puff, air, glow, caustics, calm } from './light.js';
import Glass from './glass.js';
import { sfx } from './audio.js';
import { playRift, riftPlaying } from './rift.js';
import { RELICS } from './relics.js';
import { trainMenu, troopMaker } from './train.js';
import { reportsMenu, reportsBtn, collectBtn, doCollectAll } from './reports.js';
import { outpostsMenu, threats, defendPlan } from './outposts.js';
import { GARDENS, gardenRegions, gardenProgress, VOID_TERRAIN, terrainGuard } from './gardens.js';
import { ROLES, ROLE_NEED } from './voidposts.js';
import { drawRiftTerrain, drawRiftField, drawRiftPortal } from './riftmap.js';

const HS = 44, SQ3 = Math.sqrt(3);
const center = (q, r) => [HS * 1.5 * q, HS * SQ3 * (r + q / 2)];
let go = null, sel = null, sendFrom = null, routePlan = null; // sendFrom: picking where this hex's crew should march (your land, or a hex to take)
let sorted = [], sortW = null; // hexes from the back to the front
export const sprawl = { enter, exit, draw, tap, pick: v => v === 'stop' && stopSend() };
// Your land is blue everywhere on the map. Gold dashes mean you can raid it now.
const MINE = '#2f7ff0', MINE_HI = '#8fd0ff';

function enter(nav) {
  go = nav; sel = null; sendFrom = null; routePlan = null; V.iso = false;
  const ext = HS * 1.5 * (S.world.R || WORLD_R) + HS * 2;
  V.zmin = Math.min(.5, Math.min(V.W, V.H) / (ext * 2)); V.zmax = 2;
  V.cam.z = Math.max(V.zmin, Math.min(1.2, Math.min(V.W, V.H) / (HS * 12)));
  V.cam.x = 0; V.cam.y = 0;
  V.bounds = { x0: -ext, y0: -ext, x1: ext, y1: ext };
  tipBar();
  $('#bar').classList.remove('hidden');
  riftCheck();
}
// The first time the whole Sprawl is yours, the sky tears open: play the big scene once and pay the reward.
function riftCheck() {
  if (!S.hole || (S.rift && S.rift.open) || inVoid() || riftPlaying()) return;
  riftOpen(); persist();
  playRift('open', riftOpts(), () => { tipBar(); holeSheet(); });
}
const riftOpts = (o = {}) => ({ lead: S.voidChamp || S.heroes[0] || 'dacius', size: voidSize(), prod: Math.round(RIFT_PROD * 100), ...o });
const relicName = id => id && RELICS[id] ? `the ${RELICS[id].name} relic` : '';
let tipAt = 0;
function tipBar() {
  if (routePlan) {
    const n = routePlan.route.length;
    patchKids($('#bar'), `<button data-y="routecancel" class="rb home t">Cancel</button><div class="maptip"><b>Campaign route · ${n}/${CAMPAIGN_MAX}</b><br><small>Tap adjacent enemy hexes to queue them. Tap last target to undo.</small><div class="tabs" style="margin-top:6px"><button data-y="routego" class="main">Launch</button></div></div>`);
    return;
  }
  if (sendFrom) {
    patchKids($('#bar'), `<button data-y="nosend" class="rb home t">✕<br>Cancel</button><div class="maptip"><b>Send troops from ${placeName(sendFrom)}</b><br><small>Tap your land to move them, or a hex next to it to take it.</small></div>`);
    return;
  }
  const b = bonus(), n = npc(), mine = n.parties.filter(p => S.world.owned[p.to]).length, v = inVoid();
  const hole = S.hole ? `<button data-y="hole" class="rb side t">${icon('hole', 30)}${v ? 'Sprawl' : 'Void'}</button>` : '';
  patchKids($('#bar'), `<button data-y="yard" class="rb home t">${icon('yard', 46)}Home</button><button data-y="maker" class="rb up t">${icon('crew', 30)}Troops</button>${postsBtn()}${hole}${reportsBtn('m')}${collectBtn('m')}
    <div class="maptip"><b>${v ? 'The Void · ' : ''}Land ${b.land - (S.parked ? S.parked.land : 0)}</b> · +${Math.round(b.prod * 100)}%<br><small>${mine ? `<b style="color:#ffb070">${mine} war ${mine > 1 ? 'parties are' : 'party is'} coming. Tap to fight.</b>` : 'Tap your land to send troops.'}</small>${v ? `<button class="garden-link" data-y="gardens">Gardens ${GARDENS.filter(g => S.gardens && S.gardens[g.id]).length}/12 lit</button>` : ''}${v && S.campaign ? `<br><button data-y="campaign" class="mini main" style="margin-top:4px">${campaignActive() ? `Campaign ${S.campaign.done}/${S.campaign.route.length}` : 'Last campaign'}</button>` : ''}</div>`);
}
// The Outposts board button: a red dot when land needs defending, gold when a barracks is free.
function postsBtn() {
  const k = Object.keys(S.world.owned).filter(k => k !== HOME); if (!k.length) return '';
  const danger = threats().some(p => defendPlan(p.to, p).gap > 0), idle = k.some(k => barrLv(k) && !queueAt(k).length && !(S.barr[k] && S.barr[k].up) && roomLeft(k) > 0);
  return `<button data-y="posts" class="rb posts t">${icon('tower', 26)}Outposts${danger ? '<span class="tdot"></span>' : idle ? '<span class="tdot gold"></span>' : ''}</button>`;
}
// Center the map on a hex and open it.
function focus(k) { const t = getWorld().get(k); if (!t) return; const [x, y] = center(t.q, t.r); V.cam.x = x; V.cam.y = y; sel = k; info(t); }
function exit() { sendFrom = null; routePlan = null; }
function stopSend() { sendFrom = null; sel = null; tipBar(); }
export const mapBar = a => { if (a === 'reports') reportsMenu(); if (a === 'collectall' && doCollectAll()) tipBar(); if (a === 'nosend') stopSend(); if (a === 'hole') holeSheet(); if (a === 'gardens' && inVoid()) gardenSheet(); if (a === 'maker') troopMaker(null, { back: closeSheet }); if (a === 'posts') outpostsMenu({ onGo: focus }); if (a === 'campaign') campaignSheet(); if (a === 'routecancel') stopRoute(); if (a === 'routego') launchRoute(); };
function stopRoute() { routePlan = null; sel = null; tipBar(); }
function launchRoute() {
  if (!routePlan) return;
  const p = routePlan, result = startCampaign(p.from, p.route, p.want);
  if (!result.ok) return toast(result.reason);
  persist(); sfx('rally'); stopRoute(); toast('Your campaign has begun!');
}
function campaignSheet() {
  const c = S.campaign; if (!c) return;
  const body = `<p><b>${c.done} of ${c.route.length} targets claimed</b> · ${c.active ? 'marching' : c.status}</p>
    <p class="sub">${c.active ? 'Your surviving crew will march from the hex they take to the next target. Lose a fight, run short on strength, or reach an unfamiliar level or lair and the campaign stops.' : c.reason || 'Campaign ended.'}</p>
    <div class="list">${c.route.map((k, i) => `<div class="ucard"><div><b>${i + 1}. Hex ${k}</b><br><small>${i < c.done ? 'Claimed' : i === c.done && c.active ? 'Marching now' : c.active ? 'Queued' : 'Not taken by campaign'}</small></div><div class="r"><button data-a="p:${i}" class="mini">Map</button></div></div>`).join('')}</div>`;
  openSheet('Void campaign', body, c.active ? [{ label: 'Stop after current march', fn: () => { cancelCampaign(); persist(); closeSheet(); tipBar(); toast('Campaign stopped after this march.'); } }] : [],
    { wide: true, key: 'campaign', pick: i => { const k = c.route[Number(i)]; if (k) { closeSheet(); focus(k); } } });
}


// What you can see only changes when your land changes, so work it out once.
let seenKey = '', seen = new Set();
function seenSet(W, owned) {
  const k = S.world.seed + ':' + Object.keys(owned).length + ':' + Object.keys(S.pb).length + ':' + Object.entries(S.postRoles || {}).map(([h, role]) => h + ':' + role).join('|') + ':' + Object.keys(owned).join('|');
  if (k !== seenKey) { seenKey = k; const far = {}; for (const h in S.pb) if (S.pb[h] === 'tower') far[h] = 1; if (inVoid()) for (const h in S.postRoles) { const n = postEffect(h).sight; if (n) far[h] = n; } seen = seenKeys(W, owned, far); }
  return seen;
}
function hexPath(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
  g.closePath();
}

// Thick lines around each side's whole territory: only the edges that face someone else.
const EDGE = [0, 5, 4, 3, 2, 1]; // which hex edge faces each NB direction
function borders(g, W, SEEN, n, s) {
  const own = S.world.owned, side = k => own[k] ? 9 : n.rival[k] === undefined ? -1 : n.rival[k];
  g.lineCap = 'round';
  for (const who of [...RIVALS.keys(), 9]) {
    g.beginPath();
    for (const k in who === 9 ? own : n.rival) {
      if (side(k) !== who || (who !== 9 && !SEEN.has(k))) continue;
      const [q, r] = unkey(k), [x, y] = toScreen(...center(q, r));
      if (x < -s * 2 || y < -s * 2 || x > V.W + s * 2 || y > V.H + s * 2) continue;
      NB.forEach(([dq, dr], i) => {
        if (side(key(q + dq, r + dr)) === who) return;
        const a = Math.PI / 3 * EDGE[i], b = a + Math.PI / 3, R = s * .93;
        g.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R);
      });
    }
    const w = Math.max(2.5, s * .13);
    if (who === 9) { g.lineWidth = w * 3.4; g.strokeStyle = 'rgba(120,200,255,.2)'; g.stroke(); }
    g.lineWidth = w + 3; g.strokeStyle = 'rgba(8,12,24,.75)'; g.stroke(); g.lineWidth = w; g.strokeStyle = who === 9 ? MINE_HI : RIVALS[who].col; g.stroke();
  }
  g.lineCap = 'butt';
}
// Garrison strength and outpost level, worn on your land like a name tag.
function badges(g, k, s) {
  if (s < 15 || k === '0,0') return;
  const [x, y] = toScreen(...center(...unkey(k))), p = armyPower(S.garrison[k]), pl = postLv(k), bl = barrLv(k) || (S.barr[k] ? 1 : 0);
  if (x < -s || y < -s || x > V.W + s || y > V.H + s) return;
  if (p) { const w = s * .86, h = s * .36, by = y + s * .34; g.fillStyle = '#0e1a30'; g.fillRect(x - w / 2 - 2, by - 2, w + 4, h + 4); g.fillStyle = '#e8f4ff'; g.fillRect(x - w / 2, by, w, h); g.imageSmoothingEnabled = true; g.drawImage(iconCanvas('reinf'), x - w / 2 + 1, by - s * .06, h * 1.3, h * 1.3); txt(p, x + h * .5, by + h * .54, h * .85, '#12306a'); }
  if (bl && barrLv(k) && !queueAt(k).length && !S.barr[k].up && roomLeft(k) > 0) { g.fillStyle = `rgba(255,208,74,${.35 + .3 * Math.sin(V.t * 4)})`; g.beginPath(); g.arc(x + s * .54, y - s * .04, s * .3, 0, 7); g.fill(); }
  if (bl) { g.imageSmoothingEnabled = true; g.globalAlpha = barrLv(k) ? 1 : .5; g.drawImage(iconCanvas('barr'), x + s * .3, y - s * .28, s * .48, s * .48); g.globalAlpha = 1; }
  if (isRally(k)) { // a gold flag that waves, and a slow gold ring round the hex
    const px = x + s * .08, top = y - s * 1.05, w = Math.sin(V.t * 5) * s * .05;
    g.strokeStyle = `rgba(255,208,74,${.45 + .3 * Math.sin(V.t * 3)})`; g.lineWidth = Math.max(2, s * .07); hexPath(g, x, y, s * .9); g.stroke();
    g.fillStyle = '#0e1a30'; g.fillRect(px - 2, top - 1, 4, s * .8); g.fillStyle = '#e8e0c8'; g.fillRect(px - 1, top, 2, s * .78);
    g.beginPath(); g.moveTo(px + 1, top); g.quadraticCurveTo(px + s * .25, top + s * .05 + w, px + s * .5, top + s * .12 + w); g.lineTo(px + 1, top + s * .32); g.closePath(); g.fillStyle = '#ffd04a'; g.fill(); g.strokeStyle = '#0e1a30'; g.lineWidth = 1.5; g.stroke();
  }
  const role = postEffect(k).role; if (role && s > 18) { g.imageSmoothingEnabled = true; g.drawImage(iconCanvas(ROLES[role].icon), x + s * .35, y + s * .05, s * .48, s * .48); }
  if (fortsAt(k).length) { g.imageSmoothingEnabled = true; g.drawImage(iconCanvas('shield'), x - s * .78, y - s * .3, s * .46, s * .46); }
  if (pl > 5) { g.fillStyle = '#0e1a30'; g.fillRect(x - s * .5, y - s * .84, s * .62, s * .32); txt('Lv' + pl, x - s * .19, y - s * .67, s * .28, '#ffd04a'); }
  else for (let i = 0; i < pl; i++) { g.fillStyle = '#0e1a30'; g.fillRect(x - s * .5 + i * s * .2 - 1, y - s * .72 - 1, s * .15 + 2, s * .15 + 2); g.fillStyle = '#ffd04a'; g.fillRect(x - s * .5 + i * s * .2, y - s * .72, s * .15, s * .15); }
}
function drawMarch(g, m, now, s, z) {
  const [x, y] = toScreen(...center(...where(m, now))), [tx, ty] = toScreen(...center(...unkey(m.to))), col = m.atk ? '#ff9a4a' : MINE_HI;
  if (m.atk) { g.strokeStyle = `rgba(255,154,74,${.5 + .5 * Math.sin(V.t * 6)})`; g.lineWidth = 3; hexPath(g, tx, ty, s * .8); g.stroke(); }
  g.setLineDash([7 * z, 5 * z]); g.lineDashOffset = -V.t * 30 * z; g.strokeStyle = col; g.lineWidth = 3.5 * z; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 4 * z, 16 * z, 6 * z, 0, 0, 7); g.fill();
  for (let i = 0; i < 3; i++) { const bx = x + (i - 1) * 9 * z, by = y - Math.abs(Math.sin(V.t * 9 + i * 2)) * 3 * z; g.fillStyle = '#1a1410'; g.fillRect(bx - 4 * z, by - 13 * z, 8 * z, 14 * z); g.fillStyle = '#eba57c'; g.fillRect(bx - 3 * z, by - 12 * z, 6 * z, 5 * z); g.fillStyle = m.atk ? '#e8602a' : MINE; g.fillRect(bx - 3 * z, by - 7 * z, 6 * z, 7 * z); }
  if (s > 16 && (m.atk || sel === m.to || sel === m.from)) txt(time((m.eta - now) / 1000), x, y + 15 * z, Math.max(11, 12 * z), '#fff', { pill: true }); // only attacks show a timer, so crew moving between your own hexes don't fill the map with clocks
}

function draw() {
  if (S.hole && !(S.rift && S.rift.open)) riftCheck();
  const g = V.g, z = V.cam.z, W = getWorld(), owned = S.world.owned;
  edgeTint(inVoid() ? '#2a1848' : '#33507e');
  const s = HS * z;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const SEEN = seenSet(W, owned), now = Date.now(), n = npc();
  if ((tipAt += 1) % 30 === 0) tipBar();
  const dark = inVoid(), snow = HOL.snow;
  const riftKey = dark ? HOME : S.hole ? holeHex() : null;
  const portal = riftKey ? toScreen(...center(...unkey(riftKey))) : null;
  drawDeep(g, V.W, V.H, dark);
  if (sortW !== W || sorted.length !== W.size) { sortW = W; sorted = [...W.values()].sort((a, b) => (a.r + a.q / 2) - (b.r + b.q / 2) || a.q - b.q); }
  for (const t of sorted) { const [x, y] = toScreen(...center(t.q, t.r)); if (x < -s * 2 || y < -s * 2 || x > V.W + s * 2 || y > V.H + s * 2 || SEEN.has(key(t.q, t.r))) continue; drawFog(g, x, y, s, (t.q * 7 + t.r * 13 & 1023) % 4, V.t, dark); }
  // the ground first, from the back to the front, then the light on it, then what stands there
  for (const t of sorted) {
    const [x, y] = toScreen(...center(t.q, t.r)), k = key(t.q, t.r); if (x < -s * 2 || y < -s * 2 || x > V.W + s * 2 || y > V.H + s * 2 || !SEEN.has(k)) continue;
    const mine = !!owned[k], rv = n.rival[k], raid = !mine && canRaid(W, owned, t.q, t.r);
    // land that isn't yours sits in shadow, so your blue stands out
    drawHex(g, x, y, s, t.voidTerrain || (TERRAIN[t.land] ? t.land : 'meadow'), t.land === 'lake' ? '' : mine ? MINE : rv !== undefined ? RIVALS[rv].dark : '', (t.q * 5 + t.r * 11 & 1023) % 3, snow, mine || t.land === 'lake' ? 0 : raid ? .04 : .3);
    if (portal) drawRiftTerrain(g, x, y, s, ...portal, t.q * 37 + t.r * 19, dark, Glass.gear);
  }
  if (portal) drawRiftField(g, ...portal, s, V.t, dark, V.W, V.H, calm, Glass.gear);
  borders(g, W, SEEN, n, s);
  for (const t of sorted) {
    const [x, y] = toScreen(...center(t.q, t.r));
    if (x < -s * 2 || y < -s * 2 || x > V.W + s * 2 || y > V.H + s * 2) continue;
    const k = key(t.q, t.r); if (!SEEN.has(k)) continue;
    const mine = !!owned[k], raid = !mine && canRaid(W, owned, t.q, t.r), rv = n.rival[k];
    if (t.land === 'lake') { lakeLight(g, W, SEEN, t, x, y, s, snow); g.lineWidth = 1.6 * z; for (let i = 0; i < 3; i++) { const q = ((V.t * .25 + i / 3 + t.q * .17) % 1 + 1) % 1; g.strokeStyle = `rgba(225,250,255,${.55 * Math.sin(q * Math.PI)})`; g.beginPath(); g.ellipse(x, y, s * (.12 + q * .5), s * (.06 + q * .26), 0, 0, 7); g.stroke(); } for (let i = 0; i < 3; i++) glow(g, x + Math.sin(i * 2.4 + t.r) * s * .45, y + Math.cos(i * 3.1 + t.q) * s * .3, s * .14, '#ffffff', Math.max(0, Math.sin(V.t * 1.6 + i * 2 + t.q)) * .8); continue; }
    if (raid) { hexPath(g, x, y, s * .82); g.setLineDash([s * .22, s * .14]); g.lineDashOffset = -V.t * 12; g.lineWidth = Math.max(4, s * .15); g.strokeStyle = `rgba(255,170,40,${.22 + .1 * Math.sin(V.t * 4)})`; g.stroke(); g.lineWidth = Math.max(2, s * .075); g.strokeStyle = `rgba(255,216,96,${.8 + .2 * Math.sin(V.t * 4)})`; g.stroke(); g.setLineDash([]); }
    if (sendFrom && mine && k !== sendFrom) { hexPath(g, x, y, s * .84); g.lineWidth = Math.max(3, s * .1); g.strokeStyle = `rgba(255,255,255,${.6 + .4 * Math.sin(V.t * 5)})`; g.stroke(); }
    if (sel === k) { hexPath(g, x, y, s * .9); g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); }
    const pb = s > 14 && (mine ? S.pb[k] : rv === 2 && possumAt(k));
    if (riftKey === k) { /* the portal replaces the old lair/home marker below */ }
    else if (pb) possumHouse(g, pb, x, y, s);
    else if (rv !== undefined && !mine) { rivalIcon(g, rv, x, y, s); if (n.up && n.up[k] && s > 14) fortMarks(g, n.up[k], x, y, s, RIVALS[rv].col); }
    else drawMark(g, t, x, y, s, mine, t.res && RES[t.res] ? RES[t.res].color : '#ffd04a', snow, V.t);
    if (n.capitals && n.capitals[k]) {
      const col = mine ? '#8fd0ff' : '#ffd04a';
      hexPath(g, x, y, s * .72); g.lineWidth = Math.max(2, s * .07); g.strokeStyle = col; g.stroke();
      g.drawImage(iconCanvas('shield'), x - s * .25, y - s * .94, s * .5, s * .5);
      if (s > 24) { g.fillStyle = 'rgba(14,14,26,.85)'; g.fillRect(x - s * .75, y - s * 1.14, s * 1.5, s * .32); txt(mine ? 'Liberated' : 'Capital', x, y - s * .99, Math.max(9, Math.min(13 * z, s * .24)), col); }
    }
    const fl = !mine && n.flat[k] > now;
    if (fl) rubble(g, x, y, s);
    if (s > 22 && t.type !== 'home' && k !== riftKey) txt(liveTile(t).L, x, y + s * .55, Math.max(9, 13 * z), fl ? '#9aff8a' : rv !== undefined ? '#ffb070' : '#fff', { pill: 'rgba(16,14,36,.7)' });
  }
  // Draw the event horizon after the terrain and before troop/badge overlays.
  if (portal) drawRiftPortal(g, ...portal, s, V.t, dark, V.W, V.H, calm, Glass.gear);
  // surrounded land hits harder: only shown while you pick a hex to attack
  if (sendFrom && s > 14) for (const k of SEEN) {
    if (owned[k] || !marchable(k)) continue; const [q, r] = unkey(k), sr = surround(W, owned, q, r);
    hexPath(g, ...toScreen(...center(q, r)), s * .84); g.lineWidth = Math.max(3, s * .1); g.strokeStyle = `rgba(255,140,60,${.6 + .4 * Math.sin(V.t * 5)})`; g.stroke();
    if (sr.k < 2) continue;
    const [x, y] = toScreen(...center(q, r)), w = s * .78, h = s * .32, by = y - s * .82;
    g.fillStyle = '#1a1410'; g.fillRect(x - w / 2 - 2, by - 2, w + 4, h + 4); g.fillStyle = sr.k >= 5 ? '#ff7a3a' : '#ffd04a'; g.fillRect(x - w / 2, by, w, h);
    txt('x' + sr.mul, x, by + h * .54, h * .84, '#1a1410');
  }
  for (const k in owned) badges(g, k, s);
  if (dark) drawGardens(g, W, SEEN, s);
  // duck patrols wandering about
  for (const [q, r, f] of patrols(W, now)) {
    const [x, y] = toScreen(...center(q, r)); if (x < -20 || y < -20 || x > V.W + 20 || y > V.H + 20) continue;
    if (!SEEN.has(key(Math.round(q), Math.round(r)))) continue;
    for (let i = 0; i < 3; i++) tinyDuck(g, x + (i - 1) * 7 * z * f, y + Math.abs(Math.sin(V.t * 8 + i)) * -2 * z, z * .8, f, '#f4d35e');
  }
  // marching groups
  for (const p of n.parties) drawGroup(g, p, now, s, z, SEEN);
  for (const c of n.carts) drawGroup(g, c, now, s, z, SEEN, true);
  for (const m of S.marches) { if (m.sp && !m.atk) g.globalAlpha = .55; drawMarch(g, m, now, s, z); g.globalAlpha = 1; } // overflow drips are quieter
  const path = routePlan?.route || (campaignActive() ? S.campaign.route.slice(S.campaign.done) : null);
  if (path?.length) {
    g.save(); g.strokeStyle = '#8affce'; g.fillStyle = '#12352f'; g.lineWidth = Math.max(3, s * .1); g.setLineDash([s * .22, s * .12]); g.beginPath();
    path.forEach((k, i) => { const [x, y] = toScreen(...center(...unkey(k))); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
    path.forEach((k, i) => { const [x, y] = toScreen(...center(...unkey(k))); hexPath(g, x, y, s * .75); g.stroke(); g.fillStyle = '#12352f'; g.beginPath(); g.arc(x, y, Math.max(8, s * .22), 0, 7); g.fill(); txt((routePlan ? i : i + S.campaign.done) + 1, x, y, Math.max(10, s * .3), '#8affce'); }); g.restore();
  }

  // clouds drifting high over everything, with their shadows below, then evening light in the corners
  for (let i = 0; i < 4; i++) { const cx = ((V.t * (6 + i * 2) + i * 311) % (V.W + 400)) - 200, cy = (i * 197 + 60) % Math.max(1, V.H); for (let j = 0; j < 3; j++) puff(g, cx + j * 44 + 26, cy + (j % 2) * 14 + 70, 62 + j * 8, '#101a40', .16); for (let j = 0; j < 4; j++) puff(g, cx + j * 40, cy + (j % 2) * 14, 54 + j * 6, dark ? '#a080d8' : '#e4eefb', .2); }
  air(g, V.W, V.H, V.t, { snow, sun: dark ? .2 : .8, corner: .5 });
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}

// A lake mirrors what stands on the two hexes behind it, with sky and moving light on the water.
function lakeLight(g, W, SEEN, t, x, y, s, snow) {
  if (s < 12) return; const T = calm ? 0 : V.t; g.save(); hexPath(g, x, y, s * .86); g.clip();
  if (Glass.gear < 3) for (const [dq, dr] of [[0, -1]]) {
    const k = key(t.q + dq, t.r + dr), b = W.get(k); if (!b || b.land === 'lake' || !SEEN.has(k)) continue; const [bx, by] = toScreen(...center(b.q, b.r)), sh = (y - by) * .5;
    g.save(); g.globalAlpha = .44; g.translate(bx + Math.sin(T * 1.3 + t.q) * s * .02, by + sh); g.scale(1, -.9); drawMark(g, b, 0, -sh * .9, s, !!S.world.owned[k], b.res && RES[b.res] ? RES[b.res].color : '#ffd04a', snow, T); g.restore();
  }
  for (let i = 0; i < 2; i++) puff(g, x + ((T * 3 + i * s * 1.3 + t.r * 40) % (s * 3)) - s * 1.5, y + (i - .3) * s * .5, s * .5, '#d8ecff', .22);
  if (Glass.gear < 3) caustics(g, x - s, y - s, s * 2, s * 2, T + t.q * .7, .28, s * .95, .6); g.restore();
}

// Possum buildings, drawn on the hex: a trash heap, a hanging den, a tail tower, a nap hollow.
function possumHouse(g, t, x, y, s) {
  const k = s / 22, R = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); }, ink = '#1a1410', fur = '#c8b0d8', pink = '#ff9ac8';
  if (t === 'heap') { R(ink, -11, -4, 22, 9); R('#6a5a3a', -10, -3, 20, 7); R(ink, -7, -9, 14, 6); R('#8a7a4a', -6, -8, 12, 5); R('#3a8a4a', -8, -2, 4, 3); R('#a9bfd6', 3, -1, 4, 3); R(ink, -2, -14, 5, 6); R('#d8d8e0', -1, -13, 3, 4); R(pink, 4, -11, 2, 2); }
  else if (t === 'den') { R(ink, -2, -15, 2, 6); R(ink, -11, -10, 22, 11); R('#7a4a22', -10, -9, 20, 9); R(ink, -4, -7, 8, 6); R(fur, -2, -6, 2, 2); R(fur, 1, -6, 2, 2); R(pink, 8, 1, 2, 6); R(pink, 6, 6, 3, 2); }
  else if (t === 'tower') { R(ink, -5, -16, 10, 21); R('#8a7a6a', -4, -15, 8, 19); R(ink, -7, -18, 14, 4); R(fur, -6, -17, 12, 2); R('#ffd04a', -2, -11, 4, 3); R(ink, 0, -24, 2, 7); R(pink, 2, -24, 6, 2); R(pink, 6, -22, 2, 2); }
  else { R(ink, -11, -3, 22, 8); R('#5a7a3a', -10, -2, 20, 6); R(ink, -5, -6, 10, 4); R(fur, -4, -5, 8, 3); R('#fff', 6, -12, 3, 1); R('#fff', 8, -11, 1, 1); R('#fff', 6, -10, 3, 1); R('#fff', 10, -17, 2, 1); R('#fff', 11, -16, 1, 1); R('#fff', 10, -15, 2, 1); }
}
function rivalIcon(g, i, x, y, s) {
  const k = s / 22, R = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); }, r = RIVALS[i];
  if (r.champ) { const h = HEROES[r.champ]; R('#1a1410', -1, -16, 2.5, 20); R('#1a1410', 1, -16, 13, 10); R(r.col, 2, -15, 11, 8); R(h.hair, 5, -14, 5, 2); R('#eba57c', 5, -12, 5, 3); R(h.trim, 5, -9, 5, 1.5); return; }
  R('#1a1410', -8, -11, 16, 15); R(r.col, -7, -10, 14, 13);
  R('#1a1410', -1, -16, 2, 7); R(r.col, 1, -16, 7, 4);
  if (i === 0) { R('#1a1410', -5, -7, 10, 3); R('#fff', -4, -6.5, 2, 2); R('#fff', 2, -6.5, 2, 2); }
  else if (i === 1) { R('#1a1410', -4, -14, 8, 4); R('#e8402a', -3, -13, 6, 3); R('#fff8e0', -3, -6, 6, 3); }
  else { R('#fff8e0', -4, -7, 8, 5); R('#1a1410', -2, -6, 1.5, 1.5); R('#1a1410', 1, -6, 1.5, 1.5); }
}
// A rival fort that has been built up wears a small stone wall, one block per level it gained.
function fortMarks(g, u, x, y, s, col) {
  const k = s / 22, w = 4.6 * k, h = 3.4 * k, bx = x + 10 * k; // stacked beside the fort, clear of the level number
  for (let i = 0; i < u; i++) { const y0 = y + 2 * k - i * (h + k); g.fillStyle = '#1a1410'; g.fillRect(bx - k * .6, y0 - k * .6, w + k * 1.2, h + k * 1.2); g.fillStyle = '#c8c0b0'; g.fillRect(bx, y0, w, h); g.fillStyle = col; g.fillRect(bx, y0, w, h * .35); }
}
function rubble(g, x, y, s) {
  const k = s / 22; g.fillStyle = 'rgba(30,20,10,.55)';
  for (const [a, b, w] of [[-6, 2, 5], [3, 4, 4], [-1, -3, 3], [6, -1, 3]]) { g.fillRect(x + a * k, y + b * k, w * k, w * .7 * k); }
  g.fillStyle = 'rgba(220,210,190,.25)'; g.beginPath(); g.arc(x - 2 * k, y - 6 * k - (V.t * 6 % 8) * k, 3 * k, 0, 7); g.fill();
}
function tinyDuck(g, x, y, z, f, col) {
  g.fillStyle = '#1a1410'; g.fillRect(x - 3.5 * z, y - 3 * z, 7 * z, 5 * z); g.fillRect(x + (f > 0 ? 1 : -4) * z, y - 6 * z, 3 * z, 4 * z);
  g.fillStyle = col; g.fillRect(x - 2.5 * z, y - 2 * z, 5 * z, 3 * z); g.fillRect(x + (f > 0 ? 1.5 : -3.5) * z, y - 5 * z, 2 * z, 2 * z);
  g.fillStyle = '#ff8a1a'; g.fillRect(x + (f > 0 ? 3.5 : -5) * z, y - 4.5 * z, 1.5 * z, 1 * z);
}
function drawGroup(g, p, now, s, z, SEEN, cart) {
  const [q, r] = where(p, now), [x, y] = toScreen(...center(q, r)), [tx, ty] = toScreen(...center(...unkey(p.to)));
  if (!SEEN.has(p.to) && !SEEN.has(key(Math.round(q), Math.round(r)))) return;
  const onMe = !!S.world.owned[p.to], col = p.kind === 'duck' ? '#f4d35e' : RIVALS[p.kind].col;
  // march line
  g.setLineDash([6 * z, 6 * z]); g.lineDashOffset = -V.t * 20 * z; g.strokeStyle = onMe ? 'rgba(255,90,60,.8)' : 'rgba(255,255,255,.35)'; g.lineWidth = 2.5 * z;
  g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]);
  if (onMe) { g.strokeStyle = `rgba(255,90,60,${.5 + .5 * Math.sin(V.t * 6)})`; g.lineWidth = 3; hexPath(g, tx, ty, s * .8); g.stroke(); }
  // the group
  const f = tx >= x ? 1 : -1, sel2 = sel === 'g' + p.id;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 4 * z, 16 * z, 6 * z, 0, 0, 7); g.fill();
  if (onMe || sel2) { g.strokeStyle = sel2 ? '#fff' : '#ff5a3a'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + 4 * z, (18 + 3 * Math.sin(V.t * 5)) * z, (7 + Math.sin(V.t * 5)) * z, 0, 0, 7); g.stroke(); }
  if (cart) {
    const b = Math.abs(Math.sin(V.t * 6)) * 1.5 * z;
    g.fillStyle = '#1a1410'; g.fillRect(x - 10 * z, y - 10 * z - b, 20 * z, 10 * z);
    g.fillStyle = '#9a6a3a'; g.fillRect(x - 9 * z, y - 9 * z - b, 18 * z, 8 * z);
    g.fillStyle = '#ffd04a'; g.fillRect(x - 6 * z, y - 13 * z - b, 12 * z, 4 * z);
    g.fillStyle = '#1a1410'; g.beginPath(); g.arc(x - 6 * z, y + 1 * z, 3 * z, 0, 7); g.arc(x + 6 * z, y + 1 * z, 3 * z, 0, 7); g.fill();
  } else {
    for (let i = 0; i < 3; i++) tinyDuck(g, x + (i - 1) * 8 * z, y - Math.abs(Math.sin(V.t * 9 + i * 2)) * 3 * z, z * 1.1, f, col);
    g.fillStyle = '#1a1410'; g.fillRect(x - 1, y - 24 * z, 2.5 * z, 16 * z);
    g.fillStyle = col; g.fillRect(x + 1.5 * z, y - 24 * z + Math.sin(V.t * 7) * z, 10 * z, 6 * z);
  }
  if (s > 18) txt(time((p.eta - now) / 1000), x, y + 15 * z, Math.max(11, 12 * z), onMe ? '#ffb070' : '#fff', { pill: onMe ? 'rgba(90,16,8,.85)' : true });
}


function tap(wx, wy) {
  // marching groups first (unless you are picking where to send troops)
  const n = npc(), now = Date.now();
  let gb = null, gd = HS * .7;
  if (!sendFrom && !routePlan) for (const p of [...n.parties, ...n.carts]) { const [q, r] = where(p, now), [cx, cy] = center(q, r), d = Math.hypot(cx - wx, cy - wy + 8); if (d < gd) { gd = d; gb = p; } }
  if (gb) { sel = 'g' + gb.id; sfx('tap'); return groupInfo(gb); }
  const q = Math.round(wx / (HS * 1.5));
  let best = null, bd = 1e9;
  for (let dq = -1; dq <= 1; dq++) {
    const qq = q + dq, r = Math.round(wy / (HS * SQ3) - qq / 2);
    for (let dr = -1; dr <= 1; dr++) { const [cx, cy] = center(qq, r + dr), d = Math.hypot(cx - wx, cy - wy); if (d < bd) { bd = d; best = [qq, r + dr]; } }
  }
  if (!best || bd > HS) { sel = null; return; }
  const W = getWorld(), k = key(...best), t = W.get(k);
  if (!t) { sel = null; return; }
  if (routePlan) {
    const r = routePlan.route;
    if (r.length > 1 && r[r.length - 1] === k) { r.pop(); tipBar(); return; }
    const next = [...r, k], err = campaignRouteError(next);
    if (err) return toast(err);
    routePlan.route = next; sfx('tap'); tipBar(); return;
  }
  if (sendFrom) {
    sfx('tap'); if (k === sendFrom) return stopSend();
    const from = sendFrom;
    if (S.world.owned[k]) { stopSend(); sel = k; return troops(from, k, {}); }
    if (t.type === 'lair' && canRaid(W, S.world.owned, t.q, t.r)) return toast('A lair only falls to a Showdown.');
    if (!marchable(k)) return toast('Pick a hex next to your land.');
    stopSend(); sel = k; return troops(from, k, {}, true);
  }
  if (S.hole && !inVoid() && k === holeHex()) { sel = k; sfx('tap'); return holeSheet(); }
  sel = k; sfx('tap'); info(t);
}

// Screen point of the easiest hex to raid (for Queen L's arrow).
export function tutHex() {
  const W = getWorld(), owned = S.world.owned;
  const t = [...W.values()].filter(t => canRaid(W, owned, t.q, t.r)).sort((a, b) => a.L - b.L)[0];
  if (!t) return null;
  const [x, y] = toScreen(...center(t.q, t.r));
  return [x, y - HS * V.cam.z * .5];
}


function groupInfo(p) {
  const cart = !!p.loot, onMe = !!S.world.owned[p.to], who = p.kind === 'duck' ? 'Duck war party' : RIVALS[p.kind].name;
  const left = time((p.eta - Date.now()) / 1000), W = getWorld(), t = W.get(p.to);
  const target = cart ? 'Rolling between two of their forts.' : onMe ? (t.type === 'home' ? '<b>Heading for your Yard!</b>' : '<b>Heading for your land!</b> Strength there: ' + holdPower(p.to) + '. If it is stronger than they are, the hex holds.') : 'Heading for a duck camp. Anything it hits stays flattened for 10 minutes.';
  const body = `<p><b>Strength ${p.power}</b> · arrives in ${left}</p><p>${target}</p>
    <p class="sub">${cart ? 'Ambush it with your bow or your crew to grab the supplies.' : 'Intercept it in the open field. Beat every one of them for 2 ducks.'} Reward: ${costHtml(groupReward(p), { planks: 1e9, bolts: 1e9, snacks: 1e9 })}</p>`;
  openSheet(cart ? who + ' supply cart' : who, body, [...(onMe ? [{ label: `${icon('tower', 20)} Hold the Line`, cls: 'main', fn: () => { closeSheet(); go('td', { party: p.id, k: p.to }); } }] : []), { label: `${icon('raid', 20)} ${cart ? 'Send crew' : 'Intercept'}`, cls: onMe || cart ? '' : 'main', fn: () => { closeSheet(); go('raid', { field: { id: p.id } }); } }, ...(cart ? [{ label: `${icon('bow', 22)} Shoot it`, cls: 'main', fn: () => { closeSheet(); go('bow', { mode: 'cart', party: p.id }); } }] : [])]);
}
export function groupReward(p) { const v = p.loot || Math.round(25 * Math.pow(p.power, 1.2)); return { planks: v, bolts: Math.round(v * .8), snacks: v }; }

const placeName = k => { if (k === HOME) return 'your Yard'; const t = getWorld().get(k); return t.type === 'outpost' ? RES[t.res].name + ' Outpost' : t.type === 'lair' ? t.name + '\'s lair' : t.type === 'stronghold' ? 'Stronghold' : (VOID_TERRAIN[t.voidTerrain] || TERRAIN[t.land] || TERRAIN.meadow).name + ' Post'; };
const faces = (g, s = 34) => UNIT_ORDER.filter(u => g[u]).map(u => `<span><img src="${unitCard(u, s)}" width="${s}" height="${s}" alt="${U[u].name}"><em>${g[u]}</em></span>`).join('');
// Pick a place on the map for this hex's crew to march to.
function startSend(k) { closeSheet(); sendFrom = k; tipBar(); }

// Land you hold: who guards it, its level, its barracks, and what you can do there.
const landTab = {};
function landSheet(t, name) {
  const k = key(t.q, t.r), nb = ownedNb(getWorld(), S.world.owned, t.q, t.r), g = S.garrison[k] || {}, used = armyRoom(g), pl = postLv(k), land = VOID_TERRAIN[t.voidTerrain] || TERRAIN[t.land] || TERRAIN.meadow, again = () => landSheet(t, name);
  const crew = faces(g), coming = armyRoom(marchingTo(k)), foe = npc().parties.filter(p => p.to === k), capital = capitalOf(k);
  const crownText = capital ? `<div class="ucard row2">${icon('shield', 40)}<div><b>${capital.name} liberated</b><br><small>${capital.reward} for good. The reward survives even if this land is lost.</small></div></div>` : '';
  const L = pl + 1, wins = skipWins(L), sc = skipCost(L), ok = canSkip(k);
  const pj = ok ? postJump(k) : null, pwhy = pj && pj.top < JUMP_TO ? `Level ${pj.top + 1} has to be won on ${SKIP_NEED} outposts before you can skip past it.` : '';
  const skip = `<div class="ucard row2">${icon('tower', 40)}<div><b>Outpost level ${pl}</b>${pl ? ` <small>+${Math.round(pl * POST_PAY * 100)}% income</small>` : ''}<br><small>${ok ? `You have won level ${L} on ${SKIP_NEED} outposts, so you can pay to skip it here.` : `Hold the Line to reach level ${L}. Win it on ${SKIP_NEED} outposts to unlock skipping (${Math.min(wins, SKIP_NEED)}/${SKIP_NEED}).`}</small>${ok ? `<br>${costHtml(sc)}` : ''}${jumpLine(pj, pwhy)}</div>${ok ? `<div class="r"><button class="mini ${afford(sc) ? 'main' : 'off'}" data-a="p:skip">Skip to ${L}</button>${pj && pj.ok ? `<p></p><button class="mini gold" data-a="p:skipj">To ${pj.to}</button>` : ''}</div>` : ''}</div>`;
  const b = S.barr[k], bl = barrLv(k), bn = bl + 1, q = queueAt(k), bc = bl < BARR.max ? BARR.cost(bn) : null, low = bc && pl < BARR.need[bn - 1], bj = barrJump(k);
  const barr = `<div class="ucard row2">${icon('barr', 40)}<div><b>${bl ? `Barracks level ${bl}` : 'Barracks'}</b><br><small>${b && b.up ? `${bl ? 'Upgrading' : 'Building'}: ${time((b.up.end - Date.now()) / 1000)} left` : q.length ? `${q.length} in training, done in ${time((q[q.length - 1].end - Date.now()) / 1000)}` : bl ? 'Train crew right here, no marching.' : `Train crew right here, with ${BARR.room} more room.`}${low && bl ? ` Level ${bn} needs outpost level ${BARR.need[bn - 1]}.` : ''}</small>${bc && !(b && b.up) && !low ? `<br>${costHtml(bc)}` : ''}
    ${jumpLine(bj, bj && bj.top < BARR.max ? `Level ${bj.top + 1} needs outpost level ${BARR.need[bj.top]}.` : '')}</div>
    <div class="r">${bl ? '<button class="mini main" data-a="p:train">Train</button>' : ''}${bc && !(b && b.up) && !low ? `${bl ? '<p></p>' : ''}<button class="mini ${afford(bc) ? bl ? '' : 'main' : 'off'}" data-a="p:barr">${bl ? 'Upgrade' : 'Build'}</button>` : ''}${bj && bj.ok ? `<p></p><button class="mini gold" data-a="p:barrj">To ${bj.to}</button>` : ''}</div></div>`;
  const keep = npc().parties.map(p => p.to), free = sources(k).filter(f => !keep.includes(f)).reduce((n, f) => n + armyRoom(armyAt(f)), 0), rl = isRally(k);
  const rally = `<div class="ucard row2 ${rl ? 'rallyon' : ''}">${icon('flag', 40)}<div><b>Rally point</b> <small>${rl ? 'On' : 'Off'}</small><br><small>${rl ? 'No room limit here, so your army stays together in one place.' : 'Turn on to mass one big army here. It lifts the room limit, so nothing spreads out.'}</small>${free ? `<br><small>${free} crew free to move here.</small>` : ''}</div><div class="r"><button class="mini ${free ? 'main' : 'off'}" data-a="p:rallyall">Move all here</button><p></p><button class="mini" data-a="p:rally">${rl ? 'Turn off' : 'Turn on'}</button></div></div>`;
  const fs = fortsAt(k), slots = fortSlots(k);
  const fort = `<div class="ucard row2 ${slots ? '' : 'dim'}">${icon('shield', 40)}<div><b>Defenses</b>${slots ? ` <small>${fs.length}/${slots} turrets</small>` : ''}<br><small>${!slots ? `Reach outpost level ${FORT.need} to build turrets that stay here for good.` : fs.length ? 'They start every fight here and add to its strength.' : 'Build turrets that stay here for good. They start every fight for you.'}</small></div>${slots ? `<div class="r"><button class="mini ${fs.length < slots ? 'main' : ''}" data-a="p:fort">${fs.length ? 'Open' : 'Build'}</button></div>` : ''}</div>`;
  const e = postEffect(k), specialty = inVoid() && t.type !== 'lair' ? `<div class="ucard row2">${icon(e.role ? ROLES[e.role].icon : 'tower', 40)}<div><b>${e.role ? ROLES[e.role].name : 'Specialize outpost'}</b><br><small>${e.role ? `${ROLES[e.role].desc} · ${e.links} links` : pl < ROLE_NEED ? `Reach outpost level ${ROLE_NEED} to specialize.` : 'Choose a resource, research, defense or scouting specialty. Connect neighboring specialties for stronger effects.'}</small></div>${pl >= ROLE_NEED ? '<div class="r"><button class="mini main" data-a="p:specialty">Choose</button></div>' : ''}</div>` : '';
  // Two tabs, so troops and buildings never share one long list. The tab you picked stays for this land.
  const tab = landTab[k] || 'troops', tabs = `<div class="tabs">${[['troops', 'Troops'], ['build', 'Buildings']].map(([id, n]) => `<button data-a="p:tab:${id}" class="${tab === id ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const troopTab = `<div class="stat"><span>Garrison</span><b>${rl ? `${used} <small>no limit</small>` : `${used}/${garrisonCap(k)}`}</b></div>
    ${crew ? `<div class="queue">${crew}</div>` : '<p class="sub">Nobody is guarding this land.</p>'}${coming ? '<p class="sub">Reinforcements on the way.</p>' : ''}${rally}${nb.strong ? '<p class="sub">A Stronghold next door helps keep it safe.</p>' : ''}`;
  const buildTab = `${skip}${specialty}${fort}${barr}${t.voidTerrain || t.land === 'hill' ? `<p class="sub"><b>${land.name}:</b> ${land.desc}</p>` : ''}${gardenTileInfo(t)}`;
  openSheet(`${name} <small>yours</small>`, `${crownText}<div class="stat"><span>Strength</span><b>${holdPower(k)}</b></div>
    ${foe.length ? `<p class="hl">A war party of strength ${foe[0].power} arrives in ${time((foe[0].eta - Date.now()) / 1000)}!</p>` : ''}${tabs}${tab === 'build' ? buildTab : troopTab}`,
    [{ label: `${icon('tower', 22)} Hold the Line`, cls: foe.length ? 'main' : '', fn: () => { closeSheet(); go('td', foe.length ? { party: foe[0].id, k } : { k }); } }, { label: `${icon('reinf', 22)} Send troops here`, cls: foe.length ? '' : 'main', off: !sources(k).length, fn: () => troops(bestSource(k), k, {}) }, ...(used ? [{ label: 'Send from here', fn: () => startSend(k) }] : [])],
    { key: 'land' + k + tab, pick: v => {
      if (v.startsWith('tab:')) { landTab[k] = v.slice(4); return again(); }
      if (v === 'skipj') { const p = postJump(k); if (!p || !p.ok || !skipPost(k, p.to)) return toast('Not enough resources.'); sfx('star'); persist(); toast(`Outpost level ${p.to}: +${Math.round(p.to * POST_PAY * 100)}% income.`); return again(); }
      if (v === 'barrj') { const p = barrJump(k); if (!p || !p.ok || !buildBarracks(k, p.to)) return toast('Not enough resources.'); sfx('build'); persist(); return again(); }
      if (v === 'rallyall') { if (!free) return toast('No free crew to move.'); const n = rallyAll(k, keep); persist(); sfx('rally'); closeSheet(); return toast(n ? `Rally! ${n} crew marching to ${name}.` : 'No free crew to move.'); }
      if (v === 'rally') { setRally(rl ? null : k); persist(); toast(rl ? `Rally point off. Anything over the room limit spreads out over the next hour.` : `Rally point set at ${name}. No room limit here.`); return again(); }
      if (v === 'specialty') {
        const rows = Object.entries(ROLES).map(([id, d]) => `<div class="ucard row2">${icon(d.icon, 40)}<div><b>${d.name}</b><br><small>${d.desc}</small><br>${e.role === id ? '<b>Active</b>' : costHtml(d.cost)}</div><div class="r">${e.role !== id ? `<button class="mini ${afford(d.cost) ? 'main' : 'off'}" data-a="p:${id}">Choose</button>` : ''}</div></div>`).join('');
        return openSheet('Void outpost specialization', '<p class="sub">Each linked neighboring specialized outpost boosts this one, up to 3 links. Changing role costs resources again. Losing the hex removes its specialty.</p><div class="list">' + rows + '</div>', [{ label: 'Back', fn: again }], { wide: true, key: 'specialty' + k, pick: id => { if (!specializePost(k, id)) return toast('Cannot specialize this outpost now.'); persist(); sfx('build'); toast(ROLES[id].name + ' established.'); again(); } });
      }
      if (v === 'train') return trainMenu(k, { title: `Train at ${name}`, acts: [{ label: 'Back', fn: again }] });
      if (v === 'skip') { if (!skipPost(k)) return toast('Not enough resources.'); sfx('star'); persist(); toast(`Outpost level ${L}: +${Math.round(L * POST_PAY * 100)}% income.`); return again(); }
      if (v === 'fort') { closeSheet(); return go('td', { k, fort: 1 }); }
      if (v === 'barr') { if (!buildBarracks(k)) return toast('Not enough resources.'); sfx('build'); persist(); return again(); }
    } });
}
// Everywhere you have crew, and where reinforcements would come from first: home, else the nearest garrison.
const sources = to => [HOME, ...Object.keys(S.garrison)].filter(k => k !== to && armyRoom(armyAt(k)));
const bestSource = to => { const l = sources(to); return !l.length || l[0] === HOME ? HOME : l.sort((a, b) => marchTime(a, to) - marchTime(b, to))[0]; };
// Choose who marches from one place you hold to another, or (atk) onto a hex to take it.
// from can be 'near' on an attack: everyone on your land right next to the target, marching together.
const nearSrc = to => { const [q, r] = unkey(to); return NB.map(([a, b]) => key(q + a, r + b)).filter(k => S.world.owned[k] && armyRoom(armyAt(k))); };
const poolOf = (from, to) => from === 'near' ? nearSrc(to).reduce((g, k) => { const a = armyAt(k); for (const u in a) g[u] = (g[u] || 0) + a[u]; return g; }, {}) : armyAt(from);
// Split what you picked from the 'near' pool back into who leaves from where.
const splitNear = (to, want) => { const out = {}, need = { ...want }; for (const k of nearSrc(to)) { const a = armyAt(k), g = {}; for (const u in need) { const n = Math.min(need[u], a[u] || 0); if (n) { g[u] = n; need[u] -= n; } } if (armyRoom(g)) out[k] = g; } return out; };
function troops(from, to, want, atk = false) {
  if (from === 'near' && !nearSrc(to).length) from = bestSource(to);
  const src = poolOf(from, to), home = to === HOME, have = UNIT_ORDER.filter(u => src[u]), t = getWorld().get(to), auto = !atk || autoOK(t);
  const near = atk ? nearSrc(to) : [], fromKey = from === 'near' ? near[0] || HOME : from;
  const others = [...new Set([HOME, ...sources(to).sort((a, b) => marchTime(a, to) - marchTime(b, to))])].filter(k => k !== to && armyRoom(armyAt(k))).slice(0, 5);
  const opts = [...(near.length > 1 ? ['near'] : []), ...others];
  const lbl = k => k === 'near' ? 'All next door' : k === HOME ? 'Yard' : placeName(k);
  const tabs = opts.length > 1 ? `<p><b>From</b></p><div class="tabs" style="flex-wrap:wrap">${opts.map(k => `<button data-a="p:f:${k}" class="${k === from ? 'on' : ''}">${lbl(k)}<br><small>${armyPower(poolOf(k, to))} strength · ${time(k === 'near' ? Math.max(...near.map(n => marchTime(n, to))) : marchTime(k, to))}</small></button>`).join('')}</div>` : '';
  const total = () => armyRoom(want), pct = () => { const a = armyRoom(src); return a ? Math.round(total() / a * 100) : 0; };
  const row = u => `<div class="ucard slide"><img src="${unitCard(u, 40)}" width="40" height="40" alt=""><div><b>${U[u].name}</b> <small id="sl-n-${u}">${want[u] || 0}/${src[u]}</small><input type="range" min="0" max="${src[u]}" step="1" value="${want[u] || 0}" data-sl="${u}" aria-label="${U[u].name}"></div></div>`;
  const head = () => atk ? odds(fromKey, to, want, from === 'near' ? Math.max(...near.map(n => marchTime(n, to))) : marchTime(from, to)) : moveLine(from, to, want);
  const go2 = () => {
    if (!atk) { if (sendMarch(from, to, want)) { persist(); sfx('rally'); closeSheet(); toast('Your crew is marching.'); } return; }
    if (marchOn(from === 'near' ? splitNear(to, want) : from, to, want)) { persist(); sfx('rally'); closeSheet(); toast('Your troops are on the march!'); }
    else toast('That hex is not next to your land any more.');
  };
  const byHand = () => { closeSheet(); go('raid', { tile: liveTile(t), src: from === 'near' ? undefined : from }); };
  const fill = () => { const room = atk || home || isRally(to) ? 1e9 : roomLeft(to); let left = room; for (const u of [...have].sort((a, b) => U[b].house - U[a].house)) { want[u] = Math.min(src[u], Math.max(0, Math.floor(left / U[u].house))); left -= want[u] * U[u].house; } again(); };
  const again = () => troops(from, to, want, atk);
  const lock = atk && !auto ? `<p class="hl c">Level ${liveTile(t).L} has to be won by hand ${AUTO_NEED} times before troops can take it on their own (${autoWins(liveTile(t).L)}/${AUTO_NEED}). Move troops next door, then raid it with them.</p>` : '';
  openSheet(atk ? `Take the ${tileName(t)}` : `Send troops to ${placeName(to)}`,
    `${tabs}<div id="tr-head">${head()}</div>${lock}${have.length ? `<div class="ucard slide all"><div><b>All troops</b> <small id="sl-pct">${pct()}%</small><input type="range" min="0" max="100" step="5" value="${pct()}" data-sl="all" aria-label="All troops"></div></div><div class="list">${have.map(row).join('')}</div>` : '<p>No crew there to send.</p>'}`, [
    ...(atk ? [] : [{ label: isRally(to) ? 'Send all' : 'Fill up', off: !have.length || home || (!isRally(to) && roomLeft(to) <= 0), fn: fill }]),
    ...(auto ? [{ label: `${icon(atk ? 'raid' : 'reinf', 22)} ${atk ? 'March' : 'Send'}`, cls: 'main', off: !total(), fn: go2 }] : [{ label: `${icon('raid', 22)} Raid by hand`, cls: 'main', fn: byHand }]),
    ...(atk && auto && inVoid() && !campaignActive() ? [{ label: 'Plan campaign', fn: () => {
      if (!total()) return toast('Pick crew for the campaign first.');
      routePlan = { route: [to], from: from === 'near' ? splitNear(to, want) : from, want: { ...want } };
      closeSheet(); tipBar();
    } }] : []),
  ], { wide: true, key: 'troops' + to + atk, pick: v => { if (v.startsWith('f:')) troops(v.slice(2), to, {}, atk); },
    slide: (v, n) => {
      if (v === 'all') { for (const u of have) want[u] = Math.round(src[u] * n / 100); for (const u of have) { const e = document.querySelector(`#sheet [data-sl="${u}"]`); if (e) e.value = want[u]; } }
      else want[v] = Math.min(src[v] || 0, n);
      for (const u of have) { const e = $('#sl-n-' + u); if (e) e.textContent = `${want[u] || 0}/${src[u]}`; }
      if (v !== 'all') { const e = $('#sl-pct'), a = document.querySelector('#sheet [data-sl="all"]'); if (e) e.textContent = pct() + '%'; if (a) a.value = pct(); } else $('#sl-pct').textContent = n + '%';
      $('#tr-head').innerHTML = head();
      const b = document.querySelector('#sheet .acts button.main'); if (b && auto) b.disabled = !total();
    } });
}
// Moving troops between your own places: room there, and where any extra goes.
function moveLine(from, to, want) {
  if (to === HOME) return `<p class="sub">Strength <b>${armyPower(want)}</b> coming home · ${time(marchTime(from, to))} march</p>`;
  if (isRally(to)) return `<p class="sub">Strength ${holdPower(to)} → <b>${holdPower(to) + armyPower(want)}</b> · rally point, no room limit · ${time(marchTime(from, to))} march</p>`;
  const over = Math.max(0, armyRoom(want) - Math.max(0, roomLeft(to)));
  return `<p class="sub">Strength ${holdPower(to)} → <b>${holdPower(to) + armyPower(want)}</b> · room ${Math.max(0, roomLeft(to))} of ${garrisonCap(to)} · ${time(marchTime(from, to))} march</p>${over ? `<p class="hl">${over} over its room. The extra spreads to your nearby land over the next hour. Make it a rally point to keep them together.</p>` : ''}`;
}
// The fight a march would have, worked out now: your strength with every multiplier, against theirs.
function odds(from, to, want, secs) {
  const a = atkPower(want, from, to), f = foePower(getWorld().get(to)), win = a.power >= f, P = perk();
  const why = [terrainGuard(getWorld().get(to)) > 1 ? `Terrain: defenders x${terrainGuard(getWorld().get(to))}` : '', a.sr.k > 1 ? `Surrounded ${a.sr.n}/${a.sr.of}: x${a.mul}` : `Surround it for up to x2 (${a.sr.n}/${a.sr.of})`, P.atk ? `${HEROES[S.voidChamp].name} +${Math.round(P.atk * 100)}%` : '', S.pb[from] === 'tower' ? 'Tail Tower +20%' : ''].filter(Boolean).join(' · ');
  const say = !a.base ? 'Pick who marches.' : win ? (a.power >= f * 1.4 ? 'Easy win.' : 'You win, but some crew get bonked.') : `Too weak: ${f - a.power} more strength needed.`;
  return `<div class="vs ${a.base ? win ? 'win' : 'lose' : ''}"><div><small>Yours</small><b>${a.power}</b></div><div class="mid">VS</div><div><small>Theirs</small><b>${f}</b></div></div>
    <p class="sub c">${why}<br><b>${say}</b> · ${time(secs)} march</p>`;
}

function info(t0) {
  let t = t0;
  const W = getWorld(), owned = S.world.owned, k = key(t.q, t.r), mine = !!owned[k], seen = mine || seenSet(W, owned).has(k);
  if (!seen) return openSheet('Unknown land', '<p>Fog. Claim land next to it to see what is out there.</p>');
  if (t.land === 'lake') return openSheet(TERRAIN.lake.name, `<p>${TERRAIN.lake.desc}</p>`);
  if (t.type === 'home') return inVoid()
    ? openSheet('The Black Hole', '<p>Your way home. Crew from your Yard come through here.</p>', [{ label: `${icon('reinf', 22)} Send troops`, off: !armyRoom(S.crew), fn: () => startSend(HOME) }, { label: `${icon('hole', 22)} Back to the Sprawl`, cls: 'main', fn: () => jump('home') }])
    : openSheet('Your Yard', '<p>Home sweet home. Everything starts here.</p>', [{ label: `${icon('reinf', 22)} Send troops`, off: !armyRoom(S.crew), fn: () => startSend(HOME) }, { label: 'Go home', cls: 'main', fn: () => { closeSheet(); go('yard'); } }]);
  const base = t; t = mine ? t : liveTile(t);
  const capital = capitalOf(k), name = capital ? capital.name : t.rival !== undefined ? RIVALS[t.rival].name + ' fort' : t.type === 'lair' ? t.name : t.type === 'outpost' ? RES[t.res].name + ' Outpost' : TILE[t.type].name;
  const land = VOID_TERRAIN[t.voidTerrain] || TERRAIN[t.land] || TERRAIN.meadow, pb = possumAt(k);
  let body = `<p><b>Level ${t.L}</b> · ${land.name}${mine || t.type === 'lair' ? '' : ` · <b>Strength ${foePower(base)}</b>`}</p><p>${t.rival !== undefined ? `${RIVALS[t.rival].boss}'s crew holds this. Tougher than a duck camp, with more loot.${t.up ? ` They've built it up ${t.up > 1 ? t.up + ' times' : 'once'}, so it's ${t.up > 1 ? t.up + ' levels' : 'a level'} tougher.` : ''}` : TILE[base.type].desc}</p>`;
  if (capital) body += `<div class="ucard row2">${icon('shield', 36)}<div><b>${HEROES[capital.id].name}'s echo capital</b><br><small>${capital.style}<br>Stronger fortress; its nearby forts gain a level while it stands.<br><b>${capital.won ? 'Liberation reward already earned.' : 'Liberate: ' + capital.reward + ' for good + 15 Golden Ducks.'}</b></small></div></div>`;
  else if (t.rival !== undefined && inVoid() && RIVALS[t.rival].champ) {
    const K = KINGDOMS[RIVALS[t.rival].champ];
    body += `<p class="sub"><b>${K.name}:</b> ${K.style}${kingdomAura(k, t.rival) ? ' Capital aura: an extra level of defense.' : ''}</p>`;
  }
  if (pb) body += `<div class="ucard row2">${icon('star', 30)}<div><b>${POSSUM_B[pb].name}</b><br><small>${POSSUM_B[pb].desc}${mine ? '' : ' Take the hex and it is yours.'}</small></div></div>`;
  if (t.voidTerrain || land.give || t.land === 'hill') body += `<p class="sub">${land.desc}</p>`;
  body += gardenTileInfo(t);
  if (t.flat) body += `<p class="hl">Flattened! Weak for another ${time((flatUntil(k) - Date.now()) / 1000)}.</p>`;
  if (t.type === 'outpost') body += `<p>Pays ${(0.3 * (1 + t.L * .08) * 60).toFixed(0)} ${RES[t.res].name} a minute while you hold it.</p>`;
  if (mine) return landSheet(t, !capital && t.type === 'camp' ? land.name + ' Post' : name);
  const near = canRaid(W, owned, t.q, t.r), acts = [];
  if (near && t.type !== 'lair') {
    const sr = surround(W, owned, t.q, t.r), from = nearSrc(k).length > 1 ? 'near' : bestSource(k), ready = armyRoom(poolOf(from, k)), aw = autoWins(t.L);
    if (!autoOK(base)) body += `<p class="sub">Win level ${t.L} by hand ${AUTO_NEED} times to let troops take it on their own (${Math.min(aw, AUTO_NEED)}/${AUTO_NEED}).</p>`;
    if (sr.k > 1) body += `<p class="hl"><b>Surrounded ${sr.n}/${sr.of}: x${sr.mul} crew power here</b></p>`;
    const hand = { label: `${icon('raid', 22)} Raid it yourself`, cls: autoOK(base) ? '' : 'main', fn: () => { closeSheet(); go('raid', { tile: t }); } };
    if (autoOK(base)) acts.push({ label: `${icon('reinf', 22)} Send troops`, cls: 'main', off: !ready, fn: () => troops(from, k, {}, true) }, hand);
    else acts.push(hand, { label: `${icon('reinf', 22)} Plan it`, fn: () => troops(from, k, {}, true) });
    if (!ready) body += '<p class="sub">No crew free to send. Train some at your Yard.</p>';
  } else if (near) acts.push({ label: `${icon('chess', 22)} Showdown`, cls: 'main', fn: () => { closeSheet(); go('tac', { tile: t }); } });
  body += `<p class="sub">Loot: ${costHtml(lootTotal(campFor(t)), { planks: 1e9, bolts: 1e9, snacks: 1e9 })}</p>`;
  const coming = attacksOn(k).length;
  if (coming) body += `<p class="hl">Your troops are marching here.</p>`;
  if (!near) body += `<p class="sub">Too far. Claim land next to it first.</p>`;
  openSheet(name, body, acts);
}

// The twelve old windows, spread around the Void's inner and outer reaches.
function drawGardens(g, W, seen, s) {
  const { list } = gardenRegions(W, S.world.R);
  for (const garden of list) {
    if (!garden.beacon) continue;
    const [x0,y0] = toScreen(...center(...unkey(garden.beacon)));
    if (x0 < -60 || y0 < -60 || x0 > V.W + 60 || y0 > V.H + 60) continue;
    const lit = !!(S.gardens && S.gardens[garden.id]), held = !!S.world.owned[garden.beacon], clear = seen.has(garden.beacon);
    const w = Math.max(10, Math.min(22, s*.45)), x = x0 + s*.35, y = y0 - s*.62;
    g.save();
    if (lit) glow(g,x,y,w*2.3,garden.col,.7+.16*Math.sin(V.t*2));
    g.strokeStyle = '#24152d'; g.lineWidth = 3; g.fillStyle = lit ? '#f9dd9b' : held ? garden.col : '#41354f';
    // A little pitched roof over two windows. Unseen windows remain faint map signposts.
    g.globalAlpha = clear || lit ? 1 : .58;
    g.beginPath();g.moveTo(x-w*.65,y-w*.22);g.lineTo(x,y-w*.92);g.lineTo(x+w*.65,y-w*.22);g.closePath();g.fill();g.stroke();
    g.fillStyle = '#2e2440';g.fillRect(x-w*.48,y-w*.22,w*.96,w*.95);g.strokeRect(x-w*.48,y-w*.22,w*.96,w*.95);
    g.fillStyle = lit ? '#fff7cf' : held ? garden.col : '#82728e';
    g.fillRect(x-w*.32,y-w*.05,w*.25,w*.53);g.fillRect(x+w*.07,y-w*.05,w*.25,w*.53);
    if (lit) {g.strokeStyle = '#fff4b7';g.lineWidth=2;g.strokeRect(x-w*.48,y-w*.22,w*.96,w*.95);}
    if (s>32 && (clear || lit)) {
      const size=Math.max(10,s*.24);
      txt(garden.name.replace(' Garden',''),x,y-w*1.1,size,lit?'#fff7cf':garden.col,{pill:'rgba(36,21,45,.82)'});
    }
    g.restore();
  }
}
function gardenTileInfo(t) {
  if (!inVoid()) return '';
  const garden = gardenRegions(getWorld(),S.world.R).byTile[key(t.q,t.r)];
  if (!garden) return '';
  const beacon = garden.beacon === key(t.q,t.r), lit = !!(S.gardens && S.gardens[garden.id]);
  return `<p class="sub"><i class="garden-pin" style="background:${garden.col}"></i><b>${garden.name}</b>${beacon ? ' · beacon window' : ''} · ${lit ? 'Seal restored; reward kept forever.' : garden.desc}</p>`;
}
function gardenSheet() {
  const rows = gardenProgress(getWorld(), S.world.owned, S.gardens, S.world.R), lit = rows.filter(g => g.lit).length;
  openSheet('The Twelve Fallen Gardens', `<div class="stat"><span>Garden Seals</span><b>${lit}/12</b></div>
    <p>Light a window by claiming its beacon and half of its garden's land. Every seal adds a permanent bonus and 10 Golden Ducks, even if land is lost later. Each restored window also preserves a piece of history. After chapter 18, read the recovered testimony in the Grimoire.</p>
    ${rows.map((g, i) => `<div class="ucard garden-card ${g.lit ? 'claim' : ''}"><div><i class="garden-pin" style="background:${g.col}"></i><b>${g.name}</b> <small>${g.lit ? 'Lit' : i < 6 ? 'Inner Void' : 'Outer Void'}</small><br>
      <small>${g.lit ? 'Seal collected' : `${Math.min(g.have,g.need)}/${g.need} land · ${g.beaconOwned ? 'Beacon held' : 'Beacon not held'}`}</small>
      <div class="vsbar"><i style="width:${g.lit ? 100 : Math.min(100, Math.round(g.have/g.need*100))}%;background:${g.col}"></i></div><small>${g.desc}</small></div>
      <button class="mini" data-a="p:${g.id}">Find</button></div>`).join('')}`,
    [], { wide:true, key:'gardens', pick:id => {const garden=rows.find(g=>g.id===id);if(!garden || !garden.beacon)return;closeSheet();const [x,y]=center(...unkey(garden.beacon));V.cam.x=x;V.cam.y=y;sel=garden.beacon; if(seenSet(getWorld(), S.world.owned).has(garden.beacon)) info(getWorld().get(garden.beacon)); }});
}

// ---- the black hole ----
function holeSheet() {
  if (inVoid()) return openSheet('Back to the Sprawl?', '<p>Your land here stays yours and keeps paying double while you are away.</p>', [{ label: `${icon('hole', 22)} Back to the Sprawl`, cls: 'main', fn: () => jump('home') }]);
  if (!S.hole) return openSheet('The edge of the Sprawl', `<p>Claim every hex to see what happens. ${cleared()}/${claimable()}</p>`);
  if (S.voidChamp) return openSheet('The Black Hole', '<p>The Void is on the other side, where every hex pays double. Your land here keeps paying while you are away.</p>', [{ label: `${icon('hole', 22)} Jump in`, cls: 'main', fn: () => jump('void') }]);
  pickChamp(S.heroes[0]);
}
// First jump: choose who leads you into the Void. The rest of the champions are already there, grabbing land.
function pickChamp(on) {
  const cards = HERO_ORDER.filter(hasHero).map(id => `<button class="hcard ${id === on ? 'on' : ''}" data-a="p:${id}"><img src="${heroCard(id, 48)}" width="48" height="48" alt=""><b>${HEROES[id].name}</b><small>${PERKS[id].desc}</small></button>`).join('');
  openSheet('A black hole!', `<p>It leads to the Void: a land ${voidSize()}x as big, where every hex pays double. The other champions are already there, taking land from the ducks, possums and raccoons. Each echo kingdom has a capital with its own prize and way of fighting. A Rift Chest waits on the other side.</p><p><b>Who leads you in?</b> <small>You pick once.</small></p><div class="grid heroes">${cards}</div>`,
    [{ label: `${icon('hole', 22)} Jump in with ${HEROES[on].name}`, cls: 'main', fn: () => jump('void', on) }], { wide: true, key: 'pickchamp', pick: v => pickChamp(v) });
}
function jump(to, champ) {
  closeSheet();
  const fresh = to === 'void' && !(S.rift && S.rift.dive);
  if (to === 'void' ? !enterVoid(champ) : !leaveVoid()) return;
  persist(); sfx('star'); stopSend(); go('map');
  if (fresh) playRift('dive', riftOpts({ chest: RIFT_GOLD, relic: relicName(S.rift.got) }));
  toast(to === 'void' ? (S.mapOn === 'void' && Object.keys(S.world.owned).length < 2 ? `Welcome to the Void, led by ${HEROES[S.voidChamp].name}. Send troops out from the black hole.` : 'Back in the Void.') : 'Back on the Sprawl.');
}
