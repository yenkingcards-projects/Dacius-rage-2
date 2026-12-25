// The living Sprawl. Rival crews hold land and march on duck camps (and sometimes on you),
// duck war parties march on your frontier, and supply carts roll between rival forts.
// Everything on the map moves in real time and you can tap a marching group to fight it.
import { S, getWorld, setNpcTick, hallLv, holdPower, loseLand, inVoid, report } from './save.js';
const spot = t => t.type === 'outpost' ? `${(RES[t.res] || { name: '' }).name} outpost` : t.type === 'stronghold' ? 'Stronghold' : 'hex';
import { key, unkey, NB, hexDist, visible } from './world.js';
import { rng, hash } from './rng.js';
import { HEROES, HERO_ORDER, POSSUM_ORDER, RES } from './data.js';

const CHAMP_COL = {
  dacius: { col: '#ff5a5a', dark: '#6a1a1a' }, twobeard: { col: '#ff9a2a', dark: '#6a3a0a' }, wheresscuba: { col: '#e8e8ee', dark: '#4a4a56' },
  barnold: { col: '#3ad86a', dark: '#145a2a' }, thrillhouse: { col: '#ff7ad0', dark: '#6a1a52' }, bbear: { col: '#a06aff', dark: '#3a1a6a' },
};
// Each echo kingdom fights differently. Speeds multiply travel time; strengths multiply war-party
// power. Rewards are permanent through the existing S.perm/fx() pipeline.
export const KINGDOMS = {
  dacius:      { name: 'Rage Keep', style: 'Rushes weak borders and sends heavy war parties.', target: 'weak', speed: .9, power: 1.25, raid: .65, expand: .65, fx: 'crew', amount: .08, reward: '+8% crew health and damage' },
  twobeard:    { name: 'Twin Thunder Towers', style: 'Races to open ground and marches 30% faster.', target: 'open', speed: .7, power: .9, raid: .4, expand: .8, fx: 'march', amount: .1, reward: '10% quicker troop marches' },
  wheresscuba: { name: 'The Silent Server', style: 'Hunts resource outposts at vulnerable borders.', target: 'resource', speed: .95, power: 1.05, raid: .55, expand: .65, fx: 'research', amount: .1, reward: '10% quicker Garage research' },
  barnold:     { name: 'Green Bastion', style: 'Fortifies strongholds and hills. Slow but sturdy armies.', target: 'fort', speed: 1.2, power: 1.2, raid: .25, expand: .7, fx: 'dmg', amount: .08, reward: '+8% turret damage' },
  thrillhouse: { name: 'The Hype Palace', style: 'Looks for crowded frontiers and challenges your guarded land.', target: 'crowd', speed: .9, power: 1.1, raid: .55, expand: .6, fx: 'loot', amount: .08, reward: '+8% raid and ambush loot' },
  bbear:       { name: 'The Cozy Den', style: 'Builds a compact camp network near its capital.', target: 'near', speed: 1.1, power: 1, raid: .2, expand: .75, fx: 'cap', amount: .1, reward: '+10% resource storage' },
};
export const RIVALS = [
  { name: 'Raccoon Rascals', short: 'Raccoons', col: '#7a7a8a', dark: '#3a3a4a', boss: 'Rocco the Bandit' },
  { name: 'Garden Gnomes', short: 'Gnomes', col: '#d8443a', dark: '#6a1a14', boss: 'Grand Gnome Gilbert' },
  { name: 'Possum Posse', short: 'Possums', col: '#c8b0d8', dark: '#5a4a6a', boss: 'Mama Possum' },
  // Past the black hole: the other champions, each with a crew of their own, grabbing land too.
  ...HERO_ORDER.map(id => ({ name: HEROES[id].name + '\'s Crew', short: HEROES[id].name, champ: id, boss: HEROES[id].name, ...CHAMP_COL[id] })),
];
export const CRITTER = i => i < 3; // raccoons, gnomes, possums: champions take land from them
// Possums put up their own buildings. Seeded by the hex, so it is the same building every time.
export function possumAt(k) {
  if (S.pb[k]) return S.pb[k];
  if (rivalOf(k) !== 2) return null;
  const t = getWorld().get(k); if (!t) return null;
  return hash(t.seed, 55) % 100 < 45 ? POSSUM_ORDER[hash(t.seed, 56) % POSSUM_ORDER.length] : null;
}
const MIN = 60e3;

