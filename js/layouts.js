// Base layouts: three save slots, and ready-made plans built from whatever you own right now.
// A layout is just { id: [x, y] }. Applying one lifts every building and sets each one down at its
// saved spot, or the nearest free spot if something (a rock, a new building) is in the way.
import { GRID, B } from './data.js';
import { S } from './save.js';

const N = GRID, C = N / 2;
const isDeco = e => B[e.t].kind === 'deco';

export const PRESETS = {
  town: { name: 'Neighborhoods', desc: 'Like with like: one corner for resources, one for storage, one for your army, and turrets lined up by type.' },
  turtle: { name: 'Turtle Shell', desc: 'Rage Hall in the middle, every defense packed around it, fences all the way round. Hard to get two ducks on.' },
  keeper: { name: 'Loot Keeper', desc: 'Storage and resource buildings in the middle under the guns. Raiders leave with less.' },
  spread: { name: 'Spread Out', desc: 'Everything spaced apart with defenses covering each other. Splash attacks hit less.' },
};

// Free-space grid with the deco (rocks, trees) and anything already placed marked.
function board(skip) {
  const o = new Uint8Array(N * N);
  for (const e of S.yard) if (!skip.has(e.id)) mark(o, e.x, e.y, B[e.t].size);
  return o;
}
function mark(o, x, y, s) { for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) o[j * N + i] = 1; }
function free(o, x, y, s) {
  if (x < 1 || y < 1 || x + s > N - 1 || y + s > N - 1) return false;
  for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) if (o[j * N + i]) return false;
  return true;
}
// Nearest free spot to (x, y), searching outward in squares.
function near(o, x, y, s) {
  x = Math.round(x); y = Math.round(y);
  for (let r = 0; r < N; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    if (free(o, x + dx, y + dy, s)) return [x + dx, y + dy];
  }
  return null;
}

// Set every listed building down at its wished-for spot. Returns how many moved.
function settle(wish) {
  const lift = new Set(wish.map(w => w.e.id)), o = board(lift);
  let moved = 0;
  for (const w of wish) {
    const s = B[w.e.t].size, p = near(o, w.x, w.y, s) || [w.e.x, w.e.y];
    if (p[0] !== w.e.x || p[1] !== w.e.y) moved++;
    w.e.x = p[0]; w.e.y = p[1]; mark(o, p[0], p[1], s);
  }
  return moved;
}

export function saveSlot(i, name) {
  const pos = {};
  for (const e of S.yard) if (!isDeco(e)) pos[e.id] = [e.x, e.y];
  S.layouts[i] = { name: name || 'Layout ' + (i + 1), pos, at: Date.now() };
}
export function loadSlot(i) {
  const L = S.layouts[i];
  if (!L) return 0;
  // buildings saved in the slot first, then any built since
  const own = S.yard.filter(e => !isDeco(e));
  const wish = own.filter(e => L.pos[e.id]).map(e => ({ e, x: L.pos[e.id][0], y: L.pos[e.id][1] }))
    .concat(own.filter(e => !L.pos[e.id]).map(e => ({ e, x: e.x, y: e.y })));
  return settle(wish);
}

// Ready-made plans. Positions are worked out from what you own, so they fit any Hall level.
export function applyPreset(kind) {
  const own = S.yard.filter(e => !isDeco(e));
  const by = k => own.filter(e => B[e.t].kind === k);
  const hall = own.find(e => e.t === 'hall');
  const defs = by('def'), prod = by('prod'), store = by('store'), army = [...by('boost'), ...by('army')], fences = by('wall');
  const wish = [];
  const ring = (list, r, a0 = 0) => list.forEach((e, i) => { const s = B[e.t].size, a = a0 + i / list.length * Math.PI * 2; wish.push({ e, x: C + Math.cos(a) * r - s / 2, y: C + Math.sin(a) * r - s / 2 }); });
  if (hall) wish.push({ e: hall, x: C - 2, y: C - 2 });
  let box = 0;
  if (kind === 'town') {
    // tidy rows, each type side by side. Rows touch within a district; a lane runs between districts.
    const of = t => own.filter(e => e.t === t), row = (list, x, y, step) => list.forEach((e, i) => wish.push({ e, x: x + i * step, y }));
    row(of('lumber'), 1, 1, 2); row(of('bbq'), 1, 4, 2); row(of('scrap'), 1, 7, 2); row(store, 1, 11, 2);
    row(of('bunk'), 13, 1, 3); row(of('lawn'), 13, 5, 3); row(of('garage'), 19, 5, 3); row(of('maptable'), 17, 10, 2); row(of('lodge'), 20, 10, 2);
    row(of('fountain'), 8, 6, 2); row([...of('amp'), ...of('data')], 15, 14, 3);
    const g = of('gerald'), c = of('clap'), l = of('laser'), p = of('paint'), f = of('flak');
    row(g, 12 - g.length, 16, 2); row([...c, ...l], 12 - c.length - l.length, 18, 2); row([...p, ...f], 12 - p.length - f.length, 20, 2);
    // fences: round the Hall first, then along the front of the turrets
    const spots = []; for (let i = 9; i <= 14; i++) spots.push([i, 9], [i, 14]); for (let i = 10; i < 14; i++) spots.push([9, i], [14, i]);
    for (let i = 0; i < 11; i++) spots.push([11 - i, 22], [12 + i, 22]); for (let i = 21; i > 14; i--) spots.push([1, i], [22, i]);
    fences.forEach((e, i) => { const s = spots[i % spots.length]; wish.push({ e, x: s[0], y: s[1] }); });
    return settle(wish);
  }
  if (kind === 'turtle') {
    ring(defs, 4.2, .4); ring(store, 7.2, .2); ring(prod, 8.2, 1); ring(army, 9.3, .6); box = 6;
  } else if (kind === 'keeper') {
    ring(store, 3.6, .8); ring(prod, 5, .2); ring(defs, 7, .5); ring(army, 9.4, .1); box = 8;
  } else {
    // spread: a loose grid, defenses on every other cell
    const cells = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) cells.push([2.5 + i * 5.4, 2.5 + j * 5.4]);
    cells.sort((a, b) => Math.hypot(a[0] - C, a[1] - C) - Math.hypot(b[0] - C, b[1] - C));
    const rest = [...defs, ...store, ...prod, ...army];
    const mix = []; let d = 0, o = defs.length;
    while (mix.length < rest.length) { if (d < defs.length) mix.push(rest[d++]); if (o < rest.length) mix.push(rest[o++]); }
    mix.forEach((e, i) => { const s = B[e.t].size, c = cells[(i + 1) % cells.length], jit = i >= cells.length ? 2 : 0; wish.push({ e, x: c[0] - s / 2 + jit, y: c[1] - s / 2 + jit }); });
    box = 3.5;
  }
  // fences: a square around the middle, as far as they go, sides evenly
  const fw = [];
  if (fences.length) {
    const a = Math.round(C - box), b = Math.round(C + box - 1), spots = [];
    for (let x = a; x <= b; x++) spots.push([x, a], [x, b]);
    for (let y = a + 1; y < b; y++) spots.push([a, y], [b, y]);
    const step = Math.max(1, spots.length / fences.length);
    fences.forEach((e, i) => { const p = spots[Math.floor(i * step) % spots.length]; fw.push({ e, x: p[0], y: p[1] }); });
  }
  const moved = settle([...wish, ...fw]);
  return moved;
}
