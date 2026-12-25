// Showdown: the turn-based tactics rules. A 9 x 12 board, your champions and crew against a duck squad.
// No DOM and seeded, so fights can be simulated (test/tactics.mjs). The screen lives in showdown.js.
import { HEROES, U, DUCKS } from './data.js';
import { rng } from './rng.js';
import { VOID_BOSSES } from './endgame.js';

export const BW = 9, BH = 12, MAX_TEAM = 6;
// cost: steps to enter. avo: harder to hit. def: less damage. heal: share of health back each turn.
export const GROUND = {
  '.': { name: 'Grass', cost: 1, avo: 0, def: 0 }, F: { name: 'Forest', cost: 2, avo: 20, def: 1 }, M: { name: 'Hill', cost: 3, avo: 30, def: 2 },
  T: { name: 'Fort', cost: 1, avo: 20, def: 2, heal: .1 }, W: { name: 'Pond', cost: 99, avo: 0, def: 0 }, '#': { name: 'Rock', cost: 99, avo: 0, def: 0 },
};
// Muscle beats Gadget, Gadget beats Trick, Trick beats Muscle: +15 hit and +2 damage, and the reverse.
export const KINDS = { muscle: { name: 'Muscle', beats: 'gadget', col: '#e8402a' }, gadget: { name: 'Gadget', beats: 'trick', col: '#3a8ae0' }, trick: { name: 'Trick', beats: 'muscle', col: '#3ab048' } };
// Gang up: each friend standing next to the target adds hit and damage, for both sides (two friends at most).
// Brace: a unit that ends its turn without attacking takes less damage until its next turn.
export const GANG = { hit: 10, dmg: 1, max: 2 }, BRACE = 2;
const C = (kind, hp, pow, skl, spd, def, mov, rng = [1, 1], o) => ({ kind, hp, pow, skl, spd, def, mov, rng, ...o });
export const CLASS = {
  dacius: C('muscle', 23, 9, 7, 7, 5, 5), twobeard: C('muscle', 27, 9, 5, 4, 8, 4), wheresscuba: C('gadget', 19, 8, 9, 8, 3, 5, [1, 2]),
  barnold: C('gadget', 20, 10, 7, 5, 4, 4, [2, 3]), thrillhouse: C('trick', 21, 8, 10, 10, 4, 6), bbear: C('trick', 20, 8, 7, 9, 4, 6, [1, 1], { fly: 1 }),
  hooper: C('trick', 17, 6, 6, 7, 3, 5), sniper: C('gadget', 15, 8, 8, 6, 2, 5, [2, 2]), skater: C('trick', 18, 7, 6, 9, 3, 7), gearbot: C('muscle', 17, 10, 4, 6, 2, 5), bruiser: C('muscle', 25, 9, 3, 3, 6, 4),
  medic: C('gadget', 16, 0, 5, 5, 2, 5, [1, 1], { heal: 11 }), monarch: C('trick', 17, 7, 6, 8, 2, 6, [1, 1], { fly: 1 }), balloon: C('gadget', 16, 8, 6, 5, 2, 5, [1, 2]), tank: C('muscle', 32, 10, 2, 1, 10, 3), kite: C('trick', 22, 9, 5, 7, 4, 6, [1, 1], { fly: 1 }),
  waddler: C('trick', 15, 5, 3, 4, 2, 5), honker: C('muscle', 22, 8, 2, 2, 4, 4), gunner: C('gadget', 14, 6, 5, 4, 1, 5, [2, 2]), drake: C('trick', 16, 6, 4, 7, 2, 6, [1, 1], { fly: 1 }), tosser: C('gadget', 16, 7, 4, 3, 2, 4, [1, 2]), knight: C('muscle', 21, 8, 4, 2, 7, 4),
};
// Chance in % that each stat goes up when a champion levels.
const GROW = { dacius: [80, 60, 45, 45, 35], twobeard: [95, 55, 30, 25, 55], wheresscuba: [65, 50, 65, 55, 25], barnold: [65, 70, 50, 30, 30], thrillhouse: [65, 50, 65, 65, 30], bbear: [75, 45, 45, 60, 35] };
export const STATS = ['hp', 'pow', 'skl', 'spd', 'def'], STAT_NAME = { hp: 'HP', pow: 'Power', skl: 'Skill', spd: 'Speed', def: 'Guard' };