function init() {
  if (inVoid()) return initVoid();
  const W = getWorld(), r = rng(hash(S.world.seed, 404)), rival = {};
  // three rival forts on ring 6, spread around the map
  const ring = [...W.values()].filter(t => t.d === 6 && t.type !== 'lair' && t.land !== 'lake').sort((a, b) => Math.atan2(a.r + a.q / 2, a.q) - Math.atan2(b.r + b.q / 2, b.q));
  const start = Math.floor(r() * ring.length);
  RIVALS.forEach((_, i) => {
    const base = ring[(start + Math.floor(i * ring.length / 3)) % ring.length];
    rival[key(base.q, base.r)] = i;
    for (const [dq, dr] of NB) { const k = key(base.q + dq, base.r + dr), t = W.get(k); if (t && t.type !== 'lair' && t.land !== 'lake' && r() < .5) rival[k] = i; }
  });
  const now = Date.now();
  S.npc = { v: 1, rival, parties: [], carts: [], flat: {}, seq: 1, nextRival: now + 40e3, nextDuck: now + 6 * MIN, nextCart: now + 90e3, log: [] };
}
// The Void: raccoon and possum land in patches, and every other champion starts with a base of their own.
function voidLayout() {
  const W = getWorld(), R = S.world.R, r = rng(hash(S.world.seed, 505)), rival = {}, capitals = {};
  const ok = t => t && t.type !== 'lair' && t.type !== 'home' && t.land !== 'lake' && t.d >= 3;
  const ringOf = d => [...W.values()].filter(t => t.d === d && ok(t)).sort((a, b) => Math.atan2(a.r + a.q / 2, a.q) - Math.atan2(b.r + b.q / 2, b.q));
  const blob = (base, i, far) => {
    rival[key(base.q, base.r)] = i;
    for (const [dq, dr] of NB) { const t = W.get(key(base.q + dq, base.r + dr)); if (ok(t) && r() < .75) { rival[key(t.q, t.r)] = i; if (far) for (const [a, b] of NB) { const u = W.get(key(t.q + a, t.r + b)); if (ok(u) && r() < .3) rival[key(u.q, u.r)] = i; } } }
  };
  for (const i of [0, 2, 0, 2, 0, 2]) { const ring = ringOf(Math.round(R * (.45 + r() * .45))); blob(ring[Math.floor(r() * ring.length)], i, true); }
  const champs = HERO_ORDER.filter(id => id !== S.voidChamp), ring = ringOf(Math.round(R * .55)), start = Math.floor(r() * ring.length);
  champs.forEach((id, j) => { const base = ring[(start + Math.floor(j * ring.length / champs.length)) % ring.length]; capitals[key(base.q, base.r)] = id; blob(base, 3 + HERO_ORDER.indexOf(id), false); for (const [dq, dr] of NB) { const t = W.get(key(base.q + dq, base.r + dr)); if (ok(t)) rival[key(t.q, t.r)] = 3 + HERO_ORDER.indexOf(id); } });
  return { rival, capitals };
}
function initVoid() {
  const { rival, capitals } = voidLayout(), now = Date.now();
  S.npc = { v: 1, void: 1, rival, capitals, crowns: {}, parties: [], carts: [], flat: {}, seq: 1, nextRival: now + 15e3, nextDuck: now + 6 * MIN, nextCart: now + 90e3, log: [] };
}
// Migrate in place: regenerate ONLY the original capital locations from the original seed,
// never replace the existing rival land, wars, carts or player territory. Old captures count too.
export function npc() {
  if (!S.npc || S.npc.v !== 1) init();
  const n = S.npc;
  if (inVoid() && !n.capitals) {
    n.capitals = voidLayout().capitals; n.crowns = n.crowns || {};
    for (const k in n.capitals) if (S.world.owned[k]) crown(n, k);
  }
  return n;
}
function crown(n, k) {
  const id = n.capitals && n.capitals[k], K = KINGDOMS[id];
  if (!K) return '';
  const crowns = n.crowns || (n.crowns = {});
  if (crowns[id]) return '';
  crowns[id] = Date.now();
  S.perm = S.perm || {}; S.perm[K.fx] = (S.perm[K.fx] || 0) + K.amount;
  S.gold += 15;
  return `${K.name} liberated! ${K.reward} for good, and 15 Golden Ducks.`;
}
export function capitalOf(k) {
  if (!inVoid()) return null;
  const n = npc(), id = n.capitals && n.capitals[k];
  return id ? { id, ...KINGDOMS[id], won: !!(n.crowns && n.crowns[id]) } : null;
}
// While their capital is held by its own crew, nearby forts gain one extra level.
export function kingdomAura(k, rival) {
  if (!inVoid() || rival < 3) return false;
  const n = npc(), id = RIVALS[rival] && RIVALS[rival].champ, [q, r] = unkey(k);
  return Object.keys(n.capitals || {}).some(c => {
    if (n.capitals[c] !== id || n.rival[c] !== rival || S.world.owned[c]) return false;
    const [a, b] = unkey(c); return hexDist(q - a, r - b) <= 2;
  });
}

