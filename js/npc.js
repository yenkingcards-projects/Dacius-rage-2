// The living Sprawl. Rival crews hold land and march on duck camps (and sometimes on you),
// duck war parties march on your frontier, and supply carts roll between rival forts.
// Everything on the map moves in real time and you can tap a marching group to fight it.
import { S, getWorld, setNpcTick, hallLv, holdPower, loseLand } from './save.js';
import { key, unkey, NB, hexDist, visible } from './world.js';
import { rng, hash } from './rng.js';

export const RIVALS = [
  { name: 'Raccoon Rascals', short: 'Raccoons', col: '#7a7a8a', dark: '#3a3a4a', boss: 'Rocco the Bandit' },
  { name: 'Garden Gnomes', short: 'Gnomes', col: '#d8443a', dark: '#6a1a14', boss: 'Grand Gnome Gilbert' },
  { name: 'Possum Posse', short: 'Possums', col: '#c8b0d8', dark: '#5a4a6a', boss: 'Mama Possum' },
];
const MIN = 60e3;

function init() {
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
export function npc() { if (!S.npc || S.npc.v !== 1) init(); return S.npc; }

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
  const p = { id: n.seq++, kind, from, to, t0: now, eta: now + (70 + dist * 45 + Math.random() * 40) * 1000, power };
  n.parties.push(p);
  return p;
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
      if (t.type === 'home') { S.nextRaid = Math.min(S.nextRaid, now); notes.push(who + ' reached your Yard!'); continue; }
      let strong = 0, nb = 0;
      for (const [dq, dr] of NB) { const k = key(t.q + dq, t.r + dr); if (own[k]) { nb++; if (W.get(k).type === 'stronghold') strong++; } }
      const hold = Math.min(.92, .4 + .22 * strong + .05 * nb + (t.land === 'hill' ? .2 : 0) + (t.type === 'stronghold' ? .25 : 0));
      // a garrison fights for the hex: match the party's strength by a bit and it always holds
      const g = S.garrison[p.to], G = holdPower(p.to), safe = G >= p.power * 1.2;
      if (safe || Math.random() < Math.min(.95, hold + .6 * G / p.power)) {
        let lost = 0;
        if (G) { const f = Math.min(.6, .33 * p.power / G); for (const u in g) { const n = Math.min(g[u], Math.floor(g[u] * f + Math.random())); g[u] -= n; lost += n; } }
        notes.push(G ? `Your outpost beat ${who.replace(/^(A|The)/, m => m.toLowerCase())}!${lost ? ` ${lost} crew bonked.` : ' Nobody got bonked.'}` : `${who} hit your land and got pushed back.`);
      } else {
        loseLand(p.to);
        if (p.kind !== 'duck') n.rival[p.to] = p.kind;
        notes.push(`${who} took one of your hexes. Raid it to win it back.`);
      }
    } else if (p.kind !== 'duck') {
      // a rival crew smashes a duck camp: it's flattened for 10 minutes, and sometimes they keep it
      if (n.rival[p.to] === undefined) {
        n.flat[p.to] = now + 10 * MIN;
        if (Math.random() < .35 && t.type !== 'lair' && t.type !== 'stronghold') n.rival[p.to] = p.kind;
        if (visible(own, t.q, t.r)) notes.push(`The ${RIVALS[p.kind].short} flattened a duck camp. It's weak for 10 minutes.`);
      }
    }
  }
  for (const k in n.flat) if (n.flat[k] < now) delete n.flat[k];
  n.carts = n.carts.filter(c => c.eta > now);
  // rivals march on their neighbours
  if (now >= n.nextRival) {
    n.nextRival = now + (80 + Math.random() * 80) * 1000;
    const rk = Object.keys(n.rival), busy = new Set(n.parties.map(p => p.to));
    if (rk.length && n.parties.filter(p => p.kind !== 'duck').length < 3) {
      for (let tries = 0; tries < 12; tries++) {
        const from = rk[Math.floor(Math.random() * rk.length)], [q, r] = unkey(from), [dq, dr] = NB[Math.floor(Math.random() * 6)];
        const to = key(q + dq, r + dr), t = W.get(to);
        if (!t || busy.has(to) || n.rival[to] !== undefined || t.land === 'lake' || t.type === 'home' || t.type === 'lair') continue;
        if (own[to] && (mine < 5 || Math.random() < .6)) continue;
        send(n.rival[from], from, to, own[to] ? partyPower() + 4 : 10, now);
        if (own[to]) notes.push(`The ${RIVALS[n.rival[from]].short} are marching on your land! Check the Sprawl.`);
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
      if (best) { send('duck', key(best.q, best.r), key(t.q, t.r), partyPower(), now); notes.push('A duck war party is marching on your land! Check the Sprawl.'); }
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
  return notes;
}
setNpcTick(tick);

// Called after a field battle. Win removes the group.
export function beat(id) {
  const n = npc();
  n.parties = n.parties.filter(p => p.id !== id);
  n.carts = n.carts.filter(c => c.id !== id);
}
export function claimed(k) { const n = npc(); delete n.rival[k]; delete n.flat[k]; }
export const groupById = id => { const n = npc(); return n.parties.find(p => p.id === id) || n.carts.find(c => c.id === id) || null; };

// Ambient life: duck patrols wander between camps you can see. Pure function of time, no state.
export function patrols(W, now) {
  const out = [], r = rng(hash(S.world.seed, 99));
  for (let i = 0; i < 10; i++) {
    const q = Math.round((r() - .5) * 16), rr = Math.round((r() - .5) * 16), [dq, dr] = NB[Math.floor(r() * 6)];
    const per = 14 + r() * 10, ph = (now / 1000 / per + r()) % 2, k = ph < 1 ? ph : 2 - ph;
    out.push([q + dq * k, rr + dr * k, (ph < 1 ? 1 : -1) * Math.sign(dq || 1)]);
  }
  return out;
}
