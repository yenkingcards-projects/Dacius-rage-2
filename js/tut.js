// Queen L's guided first few minutes. One step at a time; each waits for one thing the player does.
// S.tut: 0 = not started, 1..N = step number, 99 = finished.
import { B, cost } from './data.js';
import { S, persist, countOf, limitOf, afford } from './save.js';
import { V, tileScreen } from './view.js';
import { buildingSprite, queenCard } from './art.js';
import { play, CHAPTERS } from './story.js';
import { $, closeSheet, toast, sheetOpen } from './ui.js';
import { tutHex } from './map.js';

const bld = t => () => { const e = S.yard.find(e => e.t === t && !e.fresh); return e ? { b: e } : null; };
const STEPS = [
  { ev: 'collect', tip: 'Your Lumber Yard has Planks ready. Tap it to collect them.', at: bld('lumber'), skip: () => !S.yard.some(e => e.t === 'lumber' && !e.fresh && e.buf >= 1) },
  { ev: 'shop', tip: 'Ducks love stealing Planks. Open the Shop to build a defense.', at: () => ({ dom: '.rb.shop' }) },
  { ev: 'pick:gerald', tip: 'Pick a Gerald Turret.', at: () => ({ dom: '[data-a="p:gerald"]' }), glow: 'p:gerald', shopTab: 'def', sheet: 1, skip: () => countOf('gerald') >= limitOf('gerald') || !afford(cost('gerald', 1)) },
  { ev: 'placed:gerald', tip: 'Drag it where you like, then tap the green check.', at: () => ({ dom: '#placebar .ok' }), skip: () => countOf('gerald') >= limitOf('gerald') },
  { ev: 'crew', tip: 'Now your crew. Tap Crew to train some Hoopers.', at: () => ({ dom: '.rb.crew' }) },
  { ev: 'train', n: 3, tip: 'Tap the Hooper card three times.', at: () => ({ dom: '[data-a="p:hooper"]' }), glow: 'p:hooper', sheet: 1 },
  { ev: 'map', tip: 'Your crew is ready. Close this and open the World map.', at: () => ({ dom: '.rb.raid' }) },
  { ev: 'raidstart', tip: 'Tap a glowing hex next to your Yard, then tap Raid and pick your champion.', at: () => ({ hex: 1 }), scene: 'map' },
  { ev: 'raidend', tip: 'Press and hold on the grass to drop crew. Drop your hero too, then tap the power button when it glows.', scene: 'raid', low: 1 },
  { ev: 'up:hall', tip: 'Nice raid! Upgrading your Rage Hall unlocks new buildings. Tap it, then Upgrade. Short on Planks or Bolts? Collect first.', at: bld('hall'), skip: () => { const h = S.yard.find(e => e.t === 'hall'); return !h || !!h.up || h.lv > 1; } },
];
let count = 0;
const cur = () => (S.tut >= 1 && S.tut <= STEPS.length ? STEPS[S.tut - 1] : null);
export const tut = () => cur() || {};
export const tutOn = () => S.tut < 99;

// The opening scene: duck scouts barge into the Yard, Dacius chases them off, and Queen L explains.
const Q = ['queen', 'Queen L'], D = ['dacius', 'Dacius'], SC = ['duck:waddler', 'Duck Scout'], GN = ['duck:gunner', 'Goose Gunner'];
export const OPENING = [
  [SC, 'QUACK! Found it! The Yard with all the Planks!'],
  [GN, 'Grab the Snacks! Grab the Bolts! Grab... is that a hot tub?'],
  [D, 'Hey! Out of my Yard, you feathery little thieves!'],
  [SC, 'Retreat! RETREAT! Tell the Emperor the Yard has a very angry guy!'],
  [Q, 'Nicely done, Dacius. But those were only scouts. The whole Duck Empire is marching this way.'],
  [Q, 'I\'m Queen L. Build up your Yard, train a crew, and we take the Sprawl back one hex at a time.'],
  [D, 'One hex at a time. With RAGE.'],
];
export function intro(again) {
  closeSheet();
  play(OPENING, () => { if (!again && S.tut === 0) { S.intro = true; advance(); } });
}

function advance() {
  count = 0;
  S.tut = S.tut >= 1 ? S.tut + 1 : 1;
  while (cur() && cur().skip && cur().skip()) S.tut++;
  if (!cur()) finish();
  persist();
}
function finish() {
  S.tut = 99; S.nextRaid = Date.now() + 5 * 60e3;
  hide();
  toast('That\'s the basics! Ducks will raid your Yard every so often, so keep your defenses strong.', 'warn');
  // Chapter 1 starts on its own, so the story is there from the first few minutes
  const st = S.story || (S.story = { ch: 0, seen: {} });
  if (st.ch === 0 && !st.seen[0]) { st.seen[0] = 1; setTimeout(() => { if (!sheetOpen()) play(CHAPTERS[0].scene, () => toast('Chapter 1: claim 3 hexes of the Sprawl. Find it under Quests, then Story.')); }, 2500); }
  persist();
}
export function skipTut() { finish(); }

export function tutNote(ev) {
  const s = cur(); if (!s || s.ev !== ev) return;
  if (++count < (s.n || 1)) return;
  advance();
}

let focus = null;
function focusOn(el) {
  if (focus === el) return;
  focus?.classList.remove('tutfocus');
  focus = el;
  focus?.classList.add('tutfocus');
}
function hide() { focusOn(null); $('#tip').classList.add('hidden'); $('#arrow').classList.add('hidden'); }
// In-flow guidance for the two tutorial sheets, where the floating Queen card is hidden.
export function tutSheetHint(ev) {
  const s = cur();
  return s?.ev === ev ? `<div class="tut-hint"><img src="${queenCard(28)}" width="28" height="28" alt=""><span><b>Queen L:</b> ${s.tip}</span></div>` : '';
}
// Called a few times a second: put the tip and arrow where they belong.
export function tutFrame(scene) {
  const s = cur();
  if (!s) { if (S.tut !== 0) hide(); return; }
  if ((s.scene || 'yard') !== scene) { hide(); return; }
  const tip = $('#tip'), arrow = $('#arrow'), open = sheetOpen();
  if (tip.dataset.k !== String(S.tut)) { tip.innerHTML = `<img class="qface" src="${queenCard(48)}" width="38" height="38" alt=""><div><b>Queen L</b>${s.tip}</div>`; tip.dataset.k = String(S.tut); }
  tip.classList.toggle('low', !!s.low);
  tip.classList.toggle('hidden', open);
  let p = null, target = null;
  const at = s.at && s.at();
  if (at && at.dom) {
    const el = $(at.dom);
    if (el && (!open || s.sheet || el.closest('#placebar'))) { const r = el.getBoundingClientRect(); if (r.width && r.height) target = el; }
  } else if (at && at.b && !open) {
    const e = at.b, sz = B[e.t].size, [x, y] = tileScreen(e.x + sz / 2, e.y + sz / 2), sp = buildingSprite(e.t, e.lv);
    p = [x, y - (sp.ay - 8) * V.cam.z * .6];
  } else if (at && at.hex && !open) p = tutHex();
  focusOn(target);
  if (p && p[0] >= 14 && p[0] <= innerWidth - 14 && p[1] >= 34 && p[1] <= innerHeight) { arrow.style.left = p[0] + 'px'; arrow.style.top = p[1] + 'px'; arrow.classList.remove('hidden'); }
  else arrow.classList.add('hidden');
}