export const rivalOf = k => { const n = npc(); return n.rival[k] === undefined ? -1 : n.rival[k]; };
export const flatUntil = k => npc().flat[k] || 0;
const owned = () => S.world.owned;
const frontier = () => { const W = getWorld(), out = []; for (const k in owned()) { const t = W.get(k); if (!t || t.type === 'home') continue; for (const [dq, dr] of NB) { const n = key(t.q + dq, t.r + dr); if (W.has(n) && !owned()[n]) { out.push(t); break; } } } return out; };

// Where a group is right now, in hex coordinates (fractional while marching).
export function where(p, now = Date.now()) {
  const [a, b] = unkey(p.from), [c, d] = unkey(p.to), k = Math.max(0, Math.min(1, (now - p.t0) / (p.eta - p.t0)));
  const e = k * k * (3 - 2 * k) * .15 + k * .85; // a little ease at start and end
  return [a + (c - a) * e, b + (d - b) * e, k];
}
export const partyPower = () => Math.round(8 + Object.keys(owned()).length * 2 + hallLv() * 5);

function send(kind, from, to, power, now) {
  const n = npc(), W = getWorld(), dist = hexDist(...unkey(from).map((v, i) => v - unkey(to)[i]));
  const trait = n.void && kind !== 'duck' && KINGDOMS[RIVALS[kind]?.champ];
  const p = { id: n.seq++, kind, from, to, t0: now, eta: now + Math.round((70 + dist * 45 + Math.random() * 40) * 1000 * (trait ? trait.speed : 1)), power: Math.round(power * (trait ? trait.power : 1)) };
  n.parties.push(p);
  return p;
}

