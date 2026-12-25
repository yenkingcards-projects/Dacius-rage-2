// Advanced Hall unlocks, home and parked Void progression, new Yard capacities and mechanics.
// Run: node test/void-tiers.mjs
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const { B, U, UNIT_MAX, PRE_VOID_MAX, VOID_MAX, boostReach, boostsFor, yardTrainSpeed, cost, unitMul } = await import('../js/data.js');
const { S, startUpgrade, hallCap, upgradeLock, limitOf, capOf, roomOf, lvOf, unitCap, startResearch, trainStep, tick, getWorld, HOME, persist, setHunt } = await import('../js/save.js');
const { enterVoid, leaveVoid } = await import('../js/conquer.js');
const { key } = await import('../js/world.js');
const { GEAR_MAX, GEAR_NAMES, GROUNDS } = await import('../js/hunts.js');

const hall = S.yard.find(e => e.t === 'hall');
hall.lv = 10;
const garage = { t: 'garage', lv: 10, x: 1, y: 1 };
S.yard.push(garage);
S.yard.find(e => e.t === 'lawn').lv = 10;
S.levels.hooper = 10;
for (const r in S.res) S.res[r] = 1e9;
assert.equal(hallCap(), PRE_VOID_MAX);
assert.match(upgradeLock(hall), /Enter the Void/);
assert.equal(startUpgrade(hall), false, 'pre-Void Hall 11 locked');
assert.equal(unitCap(), 10);
assert.equal(startResearch('hooper'), false, 'pre-Void research 11 locked even with Garage 10');
assert.equal(limitOf('fence'), 80);
assert.equal(cost('hall', 10).planks, 128725, 'old economy unchanged');
assert.equal(trainStep('hooper'), U.hooper.time, 'old training unchanged');

S.hole = Date.now();
assert.equal(enterVoid('dacius'), true);
assert.equal(hallCap(), 11, 'first dive unlocks 11');
assert.equal(upgradeLock(hall), '');
assert.equal(startUpgrade(hall), true, 'start real Hall upgrade');
tick(hall.up.end + 1);
assert.equal(hall.lv, 11);
assert.equal(limitOf('fence'), 100);
assert.equal(unitCap(), 11);
assert.equal(startResearch('hooper'), true);
tick(S.research.end + 1);
assert.equal(S.levels.hooper, 11);
assert.match(upgradeLock(hall), /25%/);
assert.equal(startUpgrade(hall), false, 'Hall 12 gated by progress');

const claim = [...getWorld().values()].filter(t => t.land !== 'lake' && t.type !== 'home').map(t => key(t.q, t.r)), N = claim.length + 1;
const share = p => { S.world.owned = { [HOME]: Date.now() }; for (const k of claim.slice(0, Math.max(0, Math.ceil(N * p) - 1))) S.world.owned[k] = Date.now(); };
share(.25);
assert.equal(hallCap(), 12);
share(.5);
assert.equal(hallCap(), 13);
share(.75);
assert.equal(hallCap(), 14);
share(.90);
assert.equal(hallCap(), VOID_MAX);
// Lock is permanent, including loss of all frontline land and return to original map.
share(0);
assert.equal(Object.keys(S.world.owned).length, 1, 'only home left after losing all frontline hexes');
assert.equal(hallCap(), VOID_MAX);
assert.equal(leaveVoid(), true);
assert.equal(hallCap(), VOID_MAX);
hall.lv = 15;
garage.lv = 15;
assert.equal(unitCap(), UNIT_MAX);
assert.equal(limitOf('fence'), 170);
assert.equal(typeof capOf(), 'number');
assert.ok(Number.isFinite(capOf()));
assert.ok(roomOf() > 0);
assert.match(upgradeLock(hall), /max level/);
assert.ok(unitMul(15) > unitMul(10));

// Old save missing the high-water field recovers unlocks from existing parked Void land.
enterVoid('dacius'); share(.5); leaveVoid(); S.voidTier = undefined; hall.lv = 10;
assert.equal(hallCap(), 13);
persist();
assert.equal(JSON.parse(store['dr2-save-v1']).voidTier, 13);

// New tiers do something that previously was impossible: larger auras, faster training and new hunts.
assert.equal(boostReach('amp', 10), 4.5);
assert.equal(boostReach('amp', 15), 7);
const turret = { t: 'gerald', x: 16, y: 9, lv: 10 };
const amp = { t: 'amp', x: 9, y: 9, lv: 10 };
assert.equal(boostsFor([amp], turret).dmg, 0);
amp.lv = 15;
assert.ok(boostsFor([amp], turret).dmg > 0);
assert.equal(yardTrainSpeed(10), 1);
S.yard.find(e => e.t === 'lawn').lv = 15;
assert.ok(trainStep('hooper') < U.hooper.time);
assert.equal(GEAR_MAX, 15);
assert.equal(GEAR_NAMES.length, GEAR_MAX + 1);
assert.equal(GROUNDS[5].name, 'The Golden Nest', 'old saved hunt index stable');
assert.equal(setHunt('dacius', 6), false, 'advanced hunt still requires the Lodge');
S.yard.push({ t: 'lodge', lv: 15, x: 5, y: 1 });
assert.ok(setHunt('dacius', 8), 'level 15 hunt unlocks');
console.log('Void tier gates, saved progress, Hall/research, aura, training and hunts all good');
