// Hold the Line balance: bots build and upgrade as coins allow. Run: node test/siege.mjs
// planner reads the board: the pads that see the most road, special spots, pairs, and turrets that suit the next wave.
// careless builds the same number of turrets on whatever pad and of whatever kind comes up.
import { Siege, TOWERS, TOWER_ORDER, upCost, MAXT, makeRoad, versus, BOON_EVERY } from '../js/siegesim.js';
import { PATHS } from '../js/boons.js';
import { rng } from '../js/rng.js';
const worth = (s, i, t) => {
  const { def, cover, pairs } = s.probe(i, t), nx = s.next(); let w = 0, n = 0;
  for (const k in nx) { const d = k === 'boss' ? 'honker' : k, fly = d === 'drake'; n += nx[k]; w += nx[k] * ((fly ? def.air : def.ground) ? versus(t, d) : 0); }
  return def.dmg / def.rate * (def.splash ? 2 : 1) * cover * (n ? w / n : 1) * (t === 'paint' ? 2.2 : 1) * (1 + .25 * pairs.filter(p => p.to !== t).length) / TOWERS[t].cost;
};
export const bot = (o, how = 'plan') => {
  const s = new Siege({ ...o, auto: how !== 'idle' }), r = rng(o.seed + 99); let n = 0;
  while (!s.over && n < 30 * 900) {
    if (s.offer) s.pick(s.offer[0]);
    if (n % 15 === 0 && !(how === 'idle' && n > 0)) {
      const built = s.pads.filter(p => p.b), open = s.pads.filter(p => !p.b), kinds = TOWER_ORDER.filter(t => TOWERS[t].hall <= s.hall), paints = built.filter(p => p.b.t === 'paint').length;
      const up = built.filter(p => !p.b.path).sort((a, b) => upCost(a.b.t, a.b.tl) - upCost(b.b.t, b.b.tl) || b.b.dealt - a.b.dealt)[0];
      if (open.length && built.length < 4 + s.wave) {
        if (how === 'plan') { let best = null; for (const p of open) for (const t of kinds) { if (t === 'paint' && paints * 4 > built.length) continue; const w = worth(s, p.i, t); if (!best || w > best.w) best = { w, i: p.i, t }; } s.build(best.i, best.t); }
        else if (s.coins >= 130) s.build(open[Math.floor(r() * open.length)].i, kinds[Math.floor(r() * kinds.length)]);
      } else if (up) s.upgrade(up.i, up.b.tl >= MAXT ? PATHS[up.b.t][0].id : undefined);
      s.heroes.slice(1).forEach((h, i) => { const p = built.filter(p => p.b.t !== 'paint')[i]; if (p && h.post === null && h.to === null) s.post(h, p.i); });
    }
    if (n === 60) s.call(); s.step(); n++;
    if (!(s.coins >= 0) || s.ducks.some(u => !Number.isFinite(u.hp + u.x))) throw Error('bad state');
  }
  if (!s.over) throw Error('siege never ended');
  return s;
};
for (let i = 0; i < 12; i++) { const r = makeRoad(i * 91 + 3); if (r.pads.length < 8) throw Error('few pads ' + r.pads.length); if (r.pads.filter(p => p.spot).length !== 4) throw Error('spots'); }
{ // a saved build order replays to the same turrets
  const a = bot({ level: 6, seed: 11, hall: 3 }), b = new Siege({ level: 6, seed: 11, hall: 3, plan: a.log, auto: true }); b.call(); for (let n = 0; !b.over && n < 27000; n++) { if (b.offer) b.pick(b.offer[0]); b.step(); }
  if (a.win && b.win && b.planAt < a.log.length * .8) throw Error('plan fell behind');
}
{ // pairs, spots, outpost turrets, refunds, cards
  const s = new Siege({ level: 3, seed: 11, hall: 3 }); s.coins = 9999; const P = s.pads; let pr = null; for (const a of P) for (const b of P) if (!pr && a.i < b.i && !a.spot && Math.hypot(a.x - b.x, a.y - b.y) < 5) pr = [a, b];
  s.build(pr[0].i, 'gerald'); const d0 = pr[0].b.def.dmg; s.build(pr[1].i, 'paint'); if (!(pr[0].b.def.dmg > d0 * 1.3)) throw Error('pair'); s.sell(pr[1].i); if (pr[0].b.def.dmg !== d0) throw Error('pair ends'); s.sell(pr[0].i); if (s.coins !== 9999) throw Error('full refund');
  const f = new Siege({ level: 11, seed: 11, hall: 5, forts: [{ i: 2, t: 'laser', lv: 3 }] }); if (!f.pads[2].b || f.pads[2].b.tl !== 3 || f.sell(2) || !f.pads[2].b.def) throw Error('fort');
  if (BOON_EVERY !== 3) throw Error('cards');
}
const st = L => ({ hall: Math.min(8, 1 + Math.floor(L / 3)), lawn: Math.min(8, 1 + Math.floor(L / 3)) }), ids = ['dacius', 'twobeard', 'wheresscuba', 'barnold', 'bbear', 'thrillhouse'], seeds = [11, 222, 3333, 44, 5, 66];
for (const L of [1, 2, 3, 5, 8, 10, 12, 16, 20, 25, 30]) {
  const y = st(L).hall, yard = { gerald: y, clap: y, paint: y, laser: y, flak: y }, lv = 1 + Math.floor(L / 2), size = Math.min(3, 1 + Math.floor(L / 4));
  const run = (x, how) => seeds.map(seed => bot({ level: L, seed, yard, team: ids.slice(0, size).map(id => ({ id, lv })), ...st(L), ...x }, how)), f = rs => `${rs.map(r => r.lives).join()} (${rs.filter(r => r.win).length}/6)`;
  const plan = run({});
  console.log(`L${L} x${size} · planner ${f(plan)} · careless ${f(run({}, 'careless'))} · garrison ${f(run({ garrison: { hooper: 6, sniper: 3 } }))}${L > 9 ? ` · forts ${f(run({ forts: [{ i: 2, t: 'laser', lv: 3 }, { i: 4, t: 'gerald', lv: 3 }, { i: 6, t: 'clap', lv: 3 }] }))}` : ''} · ${Math.round(plan[0].t)}s · idle ${f(run({}, 'idle'))}`);
}
