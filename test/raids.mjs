// Duck raids on your Yard: a Yard built up for its Hall level should usually hold, however much land you own,
// raids come well apart, and the results say which defenses did the work and why a loss happened.
// Run: node test/raids.mjs
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { S, yardSize } = await import('../js/save.js');
const { B } = await import('../js/data.js');
const BT = await import('../js/battle.js');
const { applyPreset } = await import('../js/layouts.js');
const { RAID_GAP, defendNote } = await import('../js/raid.js');
let bad = 0; const ok = (c, m) => { if (!c) { console.log('FAIL', m); bad++; } else console.log('ok  ', m); };
let id = 1e6;
function yard(H, q) { // q: share of defenses built and their level, as a part of the Hall level
  const [share, lvp] = { weak: [.5, .6], avg: [.75, .8], strong: [1, 1] }[q], lv = Math.max(1, Math.round(H * lvp));
  S.yard = [{ t: 'hall', lv: H, x: 10, y: 10, id: id++ }];
  for (const t in B) { const d = B[t]; if (t === 'hall' || t === 'well' || d.kind === 'deco' || d.kind === 'boss' || d.kind?.startsWith('deco')) continue; const n = (d.limit || [])[H - 1] || 0; if (!n) continue;
    const cnt = ['def', 'wall', 'boost'].includes(d.kind) ? Math.max(1, Math.round(n * share)) : n;
    for (let i = 0; i < cnt; i++) S.yard.push({ t, lv: Math.min(d.max || 15, lv), x: 0, y: 0, id: id++ }); }
  applyPreset('compact'); return S.yard.map(e => ({ t: e.t, lv: e.lv, x: e.x, y: e.y }));
}
const fight = (H, land, lay, seed) => { const bt = new BT.Battle({ layout: lay, size: yardSize(), mode: 'defend', seed, ...BT.raidOpts(H, land, seed) }); bt.finish(); return bt; };
const rate = (H, land, q, n = 6) => { const lay = yard(H, q); let w = 0; for (let s = 0; s < n; s++) if (!fight(H, land, lay, 1000 + s * 7 + H).stars) w++; return w / n; };
ok(rate(10, 330, 'avg') >= .6, 'Hall 10 with 330 land: an average Yard holds most raids');
ok(rate(15, 1350, 'avg') >= .6, 'Hall 15 with the whole Void: an average Yard holds most raids');
ok(rate(12, 450, 'strong') === 1, 'Hall 12: a strong Yard holds every raid');
ok(rate(10, 330, 'weak') <= .5, 'Hall 10: a weak Yard still loses, so some risk stays');
ok(BT.raidLand(10, 5000) === BT.raidLand(10, 330), 'land past what the Hall holds adds nothing');
ok(BT.raidLand(4, 10) === 10, 'small land still counts in full');
ok(RAID_GAP >= 30, 'raids come at least half an hour apart');
const bt = fight(10, 330, yard(10, 'avg'), 3);
ok(bt.bs.some(b => b.bonks > 0) && bt.bs.some(b => b.dealt > 0), 'defenses keep count of what they bonked');
ok(/bonked/.test(defendNote(bt, true)), 'results name the top defenders');
const lost = fight(10, 330, yard(10, 'weak'), 3);
ok(/Why:/.test(defendNote(lost, false)), 'a loss says why');
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
