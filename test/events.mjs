// The twelve monthly events: dates, rewards, bosses, boons, art and goals. Run: node test/events.mjs
import { HOLIDAYS, YEAR, SUITS, season, goals, claimGoal, progress, cheer, activeHoliday } from '../js/holidays.js';
import { EV } from '../js/events.js';
import { RELICS, relicDesc, FAMS } from '../js/relics.js';
import { B, EV_DECO } from '../js/data.js';
import { LAIR, lairOrder, Siege, makeWave } from '../js/siegesim.js';
import { BOONS } from '../js/boons.js';
import { S } from '../js/save.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } };
ok(YEAR.length === 12 && Object.keys(EV).length === 11, 'twelve events');
// every day of a year is covered by at most one event, and every month has one
const months = new Set();
for (let d = new Date(2027, 0, 1); d.getFullYear() === 2027; d.setDate(d.getDate() + 1)) {
  const on = YEAR.filter(id => season(id, new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)).on);
  ok(on.length <= 1, 'overlap on ' + d.toDateString() + ': ' + on); if (on.length) months.add(d.getMonth());
}
ok(months.size === 12, 'an event in every month');
const decos = new Set();
for (const id of YEAR) {
  const H = HOLIDAYS[id];
  ok(H.pass.length === 20 && H.shop.length >= 6 && H.goals.length === 4 && H.face && H.won && H.hi && H.hi.length, id + ' shape');
  for (const r of [...H.pass, ...H.shop]) {
    if (r.suit) ok(SUITS[r.suit], id + ' suit ' + r.suit);
    if (r.relic) ok(RELICS[r.relic] && RELICS[r.relic].holiday, id + ' relic ' + r.relic);
    if (r.deco) { ok(B[r.deco] && B[r.deco].kind === 'deco', id + ' deco ' + r.deco); decos.add(r.deco); }
  }
  const L = lairOrder(id); ok(L.length === 5 && L.every(b => LAIR[b]), id + ' lair bosses');
  if (id !== 'christmas') for (let room = 0; room < 5; room++) { const w = makeWave(8, 4, 3, room, id); ok(w.length > 0, id + ' wave ' + room); }
  const mine = BOONS.filter(b => b.holiday === id); ok(mine.length >= 8 && new Set(mine.map(b => b.name)).size === mine.length, id + ' boons');
  const s = new Siege({ holiday: id }); for (let i = 0; i < 10; i++) { const d = s.deal(); ok(d.some(b => BOONS.find(x => x.id === b).holiday === id) && d.every(b => { const x = BOONS.find(y => y.id === b); return !x.holiday || x.holiday === id; }), id + ' deal'); }
}
ok(decos.size === 12 && EV_DECO.length === 12 && EV_DECO.every(d => decos.has(d)), 'one decoration each');
for (const [id, e] of Object.entries(EV)) { ok(FAMS['ev_' + id], id + ' relic set'); for (const r of e.relics) ok(/\w/.test(relicDesc(r[0], 2)), id + ' relic words ' + r[0]); }
// goals count fights, hexes, rooms and jobs, and pay once
const on = activeHoliday();
if (on) {
  const p = progress(on); p.g = {}; p.gg = 0;
  for (let i = 0; i < 30; i++) { cheer('siege', true); cheer('claim', true); cheer('job', true); }
  p.g.room = 99; const G = goals(on); ok(G.every(g => g.done && !g.got), 'goals done');
  const gold = S.gold; ok(claimGoal(on, 0) && !claimGoal(on, 0) && S.gold > gold && goals(on)[0].got, 'goal pays once');
}
console.log(process.exitCode ? 'problems' : 'all good');
