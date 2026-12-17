// The story: seven chapters on the road to the Duck Emperor. Each chapter opens with a short
// scene, sets one goal, and pays out when you finish it. Scenes play in a comic-panel overlay
// with a typewriter effect; tap to speed up, tap again for the next line.
import { S, persist, lvOf, gain, unitLv } from './save.js';
import { UNIT_ORDER } from './data.js';
import { heroCard, buildingCard, duckCard, icon } from './art.js';
import { openSheet, closeSheet, costHtml, banner, $ } from './ui.js';
import { sfx } from './audio.js';

const Q = ['queen', 'Queen L'];
const H = id => [id, { dacius: 'Dacius', twobeard: 'Twobeard', wheresscuba: 'Wheresscuba', barnold: 'Barnold', thrillhouse: 'Thrillhouse', bbear: 'BBear' }[id]];
const DK = n => ['duck', n];
const owned = () => Object.keys(S.world.owned).length - 1;
const maxLv = () => Math.max(1, ...UNIT_ORDER.map(unitLv));

export const CHAPTERS = [
  { title: 'The Rage Rages Back', goal: 'Claim 3 hexes of the Sprawl', done: () => owned() >= 3, prog: () => [owned(), 3], reward: { planks: 400, bolts: 400 },
    scene: [[Q, 'They\'re back. Every duck from here to the Big Pond, marching under one flag.'], [H('dacius'), 'One flag? Whose?'], [Q, 'The Duck Emperor. He wants the whole Sprawl, starting with your Yard.'], [H('dacius'), 'Then we take it back first. One hex at a time.']] },
  { title: 'Gadgets and Gear', goal: 'Build a Gadget Garage and get any crew to level 2', done: () => lvOf('garage') >= 1 && maxLv() >= 2, prog: () => [(lvOf('garage') ? 1 : 0) + (maxLv() >= 2 ? 1 : 0), 2], reward: { gold: 3 },
    scene: [[H('barnold'), 'I looked at our crew\'s gear. Duct tape. So much duct tape.'], [H('wheresscuba'), 'Give me a garage and a weekend. I\'ll make Hoopers that dunk through walls.'], [Q, 'Build the Gadget Garage. Every level lets your crew train one level higher.']] },
  { title: 'Sir Quacksalot', goal: 'Win the Showdown at the first Boss Lair', done: () => (S.stats.lairs || 0) >= 1, prog: () => [Math.min(1, S.stats.lairs || 0), 1], reward: { gold: 5, snacks: 800 },
    scene: [[DK('Sir Quacksalot'), 'Halt! None shall pass! Also, none shall waddle!'], [H('twobeard'), 'Is he wearing a bucket?'], [DK('Sir Quacksalot'), 'It is a HELM. Forged in the finest... bucket shop.'], [H('dacius'), 'Find his lair on the World map. Purple hex with a crown. Bring champions: we settle this turn by turn.']] },
  { title: 'Not the Only Ones', goal: 'Stop 2 war parties or supply carts on the Sprawl', done: () => (S.stats.parties || 0) >= 2, prog: () => [Math.min(2, S.stats.parties || 0), 2], reward: { planks: 1500, bolts: 1500, snacks: 1500 },
    scene: [[['rac', 'Rocco the Bandit'], 'Nice little Yard. Be a shame if a raccoon... borrowed it.'], [H('thrillhouse'), 'Raccoons? The Gnomes are out there too. And the Possums.'], [Q, 'Rival crews, all grabbing land while the ducks fight. Watch the map. When something marches on you, tap it and meet it in the field.']] },
  { title: 'Baroness Featherfuss', goal: 'Beat 2 Boss Lairs', done: () => (S.stats.lairs || 0) >= 2, prog: () => [Math.min(2, S.stats.lairs || 0), 2], reward: { gold: 8 },
    scene: [[DK('Baroness Featherfuss'), 'Darling, your Yard is simply dreadful. I shall redecorate it. With ducks.'], [H('bbear'), 'She has so many feathers. Like, too many.'], [H('dacius'), 'Upgrade the Hall, bring the Balloon Lobbers. Her fences are thick.']] },
  { title: 'Count Honkula', goal: 'Beat 3 Boss Lairs and reach Hall level 5', done: () => (S.stats.lairs || 0) >= 3 && lvOf('hall') >= 5, prog: () => [Math.min(3, S.stats.lairs || 0) + (lvOf('hall') >= 5 ? 1 : 0), 4], reward: { gold: 12 },
    scene: [[DK('Count Honkula'), 'I vant to honk... at your face!'], [H('wheresscuba'), 'He only comes out at night. So... we raid in the daytime?'], [Q, 'His Duck Knights are armored. Trash Can Tanks soak the hits while the rest of your crew does the work.']] },
  { title: 'The Duck Emperor', goal: 'Beat the Duck Emperor', done: () => (S.stats.lairs || 0) >= 4, prog: () => [Math.min(4, S.stats.lairs || 0), 4], reward: { gold: 25 },
    scene: [[DK('The Duck Emperor'), 'So. The little Yard that could. You have taken my knights, my baroness, my count.'], [H('dacius'), 'And your bread. We took a lot of bread.'], [DK('The Duck Emperor'), 'Come to the edge of the Sprawl, then. Let us end this... with RAGE.'], [H('dacius'), 'You don\'t get to say that. That\'s my word.']] },
];
const ENDING = [[Q, 'The Emperor\'s crown rolled into the pond. The ducks are going home.'], [H('dacius'), 'Think they\'ll come back?'], [Q, 'Ducks always come back. But next time, the Yard will be ready.']];

