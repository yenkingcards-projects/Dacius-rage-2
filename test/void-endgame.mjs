// Void bosses, ascension, and Echo Expeditions. Run: node test/void-endgame.mjs
import assert from 'node:assert/strict';
import { ASCENSIONS, chooseAscension, ascensionRank, ascensionHero, ascensionPerk, ascensionTactic, VOID_BOSSES, ECHO_RULES, expedition, finishExpedition } from '../js/endgame.js';
import { Tactics, heroUnit, crewUnit, levelUp, GROUND } from '../js/tactics.js';
import { rng } from '../js/rng.js';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k,v) => { store[k] = String(v); } };
const { S, perk, heroX, persist } = await import('../js/save.js');

assert.equal(chooseAscension(S,'vanguard'),false,'no ascension before entering the Void');
S.voidChamp = 'dacius'; S.world.R = 18; S.mapOn = 'void';
S.hlv.dacius = { lv:1 };
assert.equal(ascensionRank(S),1);
assert.equal(chooseAscension(S,'vanguard'),true);
assert.ok(perk().atk > .25);
assert.ok(heroX('dacius') > 1);
assert.equal(heroX('twobeard'),1);
const rank1 = perk().atk;
S.hlv.dacius.lv = 15;
assert.equal(ascensionRank(S),3);
assert.ok(perk().atk > rank1);
for (const id of Object.keys(ASCENSIONS)) assert.ok(chooseAscension(S,id));
assert.ok(perk().hold > 0 && perk().safe > 0); const sig = heroUnit('dacius'); const guard = sig.def; ascensionTactic(S, sig); assert.equal(sig.def, guard + 2);
S.world.R = 10;
assert.deepEqual(perk(),{},'march bonuses do not affect home');
assert.ok(heroX('dacius') > 1,'leader strength persists at home');
assert.equal(chooseAscension(S,null),true);
assert.equal(heroX('dacius'),1);

for (const [boss, rule] of Object.entries(VOID_BOSSES)) {
  const t = new Tactics({ seed:19, level:12, boss, team:[heroUnit('dacius'),heroUnit('bbear')] });
  const b = t.units.find(u => u.boss), u = t.side('crew')[0];
  assert.equal(b.type,rule.type); assert.equal(t.bossTitle(),rule.first);
  // Place a strong hero on a tile within the boss's range for the exchange.
  [u.x,u.y] = [4,1]; u.pow = 999; u.skl = 99; u.spd = 99;
  for (let n = 0; n < 10 && t.bossStage === 1; n++) t.fight(u,b);
  assert.equal(t.bossStage,2); assert.equal(b.hp,Math.ceil(b.max / 2)); assert.equal(b.dead,false); assert.equal(t.bossTitle(),rule.second);
  for (let n = 0; n < 10 && !t.over; n++) t.fight(u,b);
  assert.ok(t.win, 'phase two ends normally');
}
const home = new Tactics({ seed:19, level:12, boss:'The Duck Emperor', team:[heroUnit('dacius')] });
assert.equal(home.bossStage,0);

for (const r of ECHO_RULES) {
  const mk = rule => new Tactics({ seed:100, level:10, team:[heroUnit('dacius'),crewUnit('tank',10,10)], echoRule:rule });
  const t = mk(r.id), base = mk(null);
  const b = base.side('duck')[0], u = t.side('duck')[0];
  if (r.id === 'quick') { assert.equal(u.spd,b.spd+2); assert.equal(u.mov,b.mov+1); }
  if (r.id === 'armored') assert.equal(u.def,b.def+2);
  if (r.id === 'fog') { assert.equal(u.skl,b.skl+2); assert.ok(t.m.every(row => !row.includes('T'))); }
  if (r.id === 'press') { assert.ok(t.side('duck').every(u=>!u.hold)); while (!t.over) t.begin('crew'); assert.equal(t.turn,14); assert.equal(t.win,false); }
}
S.world.R = 18; S.story.ch = 99;
const e = expedition(S), before = S.gold;
assert.deepEqual(e,expedition(S),'same layout on retry');
const r = finishExpedition(S,e.stage,3); assert.equal(S.gold,before+r.gold);
assert.equal(S.echo.stage,2); assert.equal(S.echo.stars,3); assert.equal(finishExpedition(S,e.stage,3),null); assert.equal(S.gold,before+r.gold);
const e2 = expedition(S); assert.notEqual(e.seed,e2.seed); assert.notEqual(e.rule.id,e2.rule.id);
persist(); const saved = JSON.parse(store['dr2-save-v1']); assert.equal(saved.echo.stage,2); assert.equal(saved.ascension,null);
console.log('Void bosses, ascension and Echo Expeditions: passed');