// Exposed pure scoring for balance tests; different map layouts give different best targets.
export function kingdomScore(id, tile, ownedTarget, defenders = 0, nearby = 0, distance = 0) {
  const K = KINGDOMS[id]; if (!K) return 0;
  switch (K.target) {
    case 'weak': return ownedTarget ? 4 + Math.max(0, 5 - defenders / 35) : 0;
    case 'open': return ownedTarget ? -1 : tile.type === 'camp' ? 4 : 1;
    case 'resource': return tile.type === 'outpost' ? 7 : tile.land === 'rocky' || tile.land === 'orchard' ? 3 : 0;
    case 'fort': return tile.type === 'stronghold' ? 7 : tile.land === 'hill' ? 4 : 0;
    case 'crowd': return ownedTarget ? 3 + nearby * 2 : nearby;
    case 'near': return Math.max(0, 7 - distance * 1.25) + (tile.type === 'outpost' ? 1 : 0);
  }
  return 0;
}
function voidMove(n, W, own, busy, mine) {
  const rk = Object.keys(n.rival), count = rk.length, sides = [...new Set(Object.values(n.rival))];
  // Pick a faction first so a large kingdom cannot monopolize every move. Try alternatives
  // when that kingdom's entire frontier is busy. Keep the old one-third territorial soft cap.
  const offset = Math.floor(Math.random() * sides.length);
  for (let i = 0; i < sides.length; i++) {
    const side = sides[(i + offset) % sides.length], id = RIVALS[side].champ, K = KINGDOMS[id];
    const cap = Object.keys(n.capitals || {}).find(k => n.capitals[k] === id);
    const [cq, cr] = cap ? unkey(cap) : [0, 0];
    const attack = (K ? K.raid : .4) * (cap && own[cap] ? .5 : 1), attacksPlayer = mine >= 5 && Math.random() < attack;
    let best = null, score = -Infinity;
    for (const from of rk) {
      if (n.rival[from] !== side) continue;
      const [q, r] = unkey(from);
      for (const [dq, dr] of NB) {
        const to = key(q + dq, r + dr), t = W.get(to), foe = n.rival[to], player = !!own[to];
        if (!t || busy.has(to) || t.land === 'lake' || t.type === 'home' || t.type === 'lair') continue;
        if (foe !== undefined && !(CRITTER(foe) && !CRITTER(side))) continue;
        // Capital hexes never change hands between NPCs: the player has a stable target
        // even after returning to the original Sprawl for a long time.
        if (!player && n.capitals && n.capitals[to] && n.capitals[to] !== id) continue;
        if (!player && foe === undefined && !CRITTER(side) && count > W.size / 3) continue;
        if (player && !attacksPlayer) continue;
        const nb = player ? NB.filter(([a, b]) => own[key(t.q + a, t.r + b)]).length : 0;
        const v = Math.random() * 5 + kingdomScore(id, t, player, player ? holdPower(to) : 0, nb, hexDist(t.q - cq, t.r - cr));
        if (v > score) { score = v; best = { from, to, side }; }
      }
    }
    if (best) return best;
  }
  return null;
}

