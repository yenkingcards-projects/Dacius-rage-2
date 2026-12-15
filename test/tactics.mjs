// Showdown balance: the same simple brain plays both sides. A thinking player should do better. Run: node test/tactics.mjs
import { Tactics, heroUnit, crewUnit, levelUp, makeBoard, GROUND } from '../js/tactics.js';
import { rng } from '../js/rng.js';
for (let s = 1; s < 300; s++) makeBoard(s);
const up = (id, lv) => { const u = { lv: 1, xp: 0, add: {} }, r = rng(99 + lv); while (u.lv < lv) levelUp(id, u, r); return u; };
const play = (level, boss, seed, ids, lv, crew, cl, lawn) => {
  const t = new Tactics({ seed, level, boss, team: [...ids.map(i => heroUnit(i, up(i, lv))), ...crew.map(c => crewUnit(c, cl, lawn))] }); let xp = 0;
  while (!t.over && t.turn < 40) {
    for (const side of ['crew', 'duck']) { if (side === 'duck') t.begin('duck'); for (const u of t.side(side)) { if (u.dead || t.over) continue; const a = t.think(u); u.x = a.x; u.y = a.y; if (a.t) { if (u.heal) t.mend(u, a.t); else { const log = t.fight(u, a.t); for (const h of [u, a.t]) if (h.hero && !h.dead) xp += t.xpFor(h, log); } } } }
    if (!t.over) t.begin('crew');
  }
  return { win: t.win, turn: t.turn, lost: t.lost.length, xp };
};
const run = (name, ...a) => { const rs = Array.from({ length: 40 }, (_, i) => play(a[0], a[1], i * 37 + 5, ...a.slice(2))), m = k => (rs.reduce((s, r) => s + r[k], 0) / rs.length).toFixed(1); console.log(`${name}: win ${rs.filter(r => r.win).length}/40 · turns ${m('turn')} · lost ${m('lost')} · xp ${m('xp')}`); };
run('skirmish 1, Dacius + starter crew', 1, null, ['dacius'], 1, ['hooper', 'hooper', 'sniper', 'sniper'], 1, 1);
run('skirmish 3', 3, null, ['dacius', 'twobeard'], 3, ['hooper', 'sniper', 'skater'], 1, 2);
run('skirmish 6', 6, null, ['dacius', 'twobeard', 'wheresscuba'], 6, ['bruiser', 'sniper', 'medic'], 2, 3);
run('skirmish 10', 10, null, ['dacius', 'twobeard', 'wheresscuba', 'barnold'], 10, ['bruiser', 'medic'], 3, 4);
run('lair 1 (Sir Quacksalot)', 4, 'Boss', ['dacius', 'twobeard'], 3, ['hooper', 'sniper', 'bruiser', 'medic'], 2, 3);
run('lair 2', 7, 'Boss', ['dacius', 'twobeard', 'wheresscuba'], 6, ['bruiser', 'sniper', 'medic'], 3, 4);
run('lair 3', 11, 'Boss', ['dacius', 'twobeard', 'wheresscuba', 'barnold'], 9, ['tank', 'medic'], 4, 5);
run('lair 4 (Emperor)', 15, 'Boss', ['dacius', 'twobeard', 'wheresscuba', 'barnold', 'bbear'], 12, ['tank'], 5, 6);
