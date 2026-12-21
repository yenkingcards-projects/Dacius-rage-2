// Holiday events: the calendar, the pass, the shop, every boon, and bots in the Christmas Lair. Run: node test/holidays.mjs
import { HOLIDAYS, season, TIER_XP, progress, passLevel, claimAll, buy, price, cheer, owned, startRoom, endRoom, checkRun, lairLevel, ROOMS, CANDLES, activeHoliday } from '../js/holidays.js';
import { S } from '../js/save.js';
import { Siege, TOWERS, TOWER_ORDER, upCost, MAXT } from '../js/siegesim.js';
import { BOONS, PATHS } from '../js/boons.js';
import { RELICS, rollRelic } from '../js/relics.js';
import { rng } from '../js/rng.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } };
const on = (m, d, h = 12) => season('christmas', new Date(2027, m - 1, d, h)).on;
ok(!on(12, 9, 23) && on(12, 10, 0) && on(12, 31, 23) && !on(1, 1, 0) && !on(7, 4), 'dates');
const H = HOLIDAYS.christmas, total = H.pass.reduce((a, _, i) => a + TIER_XP(i), 0), fest = BOONS.filter(b => b.holiday === 'christmas');
ok(H.pass.length === 20 && fest.length === 20 && new Set(fest.map(b => b.name)).size === 20, '20 tiers, 20 boons');
for (const r of [...H.pass, ...H.shop]) if (r.relic) ok(RELICS[r.relic] && RELICS[r.relic].holiday, 'relic ' + r.relic);
const r = rng(4); for (let i = 0; i < 9000; i++) ok(!RELICS[rollRelic(r)].holiday, 'holiday relic in a random find');
// the pass and the shop
const p = progress('christmas'), gold = S.gold; p.xp = total; ok(passLevel('christmas').tier === 20, 'pass full'); const out = claimAll('christmas');
ok(out.length === 20 && p.got === 20 && !claimAll('christmas').length && S.gold === gold + 38, 'claim once'); ok(owned({ suit: 'santa' }) && S.relics.candycane === 1, 'unlocks');
console.log(`pass: ${total} Cheer, ${out.filter(o => o.cash).reduce((a, o) => a + o.cash, 0)} candy`);
if (activeHoliday()) {
  const it = H.shop.find(i => i.relic), c = price('christmas', it); p.cash = c; ok(buy('christmas', it) && p.cash === 0 && !buy('christmas', it), 'buy');
  const a = cheer('siege', true), b = cheer('siege', true); ok(a.first && !b.first && a.xp > b.xp && b.xp === 35, 'cheer'); ok(cheer('raid', false) === null, 'no cheer for doing nothing');
  // candles: three tries, winning gives one back, the fifth room ends the run
  startRoom('christmas'); let e = endRoom('christmas', true, { boons: { fast: 1 }, lives: 3, maxLives: 10 }); ok(e.lit === CANDLES && p.run.room === 1 && p.run.lives === 7 && p.run.boons.fast === 1, 'room won');
  for (let i = 0; i < CANDLES; i++) { ok(p.run, 'still going'); startRoom('christmas'); e = endRoom('christmas', false, {}); } ok(e.over && checkRun('christmas').room === 0, 'run over');
  for (let i = 0; i < ROOMS; i++) { startRoom('christmas'); e = endRoom('christmas', true, { boons: {}, lives: 9, maxLives: 10 }); } ok(e.clear && p.wins === 1, 'lair cleared');
}
const bot = (o, want) => {
  const s = new Siege({ ...o, auto: true }); let n = 0;
  const order = s.pads.map(p => p.i).sort((a, b) => Math.abs(a - s.pads.length / 2) - Math.abs(b - s.pads.length / 2));
  while (!s.over && n < 30 * 900) {
    if (s.offer) s.pick(want && s.offer.includes(want) ? want : s.offer[n % s.offer.length]);
    if (n % 15 === 0) {
      const built = s.pads.filter(p => p.b), open = order.find(i => !s.pads[i].b), kinds = TOWER_ORDER.filter(t => TOWERS[t].hall <= s.hall), ground = kinds.filter(k => k !== 'paint' && k !== 'flak'), t = built.length % 4 === 1 ? 'paint' : ground[built.length % ground.length], up = built.filter(p => !p.b.path).sort((a, b) => upCost(a.b.t, a.b.tl) - upCost(b.b.t, b.b.tl))[0];
      if (open !== undefined && built.length < 4 + s.wave) s.build(open, t); else if (up) s.upgrade(up.i, up.b.tl >= MAXT ? PATHS[up.b.t][0].id : undefined);
      s.heroes.slice(1).forEach((h, i) => { const p = built.filter(p => p.b.t !== 'paint')[i]; if (p && h.post === null && h.to === null) s.post(h, p.i); });
    }
    if (n === 60) s.call(); s.step(); n++;
    if (!(s.coins >= 0) || !Number.isFinite(s.lives) || s.ducks.some(u => !Number.isFinite(u.hp + u.x))) throw Error('bad state');
  }
  if (!s.over) throw Error('siege never ended'); return s;
};
ok(!new Siege({}).deal().some(id => id.startsWith('xm_')), 'no holiday boons off season');
{ const s = new Siege({ holiday: 'christmas' }); for (let i = 0; i < 40; i++) ok(s.deal().some(id => id.startsWith('xm_')), 'one festive boon in each deal'); }
const team = (n, lv) => ['dacius', 'twobeard', 'barnold'].slice(0, n).map(id => ({ id, lv }));
// every boon on its own, in a fight that is a bit too hard: kills with and without it
const hard = { level: 14, seed: 11, hall: 3, team: team(2, 3) }, sum = b => [11, 222, 44].reduce((a, seed) => { const s = bot({ ...hard, seed, boons: b ? { [b]: 1 } : {} }); return a + s.kills; }, 0);
console.log(`bonks in a losing fight: plain ${sum()} · ` + fest.map(b => `${b.id.slice(3)} ${sum(b.id)}`).join(' · '));
// the lair, room after room, carrying boons and flag
for (const [hall, n, lv] of [[1, 1, 1], [2, 2, 2], [3, 3, 4], [5, 3, 8], [8, 3, 14], [10, 3, 20]]) for (const wins of [0, 2]) {
  const yard = Object.fromEntries(TOWER_ORDER.map(t => [t, hall]));
  console.log(`hall ${hall} wins ${wins}: ` + [5, 77, 901].map(seed => { let boons = {}, lives = 0, o = ''; for (let room = 0; room < ROOMS; room++) { const s = bot({ level: lairLevel(room, hall, wins), seed: seed + room, hall, yard, lawn: hall, team: team(n, lv), room, holiday: 'christmas', boons, lives }); o += `${s.lives}(${Math.round(s.t)}s) `; if (!s.win) { o += 'out'; break; } boons = { ...s.boons }; lives = s.lives + 4; } return o; }).join('| '));
}
console.log(process.exitCode ? 'problems' : 'all good');
