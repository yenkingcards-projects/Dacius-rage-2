// The Manager Station: one Yard upgrade an hour with a free builder, never the Rage Hall, never more than half of any
// resource, a few upgrades at most for time away, and it can be paused. Run: node test/manager.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, tick, busy, builders } = await import('../js/save.js');
const { mgrTick, mgrPick, hireMgr, MGR_GAP } = await import('../js/upgrades.js');
let bad = 0; const ok = (c, m) => { if (!c) { console.log('FAIL', m); bad++; } else console.log('ok  ', m); };
S.tut = 99; S.nextRaid = Date.now() + 9e9; S.builders = 4;
for (const k in S.res) S.res[k] = 1e9;
for (const e of S.yard) { delete e.up; delete e.fresh; }
const hall = S.yard.find(e => e.t === 'hall'); hall.lv = 5; const hlv = hall.lv;
ok(mgrTick().length === 0, 'does nothing before it is hired');
hireMgr(); let notes = mgrTick();
ok(notes.length === 1 && busy() === 1, 'starts one upgrade right away');
ok(mgrTick().length === 0, 'and no more until the hour is up');
S.mgr.next = Date.now() - 10 * MGR_GAP; mgrTick();
ok(busy() === 4, 'ten hours away: as many as builders allow, at most 3 more');
ok(S.mgr.next > Date.now(), 'then waits for the next hour');
ok(hall.lv === hlv && !hall.up, 'never touches the Rage Hall');
for (const e of S.yard) delete e.up;
for (const k in S.res) S.res[k] = 0; ok(mgrPick() === null, 'never spends what you do not have');
S.mgr.off = 1; S.mgr.next = 0; for (const k in S.res) S.res[k] = 1e9; ok(mgrTick().length === 0, 'paused, it waits');
ok(S.mgr.log.length >= 4 && S.mgr.log[0].t, 'keeps a log of what it did');
// A Glimmer Well in the Yard (its Glimmer is not a normal resource) must not stop the manager, or the game's start.
delete S.mgr.off; hall.lv = 15; S.yard.push({ id: 987654, t: 'well', lv: 1, x: 1, y: 1, buf: 0, last: Date.now() });
let threw = null; try { mgrPick(); S.mgr.next = 0; mgrTick(); tick(); } catch (e) { threw = e; }
ok(!threw, 'a Glimmer Well never breaks it' + (threw ? ': ' + threw.message : ''));
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
