import assert from 'node:assert/strict';
import { riftInfluence, RIFT_FIELD_RADIUS, drawRiftTerrain, drawRiftField, drawRiftPortal } from '../js/riftmap.js';
import { riftReplayKinds } from '../js/rift.js';

assert.equal(riftInfluence(0, 0, 0, 0, 50), 1);
assert.ok(riftInfluence(50, 0, 0, 0, 50) > riftInfluence(100, 0, 0, 0, 50));
assert.equal(riftInfluence(50 * RIFT_FIELD_RADIUS + 1, 0, 0, 0, 50), 0);
assert.equal(riftInfluence(0, 0, 0, 0, 0), 0);
assert.equal(riftInfluence(50, 0, 0, 0, 50), riftInfluence(100, 0, 0, 0, 100), 'same influence after zoom');

assert.deepEqual(riftReplayKinds({}), []);
const state = { rift: {open: 123}, gold: 45 };
assert.deepEqual(riftReplayKinds(state), ['open']);
assert.deepEqual(riftReplayKinds({...state, rift: {open: 123, dive: 456}}), ['open', 'dive']);
assert.equal(state.gold, 45, 'archive is read-only');

function canvas() {
  let stack = 0;
  const calls = [], methods = new Set(['save','restore','beginPath','closePath','lineTo','moveTo','arc','ellipse','fill','stroke','clip','fillRect']);
  const g = new Proxy({ calls, stack: () => stack }, {
    get(obj, k) {
      if (k === 'createRadialGradient') return (...a) => {
        assert.ok(a.every(Number.isFinite)); assert.ok(a[2] >= 0 && a[5] > a[2]);
        calls.push([k,...a]); return { addColorStop: (...n) => calls.push(['stop',...n]) };
      };
      if (!methods.has(k)) return obj[k];
      return (...a) => { if (k === 'save') stack++; if (k === 'restore') stack--; assert.ok(a.every(Number.isFinite)); calls.push([k,...a]); };
    },
    set(obj,k,v) { obj[k] = v; return true; }
  });
  return g;
}
const field = (t, calm, quality=1) => { const g=canvas(); drawRiftField(g, 195, 420, 30, t, true, 390, 844, calm, quality); assert.equal(g.stack(),0); return g.calls; };
const portal = (t, calm) => { const g=canvas(); drawRiftPortal(g, 195, 420, 30, t, true, 390, 844, calm); assert.equal(g.stack(),0); return g.calls; };
assert.notDeepEqual(field(1,false), field(5,false));
assert.notDeepEqual(portal(1,false), portal(5,false));
assert.deepEqual(field(1,true), field(5,true), 'static field in reduced motion');
assert.deepEqual(portal(1,true), portal(5,true), 'static portal in reduced motion');
assert.ok(field(1,false,3).length < field(1,false,1).length, 'cheaper field at low graphics quality');
let g = canvas(); drawRiftField(g, 1000, 1000, 5, 0, false, 390, 844); assert.equal(g.calls.length,0);
g = canvas(); drawRiftPortal(g, 1000, 1000, 5, 0, false, 390, 844); assert.equal(g.calls.length,0);
g = canvas(); drawRiftTerrain(g, 180, 100, 30, 150, 100, 9, true); assert.ok(g.calls.some(a=>a[0]==='clip')); assert.equal(g.stack(),0);
g = canvas(); drawRiftTerrain(g, 900, 100, 30, 150, 100, 9, true); assert.equal(g.calls.length,0);
for (const s of [3, 8, 88]) {g=canvas();drawRiftField(g,0,0,s,13,false,390,844);drawRiftPortal(g,0,0,s,13,false,390,844);assert.equal(g.stack(),0);}
console.log('Rift gravity graphics, reduced motion, culling and replay gating: passed');