// up: a champion's saved { lv, xp, add: {hp, ...} }
export function heroUnit(id, up) { const c = CLASS[id], a = (up && up.add) || {}; const u = base(id, c, 'crew'); u.hero = true; u.hid = id; u.name = HEROES[id].name; u.lv = (up && up.lv) || 1; u.xp = (up && up.xp) || 0; for (const s of STATS) u[s] += a[s] || 0; u.max = u.hp; return u; }
export function crewUnit(type, lv = 1, lawn = 1) { const u = base(type, CLASS[type], 'crew'), k = (lv - 1) * 2 + (lawn - 1) * 1.2; u.name = U[type].name; u.lv = 1 + Math.round(k); bump(u, k); return u; }
export function duckUnit(type, L, boss) {
  const u = base(type, CLASS[type], 'duck'); u.name = DUCKS[type].name; u.lv = L; bump(u, L - 1, .24);
  if (boss) { u.boss = true; u.name = boss; u.hp += 10 + L; u.skl += 3; u.spd += 2; u.rng = [1, 2]; u.hold = true; }
  u.max = u.hp; return u;
}
function base(type, c, side) { return { type, side, hid: null, hero: false, kind: c.kind, hp: c.hp, max: c.hp, pow: c.pow, skl: c.skl, spd: c.spd, def: c.def, mov: c.mov, rng: c.rng, heal: c.heal || 0, fly: !!c.fly, x: 0, y: 0, acted: false, dead: false, lv: 1, xp: 0 }; }
function bump(u, k, d = .36) { u.hp = Math.round(u.hp + 1.25 * k); u.pow += Math.round(.5 * k); u.skl += Math.round(.4 * k); u.spd += Math.round(.33 * k); u.def += Math.round(d * k); if (u.heal) u.heal += Math.round(k); u.max = u.hp; }
export function levelUp(id, up, r) {
  const g = GROW[id], got = {}; let n = 0; STATS.forEach((s, i) => { if (r() * 100 < g[i]) { got[s] = 1; n++; } });
  if (!n) got[STATS[Math.floor(r() * 5)]] = 1;
  up.lv++; up.add = up.add || {}; for (const s in got) up.add[s] = (up.add[s] || 0) + 1; return got;
}

