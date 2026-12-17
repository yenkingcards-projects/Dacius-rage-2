// A bot with shaky hands plays both archery modes. Run: node test/archery.mjs
import { Archery, DT, SIGHT, EYE, G } from '../js/archery.js';
const play = (o, shaky, hides = true) => {
  const a = new Archery(o); let cool = 0, aimFor = null, err = [0, 0], n = 0, seed = o.seed * 99 + 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  while (!a.over && n++ < 60 * 200) {
    if (cool > 0) cool -= DT;
    const danger = a.mode === 'cart' && hides && a.bread.some(b => b.t / b.max > .35);
    if (a.out && danger) { a.hide(); cool = .4; }
    else if (!a.out && cool <= 0 && a.left) {
      const list = a.targets.filter(t => !t.dead && Math.abs(t.x) < 4.2);
      aimFor = a.mode === 'cart' ? a.guards.find(q => q.tele > .6 && !q.dead && Math.abs(q.x) < 4) || list[Math.floor(rnd() * list.length)] : a.board;
      if (aimFor) { a.hold(); err = [g() * shaky, g() * shaky]; }
    } else if (a.out && aimFor) {
      if (a.draw >= 1) {
        // lead it, as a decent player would
        const t = aimFor.z / 48, vx = aimFor.c ? aimFor.c.dir * aimFor.c.v : (a.board.x - (a.lx ?? a.board.x)) / DT, x = aimFor.x + vx * t - .5 * a.wind * t * t * .7;
        const drop = .5 * G * (SIGHT / 48) ** 2 * aimFor.z / SIGHT - .5 * G * t * t; a.aim((x + err[0] * aimFor.z / 14) * SIGHT / aimFor.z, EYE + (aimFor.y + err[1] * aimFor.z / 14 - EYE - drop) * SIGHT / aimFor.z);
        a.loose(); cool = .5 + rnd() * .5;
      }
    }
    if (a.board) a.lx = a.board.x;
    a.step(); a.ev.length = 0; a.sounds.length = 0;
  }
  return a;
};
const avg = (f, n = 40) => { let s = 0; for (let i = 1; i <= n; i++) s += f(i); return s / n; };
for (const level of [1, 2, 4, 7, 10, 15, 20]) {
  const row = [.25, .55].map(sh => `${avg(s => play({ mode: 'cart', level, seed: s }, sh).stars).toFixed(1)} stars ${(avg(s => play({ mode: 'cart', level, seed: s }, sh).pct) * 100).toFixed(0)}%`);
  console.log(`cart L${level}: steady ${row[0]} · shaky ${row[1]} · never hides ${avg(s => play({ mode: 'cart', level, seed: s }, .55, false).hearts).toFixed(1)} hearts left · ${avg(s => play({ mode: 'cart', level, seed: s }, .4).t).toFixed(0)}s`);
}
for (const level of [1, 3, 5, 8, 12, 16, 25]) console.log(`tournament ${level}: need ${new Archery({ mode: 'range', level, seed: 1 }).round.need} · steady ${avg(s => play({ mode: 'range', level, seed: s }, .25).score).toFixed(0)} (wins ${(avg(s => play({ mode: 'range', level, seed: s }, .25).win ? 1 : 0) * 100).toFixed(0)}%) · shaky ${avg(s => play({ mode: 'range', level, seed: s }, .55).score).toFixed(0)} (wins ${(avg(s => play({ mode: 'range', level, seed: s }, .55).win ? 1 : 0) * 100).toFixed(0)}%)`);
const x = play({ mode: 'cart', level: 5, seed: 3 }, .4), y = play({ mode: 'cart', level: 5, seed: 3 }, .4); console.log('same seed, same result:', x.units === y.units && x.t === y.t);