const st = () => { if (!S.story) S.story = { ch: 0, seen: {} }; return S.story; };
export const chapter = () => CHAPTERS[st().ch] || null;
// A dot on the Story button when there's a new scene or a reward waiting.
export const storyDue = () => S.tut >= 99 && (!!chapter() && (!st().seen[st().ch] || chapter().done()));

function portrait(who) {
  const [id] = who;
  if (id === 'queen') return buildingCard('throne', 1, 96);
  if (id === 'duck') return duckCard('knight', 96);
  if (id === 'rac' || id === 'gno' || id === 'pos') return duckCard('tosser', 96);
  return heroCard(id, 96);
}

// Visual-novel style overlay.
export function play(lines, done) {
  let i = 0, shown = 0, full = '', timer = 0;
  let el = $('#vn');
  if (!el) { el = document.createElement('div'); el.id = 'vn'; document.body.appendChild(el); }
  el.innerHTML = `<div class="vbg"></div><div class="vbox"><img alt=""><div class="vt"><b></b><p></p><small>Tap to continue</small></div></div><button class="vskip t">Skip</button>`;
  el.className = 'show';
  const img = el.querySelector('img'), nm = el.querySelector('b'), p = el.querySelector('p');
  const finish = () => { clearInterval(timer); el.className = 'hide'; setTimeout(() => { el.className = ''; el.innerHTML = ''; }, 300); done && done(); };
  const show = () => {
    const [who, text] = lines[i];
    img.src = portrait(who); nm.textContent = who[1]; full = text; shown = 0; p.textContent = '';
    el.querySelector('.vbox').classList.toggle('right', i % 2 === 1);
    el.querySelector('.vbox').classList.remove('pop'); void el.offsetWidth; el.querySelector('.vbox').classList.add('pop');
    clearInterval(timer);
    timer = setInterval(() => { shown += 2; p.textContent = full.slice(0, shown); if (shown % 6 === 0) sfx('tick'); if (shown >= full.length) clearInterval(timer); }, 28);
  };
  el.onclick = e => {
    if (e.target.closest('.vskip')) return finish();
    if (shown < full.length) { shown = full.length; p.textContent = full; clearInterval(timer); return; }
    if (++i < lines.length) show(); else finish();
  };
  show();
}

export function storyMenu() {
  const s = st(), c = chapter();
  if (!c) return openSheet('The End?', '<p>You beat the Duck Emperor. The Sprawl is yours... for now.</p>', [{ label: 'Watch the ending', cls: 'main', fn: () => { closeSheet(); play(ENDING); } }], { hub: 'quest:story' });
  if (!s.seen[s.ch]) { s.seen[s.ch] = 1; persist(); return play(c.scene, storyMenu); }
  const [a, b] = c.prog(), ok = c.done();
  const past = CHAPTERS.slice(0, s.ch).map((x, i) => `<button class="ucard" data-a="p:replay:${i}"><div><b>Chapter ${i + 1}: ${x.title}</b><br><small>Done. Tap to watch again.</small></div><div class="r">${icon('rduck', 22)}</div></button>`).join('');
  const rw = c.reward.gold ? `${icon('gold')} ${c.reward.gold} ` : '';
  const { gold, ...res } = c.reward;
  openSheet(`Chapter ${s.ch + 1}: ${c.title}`, `<div class="ucard"><div><b>${c.goal}</b><div class="meter"><i style="width:${Math.min(100, a / b * 100)}%"></i></div><small>${a} / ${b}</small></div></div>
    <p class="sub">Reward: ${rw}${Object.keys(res).length ? costHtml(res, { planks: 1e9, bolts: 1e9, snacks: 1e9 }) : ''}</p>${past ? `<div class="list">${past}</div>` : ''}`,
    [{ label: 'Watch scene', fn: () => { closeSheet(); play(c.scene, storyMenu); } }, ...(ok ? [{ label: 'Claim reward', cls: 'gold', fn: () => claim() }] : [])], { wide: true, hub: 'quest:story' });
}
export function replay(i) { closeSheet(); play(CHAPTERS[i].scene); }

function claim() {
  const s = st(), c = chapter(); if (!c || !c.done()) return;
  const { gold, ...res } = c.reward;
  if (gold) S.gold += gold;
  gain(res);
  s.ch++; persist(); closeSheet(); sfx('cheer');
  banner(`${icon('rduck', 40)} Chapter done!`);
  setTimeout(() => (chapter() ? storyMenu() : play(ENDING)), 900);
}