function tick(now) {
  const n = npc(), W = getWorld(), notes = [];
  if (S.tut < 99) return notes;
  const own = owned(), mine = Object.keys(own).length;
  // arrivals
  for (const p of n.parties.slice()) {
    if (now < p.eta) continue;
    n.parties.splice(n.parties.indexOf(p), 1);
    const t = W.get(p.to); if (!t) continue;
    const who = p.kind === 'duck' ? 'A duck war party' : 'The ' + RIVALS[p.kind].name;
    if (own[p.to]) {
      if (t.type === 'home') { S.nextRaid = Math.min(S.nextRaid, Math.max(now, (S.raidAt || 0) + 20 * 60e3)); notes.push(who + ' reached your Yard!'); continue; } // never sooner than 20 minutes after the last raid
      let strong = 0, nb = 0;
      for (const [dq, dr] of NB) { const k = key(t.q + dq, t.r + dr); if (own[k]) { nb++; if (W.get(k).type === 'stronghold') strong++; } }
      const nap = S.pb[p.to] === 'nap' || NB.some(([dq, dr]) => S.pb[key(t.q + dq, t.r + dr)] === 'nap');
      const hold = Math.min(.92, .4 + .22 * strong + .05 * nb + (t.land === 'hill' ? .2 : 0) + (t.type === 'stronghold' ? .25 : 0) + (nap ? .25 : 0));
      // a garrison fights for the hex: match the party's strength by a bit and it always holds
      const g = S.garrison[p.to], G = holdPower(p.to), safe = G >= p.power * 1.2;
      if (safe || Math.random() < Math.min(.95, hold + .6 * G / p.power)) {
        const gone = {}, at = { ...(g || {}) };
        if (G) { const f = Math.min(.6, .33 * p.power / G); for (const u in g) { const n = Math.min(g[u], Math.floor(g[u] * f + Math.random())); g[u] -= n; if (n) gone[u] = n; } }
        report({ kind: 'held', k: p.to, where: spot(t), foe: who, sent: G ? at : null, lost: gone, mine: G, enemy: p.power, note: G ? 'Your troops held the line.' : 'Your land held them off, with no troops on it.' });
      } else {
        const at = { ...(S.garrison[p.to] || {}) }, gone = {};
        for (const u in at) { const n = at[u] - Math.ceil(at[u] / 2); if (n) gone[u] = n; }
        loseLand(p.to);
        if (p.kind !== 'duck') n.rival[p.to] = p.kind;
        report({ kind: 'lost', k: p.to, where: spot(t), foe: who, sent: Object.keys(at).length ? at : null, lost: gone, mine: G, enemy: p.power, note: Object.keys(at).length ? 'The rest of your troops there made it home. Raid it to win it back.' : 'Raid it to win it back.' });
      }
    } else if (p.kind !== 'duck') {
      const champ = !CRITTER(p.kind), held = n.rival[p.to];
      // a rival crew smashes a duck camp: it's flattened for 10 minutes, and sometimes they keep it
      if (held === undefined) {
        n.flat[p.to] = now + 10 * MIN;
        if (Math.random() < (champ ? (n.void ? KINGDOMS[RIVALS[p.kind].champ].expand : .6) : .35) && t.type !== 'lair' && (champ || t.type !== 'stronghold')) n.rival[p.to] = p.kind;
        if (!champ && visible(own, t.q, t.r)) notes.push(`The ${RIVALS[p.kind].short} flattened a duck camp. It's weak for 10 minutes.`);
      } else if (champ && CRITTER(held) && Math.random() < .55) {
        // champions push the raccoons and possums out too
        n.rival[p.to] = p.kind; if (n.up) delete n.up[p.to];
        if (visible(own, t.q, t.r)) notes.push(`${RIVALS[p.kind].short} took a hex from the ${RIVALS[held].short}.`);
      }
    }
  }
  for (const k in n.flat) if (n.flat[k] < now) delete n.flat[k];
  n.carts = n.carts.filter(c => c.eta > now);
  // rivals march on their neighbours
  if (now >= n.nextRival) {
    n.nextRival = now + (n.void ? 30 + Math.random() * 25 : 80 + Math.random() * 80) * 1000;
    const rk = Object.keys(n.rival), busy = new Set(n.parties.map(p => p.to));
    if (rk.length && n.parties.filter(p => p.kind !== 'duck').length < (n.void ? 7 : 3)) {
      if (n.void) {
        const move = voidMove(n, W, own, busy, mine);
        if (move) {
          const { from, to, side } = move;
          const p = send(side, from, to, own[to] ? partyPower() + 4 : 10, now);
          if (own[to]) report({ kind: 'warn', k: to, where: spot(W.get(to)), foe: 'The ' + RIVALS[side].name, eta: p.eta, read: 1 });
        }
      } else for (let tries = 0; tries < 12; tries++) {
        const from = rk[Math.floor(Math.random() * rk.length)], [q, r] = unkey(from), [dq, dr] = NB[Math.floor(Math.random() * 6)];
        const to = key(q + dq, r + dr), t = W.get(to);
        const foe = n.rival[to], mine2 = n.rival[from];
        if (!t || busy.has(to) || (foe !== undefined && !(CRITTER(foe) && !CRITTER(mine2))) || t.land === 'lake' || t.type === 'home' || t.type === 'lair') continue;
        // champions stop grabbing duck camps once they hold a third of the Void, so there is plenty left for you
        if (foe === undefined && !own[to] && !CRITTER(mine2) && rk.length > W.size / 3) continue;
        if (own[to] && (mine < 5 || Math.random() < .6)) continue;
        send(n.rival[from], from, to, own[to] ? partyPower() + 4 : 10, now);
        if (own[to]) report({ kind: 'warn', k: to, where: spot(t), foe: 'The ' + RIVALS[n.rival[from]].name, eta: n.parties[n.parties.length - 1].eta, read: 1 });
        break;
      }
    }
  }
  // ducks march on your frontier once you have some land
  if (now >= n.nextDuck) {
    n.nextDuck = now + (7 + Math.random() * 5) * MIN;
    const fr = frontier();
    if (mine >= 4 && fr.length && n.parties.filter(p => p.kind === 'duck').length < 2) {
      const t = fr[Math.floor(Math.random() * fr.length)];
      // start from a duck camp 3 hexes out, roughly away from home
      let best = null, bs = -1;
      for (const c of W.values()) {
        const d = hexDist(c.q - t.q, c.r - t.r);
        if (d < 2 || d > 3 || own[key(c.q, c.r)] || n.rival[key(c.q, c.r)] !== undefined || c.type === 'home') continue;
        const s = c.d + Math.random(); if (s > bs) { bs = s; best = c; }
      }
      if (best) { send('duck', key(best.q, best.r), key(t.q, t.r), partyPower(), now); report({ kind: 'warn', k: key(t.q, t.r), where: spot(t), foe: 'A duck war party', eta: n.parties[n.parties.length - 1].eta, read: 1 }); }
    }
  }
  // supply carts between rival forts
  if (now >= n.nextCart) {
    n.nextCart = now + (3 + Math.random() * 3) * MIN;
    const rk = Object.keys(n.rival);
    if (rk.length >= 2 && !n.carts.length) {
      const a = rk[Math.floor(Math.random() * rk.length)];
      const b = rk.filter(k => k !== a && n.rival[k] === n.rival[a]).concat(rk.filter(k => k !== a))[0];
      if (b) n.carts.push({ id: n.seq++, kind: n.rival[a], from: a, to: b, t0: now, eta: now + 150e3, power: Math.round(partyPower() * .7), loot: Math.round(120 * Math.pow(hallLv() + 1, 1.6)) });
    }
  }
  buildUp(n, W, own, now, notes);
  return notes;
}
setNpcTick(tick);

