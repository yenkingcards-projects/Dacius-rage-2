// Hold the Line balance: a simple bot builds and upgrades as coins allow. Run: node test/siege.mjs
import { Siege, TOWERS, TOWER_ORDER, upCost, MAXT, makeRoad } from '../js/siegesim.js';
import { PATHS } from '../js/boons.js';
// smart: posts champions, picks boons, follows AUTO. lazy: builds once and walks away.
const bot = (o, lazy) => {
  const s = new Siege({ ...o, auto: !lazy }); let n = 0;
  const order = s.pads.map(p => p.i).sort((a, b) => Math.abs(a - s.pads.length / 2) - Math.abs(b - s.pads.length / 2));
  while (!s.over && n < 30 * 900) {
    if (s.offer) s.pick(s.offer[0]);
    if (n % 15 === 0 && !(lazy && n > 0)) {
      const built = s.pads.filter(p => p.b), open = order.find(i => !s.pads[i].b), kinds = TOWER_ORDER.filter(t => TOWERS[t].hall <= s.hall), ground = kinds.filter(k => k !== 'paint' && k !== 'flak'), t = built.length % 4 === 1 ? 'paint' : built.length === 4 && kinds.includes('flak') ? 'flak' : ground[built.length % ground.length];
      const up = built.filter(p => !p.b.path).sort((a, b) => upCost(a.b.t, a.b.tl) - upCost(b.b.t, b.b.tl))[0];
      if (open !== undefined && built.length < 4 + s.wave) s.build(open, t); else if (up) s.upgrade(up.i, up.b.tl >= MAXT ? PATHS[up.b.t][0].id : undefined);
      s.heroes.slice(1).forEach((h, i) => { const p = built.filter(p => p.b.t !== 'paint')[i]; if (p && h.post === null && h.to === null) s.post(h, p.i); });
    }
    if (n === 60) s.call(); s.step(); n++;
    if (!(s.coins >= 0) || s.ducks.some(u => !Number.isFinite(u.hp + u.x))) throw Error('bad state');
  }
  if (!s.over) throw Error('siege never ended');
  return s;
};
for (let i = 0; i < 12; i++) { const r = makeRoad(i * 91 + 3); if (r.pads.length < 8) throw Error('few pads ' + r.pads.length); }
{ // a saved build order replays to the same turrets
  const a = bot({ level: 6, seed: 11, hall: 3 }), b = new Siege({ level: 6, seed: 11, hall: 3, plan: a.log, auto: true }); b.call(); for (let n = 0; !b.over && n < 27000; n++) { if (b.offer) b.pick(b.offer[0]); b.step(); }
  const look = s => s.pads.map(p => p.b ? p.b.t + p.b.tl : '-').join(); if (a.win && b.win && b.planAt < a.log.length * .8) throw Error('plan fell behind ' + look(b));
}
const st = L => ({ hall: Math.min(6, 1 + Math.floor(L / 3)), lawn: Math.min(6, 1 + Math.floor(L / 3)) }), ids = ['dacius', 'twobeard', 'wheresscuba', 'barnold', 'bbear', 'thrillhouse'], seeds = [11, 222, 3333, 44, 5, 66];
for (const L of [1, 2, 3, 5, 8, 12, 16, 20, 25, 30]) {
  const y = st(L).hall, yard = { gerald: y, clap: y, paint: y, laser: y, flak: y }, lv = 1 + Math.floor(L / 2), team = (n, from = 0) => ids.slice(from, from + n).map(id => ({ id, lv }));
  const run = (t, x, lazy) => seeds.map(seed => bot({ level: L, seed, yard, team: t, ...st(L), ...x }, lazy)), f = rs => rs.map(r => r.lives).join();
  const three = run(team(3));
  console.log(`L${L} solo ${f(run(team(1)))} · three ${f(three)} · other three ${f(run(team(3, 3)))} · garrison ${f(run(team(3), { garrison: { hooper: 6, sniper: 3 } }))} · ${Math.round(three[0].t)}s · idle ${f(run(team(1), {}, true))}`);
}
