// Hold the Line balance: a simple bot builds and upgrades as coins allow. Run: node test/siege.mjs
import { Siege, TOWERS, TOWER_ORDER, upCost, MAXT, makeRoad } from '../js/siegesim.js';
const bot = (o, lazy) => {
  const s = new Siege({ heroId: 'dacius', ...o }); let n = 0;
  const order = s.pads.map(p => p.i).sort((a, b) => Math.abs(a - s.pads.length / 2) - Math.abs(b - s.pads.length / 2));
  while (!s.over && n < 30 * 600) {
    if (n % 15 === 0 && !(lazy && n > 0)) {
      const built = s.pads.filter(p => p.b), open = order.find(i => !s.pads[i].b), kinds = TOWER_ORDER.filter(t => TOWERS[t].hall <= s.hall), ground = kinds.filter(k => k !== 'paint' && k !== 'flak'), t = built.length % 4 === 1 ? 'paint' : built.length === 4 && kinds.includes('flak') ? 'flak' : ground[built.length % ground.length];
      const up = built.filter(p => p.b.tl < MAXT).sort((a, b) => upCost(a.b.t, a.b.tl) - upCost(b.b.t, b.b.tl))[0];
      if (open !== undefined && built.length < 4 + s.wave) s.build(open, t); else if (up) s.upgrade(up.i);
    }
    if (n === 60) s.call(); if (s.cd <= 0 && s.ducks.length > 4) s.power(); s.step(); n++;
  }
  return s;
};
for (let i = 0; i < 12; i++) { const r = makeRoad(i * 91 + 3); if (r.pads.length < 8) throw Error('few pads ' + r.pads.length); }
const st = L => ({ hall: Math.min(6, 1 + Math.floor(L / 3)), lawn: Math.min(6, 1 + Math.floor(L / 3)), heroLv: 1 + Math.floor(L / 2) });
for (const L of [1, 2, 3, 5, 8, 12, 16, 20]) {
  const y = st(L).hall, yard = { gerald: y, clap: y, paint: y, laser: y }, g = { hooper: 6, sniper: 3 };
  const rs = [11, 222, 3333, 44].map(seed => bot({ level: L, seed, yard, ...st(L) })), rg = [11, 222, 3333, 44].map(seed => bot({ level: L, seed, yard, garrison: g, ...st(L) }));
  console.log(`L${L} bot lives ${rs.map(r => r.lives)} (wave ${rs.map(r => r.wave + '/' + r.waves)}) · with garrison ${rg.map(r => r.lives)} · ${Math.round(rs[0].t)}s · idle ${[11, 222].map(seed => bot({ level: L, seed, yard, ...st(L) }, true).lives)}`);
}