// Rivals build up their forts as time goes by: every so often one of their forts gains a level, up to +2 (+3 past the
// black hole), and you see it on the map. Time away counts for a few upgrades at most, so coming back after days
// off doesn't mean a wall of maxed forts. Only their forts get tougher: the ducks that raid your Yard don't.
const UP_GAP = 30 * MIN, UP_GAP_VOID = 20 * MIN, UP_MAX = 2, UP_MAX_VOID = 3, UP_CATCH = 4;
export const fortUp = k => { const u = S.npc && S.npc.up; return (u && S.npc.rival[k] !== undefined && u[k]) || 0; };
function buildUp(n, W, own, now, notes) {
  const gap = n.void ? UP_GAP_VOID : UP_GAP, max = n.void ? UP_MAX_VOID : UP_MAX;
  n.up = n.up || {}; if (!n.nextUp) n.nextUp = now + gap;
  let done = 0, seen = 0;
  while (now >= n.nextUp && done < UP_CATCH) {
    n.nextUp += gap; done++;
    const ks = Object.keys(n.rival).filter(k => (n.up[k] || 0) < max && W.get(k)); if (!ks.length) break;
    const near = ks.filter(k => { const [q, r] = unkey(k); return visible(own, q, r); });
    const pool = near.length && Math.random() < .5 ? near : ks, k = pool[Math.floor(Math.random() * pool.length)];
    n.up[k] = (n.up[k] || 0) + 1; if (near.includes(k)) seen++;
  }
  if (now >= n.nextUp) n.nextUp = now + gap;
  for (const k in n.up) if (n.rival[k] === undefined) delete n.up[k];
  if (seen) notes.push(seen > 1 ? `Rivals built up ${seen} forts near your land.` : 'A rival built up a fort near your land.');
}

// Called after a field battle. Win removes the group.
export function beat(id) {
  const n = npc();
  n.parties = n.parties.filter(p => p.id !== id);
  n.carts = n.carts.filter(c => c.id !== id);
}
export function claimed(k) { const n = npc(); delete n.rival[k]; delete n.flat[k]; if (n.up) delete n.up[k]; return inVoid() ? crown(n, k) : ''; }
export const groupById = id => { const n = npc(); return n.parties.find(p => p.id === id) || n.carts.find(c => c.id === id) || null; };

// Ambient life: duck patrols wander between camps you can see. Pure function of time, no state.
export function patrols(W, now) {
  const out = [], r = rng(hash(S.world.seed, 99)), big = inVoid(), span = big ? 28 : 16;
  for (let i = 0; i < (big ? 22 : 10); i++) {
    const q = Math.round((r() - .5) * span), rr = Math.round((r() - .5) * span), [dq, dr] = NB[Math.floor(r() * 6)];
    const per = 14 + r() * 10, ph = (now / 1000 / per + r()) % 2, k = ph < 1 ? ph : 2 - ph;
    out.push([q + dq * k, rr + dr * k, (ph < 1 ? 1 : -1) * Math.sign(dq || 1)]);
  }
  return out;
}