export function makeBoard(seed) {
  for (let t = 0; ; t++) {
    const r = rng(seed + t * 7919), m = Array.from({ length: BH }, () => Array(BW).fill('.')); r(); r();
    const blob = (c, n, size) => { for (let i = 0; i < n; i++) { let x = Math.floor(r() * BW), y = 2 + Math.floor(r() * (BH - 4)); for (let k = 0; k < size; k++) { if (m[y][x] === '.') m[y][x] = c; if (r() < .5) x = Math.max(0, Math.min(BW - 1, x + (r() < .5 ? 1 : -1))); else y = Math.max(2, Math.min(BH - 3, y + (r() < .5 ? 1 : -1))); } } };
    blob('W', 1 + Math.floor(r() * 2), 5); blob('#', 2, 2); blob('F', 5, 3); blob('M', 2, 2);
    for (const y of [4, 8]) m[y][1 + Math.floor(r() * (BW - 2))] = 'T';
    for (let x = 3; x < 6; x++) for (let y = 0; y < 2; y++) m[y][x] = '.'; m[0][4] = 'T';
    const d = flood(m, 4, BH - 1, 99, false, () => false); // everyone can walk to the boss
    if (d.has(4) && [0, 2, 6, 8].every(x => d.has((BH - 2) * BW + x) && d.has(BW + x))) return m;
  }
}
// Distinct Echo arenas, not reskins of the same field. The fixed open border and
// split central lanes guarantee a walkable path; the seed mirrors each arena and
// scatters some cover without ever blocking a lane or the shared charge/anchor cells.
const ECHO_BOARDS = {
  garden: [
    '....T....','.........','.FFF.FFF.','..F...F..','......T..',
    '.F#F.F#F.','....T....','.F.F.F.F.','..T......','..FFF....','.........','.........',
  ],
  shard: [
    '....T....','.........','.#M...M#.','.#M.M.M#.','..M.T....',
    '.###.###.','....T....','.#M...M#.','.#M.T.M#.','..M...M..','.........','.........',
  ],
  mirror: [
    '....T....','.........','.WW...WW.','.WW.F.WW.','..F.T....',
    '..W...W..','..W.T.W..','..W...W..','....T....','.WW...WW.','.........','.........',
  ],
  cinder: [
    '....T....','.........','..#...#..','..#T.T#..','..#...#..',
    '.F..M....','..#.T.#..','..#...#..','..#T.T#..','..#...#..','.........','.........',
  ],
};
export function makeEchoBoard(seed, id) {
  const rows = ECHO_BOARDS[id]; if (!rows) return makeBoard(seed);
  const r = rng(seed), m = rows.map(row => [...row]); r(); const flip = r() < .5;
  if (flip) for (const row of m) row.reverse();
  for (let y = 2; y < BH - 2; y++) for (let x = 0; x < BW; x++) {
    if (m[y][x] === '.' && r() < .12 && !(x === 4 && y >= 5 && y <= 7)) m[y][x] = id === 'shard' || id === 'cinder' ? 'M' : 'F';
  }
  return m;
}
// Movement: cheapest cost to each tile, plus where we came from. block(x, y) = can't pass.
export function flood(m, sx, sy, mov, fly, block) {
  const out = new Map([[sy * BW + sx, { c: 0, p: -1 }]]), q = [[0, sx, sy]];
  while (q.length) {
    q.sort((a, b) => a[0] - b[0]); const [c, x, y] = q.shift(); if (out.get(y * BW + x).c < c) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= BW || b >= BH || block(a, b)) continue;
      const g = m[b][a], k = c + (fly ? (g === '#' ? 99 : 1) : GROUND[g].cost); if (k > mov) continue;
      const o = out.get(b * BW + a); if (o && o.c <= k) continue; out.set(b * BW + a, { c: k, p: y * BW + x }); q.push([k, a, b]);
    }
  }
  return out;
}
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inR = (u, d) => d >= u.rng[0] && d <= u.rng[1];

