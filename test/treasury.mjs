// The Treasury: ornate Duck shop decorations and royal suits. Run: node test/treasury.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } };
const { B, LUX, ORNS } = await import('../js/data.js');
const { SUITS } = await import('../js/holidays.js');
const keys = Object.keys(B);
// 1. five pieces, in price order, after every older building, one of each
ok(LUX.join() === 'lx_hoard,lx_clock,lx_gazebo,lx_fountain,lx_colossus,lx_palace', 'treasury order: ' + LUX.join());
ok(LUX.every(t => keys.indexOf(t) > keys.indexOf('d_horn')), 'treasury sits at the end of B');
ok(LUX.every(t => B[t].kind === 'deco' && B[t].max === 1 && B[t].noBuild && !B[t].ev), 'decorations, one each, not event items');
const prices = LUX.map(t => B[t].orn);
ok(prices.every((p, i) => !i || p > prices[i - 1]), 'prices climb: ' + prices.join('/'));
ok(Math.min(...prices) >= 100 && Math.max(...prices.slice(0, -1)) <= 400, 'prices are a goal but reachable: ' + prices.join('/'));
ok(B.lx_palace.orn === 2000 && B.lx_palace.size === 3, 'the crown jewel is 2,000 and the biggest piece');
ok(Math.min(...prices) > Math.max(...ORNS.map(t => B[t].orn)), 'every treasury piece costs more than the old decorations');
ok(SUITS.gilded && SUITS.starlit, 'royal suits have names');
// 2. art: every piece and suit draws
const draw = {}; globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (o, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (o[k] ?? (() => {})), set: (o, k, v) => (o[k] = v, true) }) }) };
const art = await import('../js/art.js'); await import('../js/luxart.js');
ok(LUX.every(t => typeof art.DRAW[t] === 'function'), 'each piece has its own yard art');
ok(art.HOL.suits.gilded && art.HOL.suits.starlit, 'each royal suit has art');
const g = document.createElement().getContext('2d');
const p = { g, P: (u, v, h = 0) => [u * 32, v * 16 - h], box() {}, flat() {}, cyl() {}, pyramid() {}, qL() {}, qR() {}, ball() {} };
for (const t of LUX) { try { art.DRAW[t](p, 1, B[t].size); } catch (e) { ok(false, t + ' draws: ' + e.message); } }
for (const k of ['gilded', 'starlit']) { try { art.HOL.suits[k].wear(g, 1); } catch (e) { ok(false, k + ' wears: ' + e.message); } }
// 3. owning, placing and putting away survive a reload
const sv = await import('../js/save.js');
sv.S.cos = sv.S.cos || {}; sv.S.cos.orn = { lx_colossus: 1, lx_hoard: 1, lx_palace: 1 }; sv.S.cos.suits = ['gilded']; sv.S.cos.suit = 'gilded';
const e = sv.placeOrn('lx_colossus', 4, 4);
ok(e && sv.ornLeft('lx_colossus') === 0 && sv.S.yard.includes(e), 'placed in the yard');
ok(!sv.placeOrn('lx_colossus', 6, 6), 'only the one you own can be placed');
ok(sv.placeOrn('lx_palace', 8, 8) && sv.ornLeft('lx_palace') === 0, 'palace placed');
sv.persist();
const fresh = await import('../js/save.js?reload');
ok(fresh.S.yard.some(x => x.t === 'lx_colossus' && x.x === 4 && x.y === 4), 'colossus still standing after a reload');
ok(fresh.S.yard.some(x => x.t === 'lx_palace'), 'palace still standing after a reload');
ok(fresh.ornLeft('lx_hoard') === 1, 'unplaced hoard still in the bag after a reload');
ok((fresh.S.cos.suits || []).includes('gilded') && fresh.S.cos.suit === 'gilded', 'royal suit still owned and worn after a reload');
const back = fresh.S.yard.find(x => x.t === 'lx_colossus');
ok(fresh.putAway(back) && fresh.ornLeft('lx_colossus') === 1, 'put away goes back to the bag');
console.log(process.exitCode ? 'treasury: FAIL' : 'treasury: ok');
