// Rival forts build up over time, a few levels at most, time away counts only a little, and the ducks that raid
// your Yard don't get any stronger for it. Run: node test/rivals-grow.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, tick, getWorld } = await import('../js/save.js');
const { npc, fortUp, partyPower } = await import('../js/npc.js');
const { liveTile } = await import('../js/conquer.js');
let bad = 0; const ok = (c, m) => { if (!c) { console.log('FAIL', m); bad++; } else console.log('ok  ', m); };
S.tut = 99; S.nextRaid = Date.now() + 9e9;
const n = npc(), W = getWorld(), k = Object.keys(n.rival)[0], base = liveTile(W.get(k)).L, pp = partyPower();
const total = () => Object.values(n.up || {}).reduce((a, b) => a + b, 0);
tick(); ok(total() === 0, 'nothing built in the first minutes');
n.nextUp = Date.now() - 3 * 864e5; tick();
ok(total() === 4, 'three days away adds only 4 upgrades, not hundreds');
ok(Math.max(...Object.values(n.up)) <= 2, 'no fort gains more than 2 levels on the first map');
for (let i = 0; i < 200; i++) { n.nextUp = Date.now() - 1; tick(); }
ok(Object.values(n.up).every(u => u <= 2), 'still capped after many upgrades');
ok(liveTile(W.get(k)).L === Math.min(15, base + fortUp(k)), 'a built-up fort plays that many levels tougher');
ok(partyPower() === pp, 'duck war parties are as strong as before');
const { claimed } = await import('../js/npc.js'); claimed(k); ok(fortUp(k) === 0, 'taking a fort clears what they built');
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