export class Tactics {
  // o: { seed, level, team: [units], boss: name or null }
  constructor(o) {
    this.r = rng(o.seed + 13); this.r(); this.level = o.level; this.m = o.expedition ? makeEchoBoard(o.seed, o.expedition.realm.id) : makeBoard(o.seed); this.units = []; this.turn = 1; this.over = false; this.win = false; this.boss = o.boss || null; this.lost = []; this.bossRule = VOID_BOSSES[this.boss] || null; this.bossStage = this.bossRule ? 1 : 0; this.echoRule = o.echoRule || o.expedition?.rule?.id || null;
    this.echo = o.expedition || null; this.echoRules = new Set([this.echoRule, this.echo?.extra?.id].filter(Boolean));
    this.echoObjective = this.echo?.objective || null; this.anchor = this.echoObjective?.id === 'anchor' ? { x: 4, y: 6, progress: 0 } : null;
    this.echoRounds = 0; this.reinforcements = 0;
    const spots = [[4, 10], [3, 11], [5, 11], [2, 10], [6, 10], [4, 11], [1, 11], [7, 11]]; let i = 0;
    for (const u of o.team) { while (!this.open(...spots[i])) i++; [u.x, u.y] = spots[i++]; this.units.push(u); }
    const L = o.level, kinds = ['waddler', 'gunner']; if (L >= 2) kinds.push('honker'); if (L >= 3) kinds.push('drake'); if (L >= 4) kinds.push('tosser'); if (L >= 6) kinds.push('knight');
    const n = Math.min(9, Math.max(3, o.team.length + (L >= 2 ? 1 : 0) + (L >= 5 ? 1 : 0) + (L >= 9 ? 1 : 0) - (L === 1 ? 1 : 0)));
    const put = (u, y0, y1) => { for (let k = 0; k < 200; k++) { const x = Math.floor(this.r() * BW), y = y0 + Math.floor(this.r() * (y1 - y0 + 1)); if (this.open(x, y)) { u.x = x; u.y = y; this.units.push(u); return; } } };
    if (this.boss) { const b = duckUnit(this.bossRule?.type || (L >= 8 ? 'knight' : 'honker'), L, this.boss); if (this.bossRule) this.applyBoss(b, this.bossRule.initial); b.x = 4; b.y = 0; this.units.push(b); }
    for (let k = 0; k < n; k++) { const u = duckUnit(kinds[k < 2 ? k % kinds.length : Math.floor(this.r() * kinds.length)], L + (L >= 3 && k % 3 !== 2 ? 1 + Math.floor(L / 5) : 0)); u.hold = k % 2 === 0; put(u, k % 2 ? 2 : 0, k % 2 ? 4 : 2); }
    this.units.forEach((u, n) => { u.id = n; u.ox = this.r() - .5; });
    this.par = 8 + Math.floor(n / 2);
    for (const u of this.side('duck')) this.applyEcho(u);
    if (this.echoRules.has('fog')) this.m = this.m.map(row => row.map(c => c === 'T' ? '.' : c));
    if (this.echo?.attune === 'stride') for (const u of this.side('crew')) u.mov++;
    if (this.echoObjective?.id === 'survive') this.par = Math.max(this.par, this.echoObjective.rounds + 1);
  }
  applyEcho(u) {
    if (this.echoRules.has('quick')) { u.mov++; u.spd += 2; }
    if (this.echoRules.has('armored')) u.def += 2;
    if (this.echoRules.has('fog')) u.skl += 2;
    if (this.echoRules.has('press') || ['anchor', 'survive'].includes(this.echoObjective?.id)) u.hold = false;
  }
  spawnEchoReinforcements() {
    let spawned = 0;
    const spots = [[0,0],[8,0],[4,0],[1,1],[7,1],[3,0],[5,0],[2,0],[6,0]];
    const wave = this.turn === 3 ? ['drake', 'gunner'] : ['knight', 'tosser'];
    if (this.echo.route === 'fracture') wave.push('honker');
    for (const type of wave) {
      const spot = spots.find(([x,y]) => this.open(x,y)); if (!spot) break;
      const u = duckUnit(type, this.level);
      [u.x,u.y] = spot; u.id = this.units.length; u.ox = this.r() - .5;
      this.applyEcho(u); u.hold = false; u.px = u.x; u.py = u.y; u.hit = 0; u.walk = 0; u.face = 1;
      this.units.push(u); spawned++;
    }
    this.reinforcements += spawned; return spawned;
  }
  objectiveStatus() {
    if (this.anchor) return `Anchor ${this.anchor.progress}/${this.echoObjective.hold} rounds`;
    if (this.echoObjective?.id === 'survive') return `Survived ${this.echoRounds}/${this.echoObjective.rounds} rounds`;
    if (this.echoObjective?.id === 'boss') return this.bossTitle() || 'Beat the Warden';
    return `${this.side('duck').length} ducks left`;
  }
  tickEchoRound() {
    if (!this.echo || this.over) return;
    this.echoRounds++;
    if (this.anchor) {
      const a = this.anchor, occupant = this.at(a.x,a.y);
      const safe = occupant?.side === 'crew' && !this.side('duck').some(u => dist(a,u) <= 1);
      a.progress = safe ? a.progress + 1 : 0;
      if (a.progress >= this.echoObjective.hold && this.side('crew').length) { this.win = this.over = true; return; }
    }
    if (this.echoObjective.id === 'survive') {
      if (this.echoRounds >= this.echoObjective.rounds && this.side('crew').length) { this.win = this.over = true; return; }
      if (this.turn === 3 || this.turn === 5) this.spawnEchoReinforcements();
    }
    if (this.echo.attune === 'stride' && this.turn === 3) for (const u of this.side('crew')) u.mov--;
    if (this.echo.attune === 'lantern' && this.turn % 3 === 0) for (const u of this.side('crew')) u.hp = Math.min(u.max, u.hp + Math.ceil(u.max * .15));
  }
  applyBoss(u, mods) {
    for (const k of ['pow', 'spd', 'def', 'skl']) if (mods[k]) u[k] += mods[k];
    for (const k of ['rng', 'kind', 'mov', 'mobile']) if (mods[k] !== undefined) u[k] = mods[k];
    if (u.mobile) u.hold = false;
  }
  bossTitle() { return this.bossRule ? (this.bossStage === 1 ? this.bossRule.first : this.bossRule.second) : ''; }
  advanceBoss() {
    if (this.bossStage !== 1) return;
    const u = this.side('duck').find(u => u.boss); if (!u || u.hp > Math.ceil(u.max / 2)) return;
    this.bossStage = 2; this.applyBoss(u, this.bossRule.phase);
    if (this.bossRule.phase.healGuards) for (const a of this.side('duck')) if (!a.boss) a.hp = Math.min(a.max, a.hp + Math.ceil(a.max * .2));
  }
  open(x, y) { return GROUND[this.m[y][x]].cost < 9 && !this.at(x, y); }
  at(x, y) { return this.units.find(u => !u.dead && u.x === x && u.y === y) || null; }
  side(s) { return this.units.filter(u => !u.dead && u.side === s); }
  moves(u) { // tiles this unit can stop on
    const f = flood(this.m, u.x, u.y, u.mov, u.fly, (x, y) => { const o = this.at(x, y); return !!o && o.side !== u.side; });
    for (const k of [...f.keys()]) { const x = k % BW, y = k / BW | 0, o = this.at(x, y); if (o && o !== u) f.get(k).pass = true; if (u.fly && GROUND[this.m[y][x]].cost > 9 && this.m[y][x] === '#') f.delete(k); }
    return f;
  }
  stops(u) { return [...this.moves(u)].filter(([, v]) => !v.pass).map(([k]) => ({ x: k % BW, y: k / BW | 0 })); }
  path(u, x, y) { const f = this.moves(u), out = []; let k = y * BW + x; while (k >= 0 && f.has(k)) { out.unshift([k % BW, k / BW | 0]); k = f.get(k).p; } return out; }
  // every tile a unit could hit this turn
  threat(u) { const out = new Set(); for (const s of u.hold && u.boss ? [u] : this.stops(u)) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = s.x + dx, y = s.y + dy; if (inR(u, Math.abs(dx) + Math.abs(dy)) && x >= 0 && y >= 0 && x < BW && y < BH) out.add(y * BW + x); } return out; }
  targets(u, p = u) { if (u.heal) return this.side(u.side).filter(o => o !== u && o.hp < o.max && inR(u, dist(p, o))); return this.side(u.side === 'crew' ? 'duck' : 'crew').filter(o => inR(u, dist(p, o))); }
  gang(a, b) { let n = 0; for (const o of this.units) if (!o.dead && o !== a && o !== b && o.side === a.side && !o.heal && dist(o, b) === 1) n++; return Math.min(GANG.max, n); }
  // One side of the forecast: a hits b. pa, pb: where they stand.
  odds(a, b, pa = a, pb = b) {
    if (a.heal || !inR(a, dist(pa, pb))) return null;
    const g = GROUND[this.m[pb.y][pb.x]], tri = KINDS[a.kind].beats === b.kind ? 1 : KINDS[b.kind].beats === a.kind ? -1 : 0, avo = b.fly ? 0 : g.avo, gd = (b.fly ? 0 : g.def) + (b.brace ? BRACE + (this.echo?.attune === 'ward' && b.side === 'crew' ? 2 : 0) : 0), gang = this.gang(a, b);
    return { dmg: Math.max(1, a.pow + tri * 2 + gang * GANG.dmg - b.def - gd), hit: Math.max(5, Math.min(100, Math.round(85 + a.skl * 2 + tri * 15 + gang * GANG.hit - b.spd * 2 - avo))), crit: Math.max(0, Math.min(40, Math.round(a.skl / 2 + (a.hero ? 3 : 0)))), twice: a.spd - b.spd >= 4, tri, gang, brace: !!b.brace };
  }
  forecast(a, b, pa = a) { return { me: this.odds(a, b, pa, b), foe: this.odds(b, a, b, pa) }; }
  // Resolve a fight. Returns the blows in order, for the screen to play back.
  fight(a, b) {
    const f = this.forecast(a, b), log = [];
    const blow = (x, y, o) => { if (!o || x.dead || y.dead) return; const hit = (this.r() + this.r()) * 50 < o.hit, crit = hit && this.r() * 100 < o.crit;
      // First phase cannot be skipped by a lucky critical. It ends after this exchange.
      const limit = y.boss && this.bossStage === 1 ? Math.max(0, y.hp - Math.ceil(y.max / 2)) : y.hp;
      const dmg = hit ? Math.min(limit, o.dmg * (crit ? 3 : 1)) : 0; y.hp -= dmg; if (y.hp <= 0) this.kill(y); log.push({ a: x, b: y, hit, crit, dmg, hp: y.hp, ko: y.dead }); };
    blow(a, b, f.me); blow(b, a, f.foe); if (f.me && f.me.twice) blow(a, b, f.me); if (f.foe && f.foe.twice) blow(b, a, f.foe);
    a.acted = true; this.advanceBoss(); this.check();
    return log;
  }
  wait(u) { u.acted = true; u.brace = true; }
  mend(a, b) { const n = Math.min(b.max - b.hp, a.heal); b.hp += n; a.acted = true; return n; }
  kill(u) { u.dead = true; u.hp = 0; u.hit = .6; if (u.side === 'crew') this.lost.push(u); }
  check() {
    if (!this.side('crew').length) { this.over = true; this.win = false; }
    else if (this.boss ? !this.units.some(u => u.boss && !u.dead) : !this.side('duck').length) { this.over = true; this.win = true; }
  }
  // xp a champion earns from a fight log
  xpFor(u, log) { const foe = log.length && (log[0].a === u ? log[0].b : log[0].a); if (!foe) return 0; const d = Math.max(-6, Math.min(8, foe.lv - u.lv)); return Math.max(1, foe.dead ? 42 + d * 5 + (foe.boss ? 45 : 0) : log.some(l => l.a === u && l.dmg) ? 13 + d : 3); }
  begin(side) { for (const u of this.side(side)) { u.acted = false; u.brace = false; const h = GROUND[this.m[u.y][u.x]].heal; if (h && !u.boss && u.hp < u.max) u.hp = Math.min(u.max, u.hp + Math.max(1, Math.round(u.max * h))); } if (side === 'crew') { this.turn++; this.tickEchoRound(); if (this.echoRules.has('press') && this.turn > 13 && !this.over) { this.over = true; this.win = false; } } }
  // What a computer unit does: { x, y, t } (t = who to hit, or null). Ducks on guard wait until you are in reach.
  think(u) {
    const foes = this.side(u.side === 'crew' ? 'duck' : 'crew'), stops = u.boss && !u.mobile ? [{ x: u.x, y: u.y }] : this.stops(u); let best = null, bv = -1e9;
    if (u.heal) { for (const p of stops) for (const t of this.targets(u, p)) { const v = t.max - t.hp; if (v > 4 && v > bv) { bv = v; best = { ...p, t }; } } if (best) return best; }
    else for (const p of stops) for (const t of foes) {
      const f = this.forecast(u, t, p); if (!f.me) continue;
      const e = f.me.dmg * f.me.hit / 100 * (f.me.twice ? 2 : 1), c = f.foe ? f.foe.dmg * f.foe.hit / 100 * (f.foe.twice ? 2 : 1) : 0, g = GROUND[this.m[p.y][p.x]];
      const v = e * 2 + (e >= t.hp ? 30 : 0) + (t.hero ? 2 : 0) - c * (u.side === 'crew' ? 1.3 : .6) - (c >= u.hp ? 12 : 0) + g.def + (f.foe ? 0 : 3);
      if (v > bv) { bv = v; best = { ...p, t }; }
    }
    if (best) { u.hold = u.boss && !u.mobile; return best; }
    if (u.hold || !foes.length) return { x: u.x, y: u.y, t: null };
    // walk toward the nearest foe by road, not by air
    const far = flood(this.m, u.x, u.y, 999, u.fly, () => false); let goal = null, gd = 1e9;
    for (const t of foes) { const n = far.get(t.y * BW + t.x); if (n && n.c < gd) { gd = n.c; goal = t; } }
    if (!goal) return { x: u.x, y: u.y, t: null };
    const back = flood(this.m, goal.x, goal.y, 999, u.fly, () => false); let m = { x: u.x, y: u.y }, md = 1e9;
    for (const p of stops) { const n = back.get(p.y * BW + p.x); if (n && n.c < md) { md = n.c; m = p; } }
    return { ...m, t: null };
  }
}
