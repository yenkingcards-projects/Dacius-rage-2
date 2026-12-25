// The story. Act 1: seven chapters on the road to the Duck Emperor. Act 2: the Sprawl fills up, the sky cracks,
// and the Void holds Overgoose Nox and his three lair bosses. Story beats land at 25, 50 and 75% of the Void. Each chapter opens with a short
// scene, sets one goal, and pays out when you finish it. Scenes play in a comic-panel overlay
// with a typewriter effect; tap to speed up, tap again for the next line.
import { S, persist, lvOf, gainReward, unitLv, findRelic } from './save.js';
import { UNIT_ORDER, WORLD_R } from './data.js';
import { makeWorld } from './world.js';
import { heroCard, queenCard, duckCard, icon, iconCanvas } from './art.js';
import { openSheet, closeSheet, costHtml, banner, $ } from './ui.js';
import { sfx } from './audio.js';
import { setMapStat, setBack, storyTabs, shelf, loreDue, loreNews, pagesFound } from './grimoire.js';
import { playRift, riftReplayKinds } from './rift.js';
import { voidSize, RIFT_PROD } from './conquer.js';

const Q = ['queen', 'Queen L'];
const H = id => [id, { dacius: 'Dacius', twobeard: 'Twobeard', wheresscuba: 'Wheresscuba', barnold: 'Barnold', thrillhouse: 'Thrillhouse', bbear: 'BBear' }[id]];
const DK = (n, type = 'knight') => ['duck:' + type, n];
const RAC = ['rac', 'Rocco the Bandit'], ECHO = ['icon:hole', '???']; // ECHO: the voice under everything (docs/LORE.md)
const owned = () => Object.keys(S.world.owned).length - 1;
const maxLv = () => Math.max(1, ...UNIT_ORDER.map(unitLv));
// How much of a map is yours (0 to 1) and how many of its lairs, from either map.
const mapInfo = new Map();
export function mapStat(id) {
  const w = (S.mapOn || 'home') === id ? S.world : S.maps && S.maps[id] && S.maps[id].world;
  if (!w) return { pct: 0, lairs: 0 };
  const ck = w.seed + ':' + (w.R || WORLD_R);
  let m = mapInfo.get(ck);
  if (!m) { m = { n: 0, lairs: [] }; for (const t of makeWorld(w.seed, w.R || WORLD_R).values()) { if (t.land !== 'lake') m.n++; if (t.type === 'lair') m.lairs.push(t.q + ',' + t.r); } mapInfo.set(ck, m); }
  return { pct: Math.min(1, Object.keys(w.owned).length / m.n), lairs: m.lairs.filter(k => w.owned[k]).length };
}
const pct = id => Math.floor(mapStat(id).pct * 100);
const vlairs = () => mapStat('void').lairs;
const share = (id, p) => ({ pc: 1, done: () => pct(id) >= p, prog: () => [Math.min(p, pct(id)), p] });
const vlair = n => ({ done: () => vlairs() >= n, prog: () => [Math.min(n, vlairs()), n] });

export const CHAPTERS = [
  { title: 'The Rage Rages Back', goal: 'Claim 3 hexes of the Sprawl', done: () => owned() >= 3, prog: () => [owned(), 3], reward: { planks: 400, bolts: 400 },
    scene: [[Q, 'They\'re back. Every duck from here to the Big Pond, marching under one flag.'], [H('dacius'), 'One flag? Whose?'], [Q, 'The Duck Emperor. He wants the whole Sprawl, starting with your Yard.'], [Q, 'And listen to them, Dacius. Thousands of ducks, and they all quack the same quack.'], [H('dacius'), 'Then we take it back first. One hex at a time.']] },
  { title: 'Gadgets and Gear', goal: 'Build a Gadget Garage and get any crew to level 2', done: () => lvOf('garage') >= 1 && maxLv() >= 2, prog: () => [(lvOf('garage') ? 1 : 0) + (maxLv() >= 2 ? 1 : 0), 2], reward: { gold: 3 },
    scene: [[H('barnold'), 'I looked at our crew\'s gear. Duct tape. So much duct tape.'], [H('wheresscuba'), 'Give me a garage and a weekend. I\'ll make Hoopers that dunk through walls.'], [Q, 'Build the Gadget Garage. Every level lets your crew train one level higher.']] },
  { title: 'Sir Quacksalot', goal: 'Win the Showdown at the first Boss Lair', done: () => (S.stats.lairs || 0) >= 1, prog: () => [Math.min(1, S.stats.lairs || 0), 1], reward: { gold: 5, snacks: 800 },
    scene: [[DK('Sir Quacksalot'), 'Halt! None shall pass! Also, none shall waddle!'], [H('twobeard'), 'Is he wearing a bucket?'], [DK('Sir Quacksalot'), 'It is a HELM. Forged in the finest... bucket shop.'], [H('dacius'), 'Find his lair on the World map. Purple hex with a crown. Bring champions: we settle this turn by turn.']],
    after: [[DK('Sir Quacksalot'), 'Bonked. Fairly bonked. May I keep the bucket?'], [H('dacius'), 'Didn\'t they give you that bucket?'], [DK('Sir Quacksalot'), 'No. They gave me a helm, like all the others. The bucket was... my idea.'], [H('bbear'), 'It\'s a really good bucket.'], [DK('Sir Quacksalot'), '...Is it?']] },
  { title: 'Not the Only Ones', goal: 'Stop 2 war parties or supply carts on the Sprawl', done: () => (S.stats.parties || 0) >= 2, prog: () => [Math.min(2, S.stats.parties || 0), 2], reward: { planks: 1500, bolts: 1500, snacks: 1500 },
    scene: [[['rac', 'Rocco the Bandit'], 'Nice little Yard. Be a shame if a raccoon... borrowed it.'], [H('thrillhouse'), 'Raccoons? The Gnomes are out there too. And the Possums.'], [Q, 'Rival crews, all grabbing land while the ducks fight. Watch the map. When something marches on you, tap it and meet it in the field.']] },
  { title: 'Baroness Featherfuss', goal: 'Beat 2 Boss Lairs', done: () => (S.stats.lairs || 0) >= 2, prog: () => [Math.min(2, S.stats.lairs || 0), 2], reward: { gold: 8 },
    scene: [[DK('Baroness Featherfuss'), 'Darling, your Yard is simply dreadful. I shall redecorate it. With ducks.'], [H('bbear'), 'She has so many feathers. Like, too many.'], [H('dacius'), 'Upgrade the Hall, bring the Balloon Lobbers. Her fences are thick.']],
    after: [[DK('Baroness Featherfuss'), 'Mind the cushions, darling! I chose those!'], [Q, 'You chose them? Nobody ordered you to?'], [DK('Baroness Featherfuss'), 'The Voice sends one chair, facing the wall. Everything else in here is ME.'], [Q, 'What voice?'], [DK('Baroness Featherfuss'), '...Did I say voice? Look at the time.']] },
  { title: 'Count Honkula', goal: 'Beat 3 Boss Lairs and reach Hall level 5', done: () => (S.stats.lairs || 0) >= 3 && lvOf('hall') >= 5, prog: () => [Math.min(3, S.stats.lairs || 0) + (lvOf('hall') >= 5 ? 1 : 0), 4], reward: { gold: 12 },
    scene: [[DK('Count Honkula'), 'I vant to honk... at your face!'], [H('wheresscuba'), 'He only comes out at night. So... we raid in the daytime?'], [Q, 'His Duck Knights are armored. Trash Can Tanks soak the hits while the rest of your crew does the work.']],
    after: [[DK('Count Honkula'), 'At night, all the others stop. Like clocks. I am the only vun who stays avake.'], [H('wheresscuba'), 'I do the night watch. I see your light.'], [DK('Count Honkula'), 'That is YOUR light I see? Every night?'], [H('wheresscuba'), 'Yeah. Leave yours on, man.']] },
  { title: 'The Duck Emperor', goal: 'Beat the Duck Emperor', done: () => (S.stats.lairs || 0) >= 4, prog: () => [Math.min(4, S.stats.lairs || 0), 4], reward: { gold: 25 },
    scene: [[DK('The Duck Emperor'), 'So. The little Yard that could. You have taken my knights, my baroness, my count.'], [H('dacius'), 'And your bread. We took a lot of bread.'], [DK('The Duck Emperor'), 'Come to the edge of the Sprawl, then. Let us end this... with RAGE.'], [H('dacius'), 'You don\'t get to say that. That\'s my word.']],
    after: [[DK('The Duck Emperor'), 'Take my throne, then. But hear me, Rager. Do not take EVERY hex. Leave one. Any one.'], [H('dacius'), 'Why? What happens if we take them all?'], [DK('The Duck Emperor'), 'Every night I was told to get up. I never did. Ask yourself what I was sitting on.'],
      [Q, 'The Emperor\'s crown rolled into the pond. The ducks are going home.'], [H('dacius'), 'Think they\'ll come back?'], [DK('Duck Scout', 'waddler'), 'Psst. He was never the real boss, you know. Wait till the Overgoose hears about this.'], [H('dacius'), 'The over-WHAT?']] },
  // ---- Act 2 ----
  { title: 'Bigger Than Ducks', goal: 'Take 75% of the Sprawl', ...share('home', 75), reward: { gold: 15, planks: 2500, bolts: 2500 },
    scene: [[Q, 'The scout talked. The Emperor took his orders from something called the Overgoose.'], [H('twobeard'), 'A goose? Like a duck, but meaner?'], [Q, 'Like a duck, but bigger, louder and holding a grudge. Nobody has seen it. They have only heard the honk.'], [H('dacius'), 'Then we finish the Sprawl and make it come to us.']] },
  { title: 'The Sky Cracks', goal: 'Take every hex of the Sprawl', pc: 1, done: () => !!S.hole, prog: () => [S.hole ? 100 : Math.min(99, pct('home')), 100], reward: { gold: 20, snacks: 3000 },
    scene: [[H('bbear'), 'Is it me, or is the sky... humming?'], [Q, 'Every hex you take shakes something loose. Take the last one and we will see what is hiding behind the sky.'], [H('barnold'), 'The Emperor said to leave one hex.'], [Q, 'He did. I have thought about it every night. But something is behind there, and twelve gardens are behind there with it. We go.'], [H('thrillhouse'), 'I love it when the sky does stuff.']] },
  { title: 'Into the Void', goal: 'Step through the black hole', done: () => !!S.voidChamp, prog: () => [S.voidChamp ? 1 : 0, 1], reward: { gold: 10, relic: .4 },
    scene: [[H('wheresscuba'), 'I measured the hole. It is very big and very hole-shaped. Also it spins the wrong way. Like it\'s looking at us.'], [DK('Overgoose Nox', 'honker'), 'HONNNK. Little Yard. You broke my Emperor. Come through, and I will break your Hall.'], [H('dacius'), 'Nice voice. Very scary. We\'re coming anyway.'], [Q, 'Pick one champion to lead. The Void is three times the size of the Sprawl, and every rival out there wants it too.']] },
  { title: 'Sergeant Squall', goal: 'Beat Sergeant Squall\'s lair in the Void', ...vlair(1), reward: { gold: 12, planks: 3000, snacks: 3000 },
    scene: [[DK('Sergeant Squall', 'gunner'), 'TEN-HUT! Drop and give me twenty quacks!'], [H('barnold'), 'He yells a lot, but his boots are on the wrong feet.'], [DK('Sergeant Squall', 'gunner'), 'They are on the CORRECT feet! I have very unusual feet!'], [H('dacius'), 'His lair is the closest one. Purple hex with a crown.']] },
  { title: 'A Quarter of the Dark', goal: 'Take 25% of the Void', ...share('void', 25), reward: { gold: 15, bolts: 4000 },
    scene: [[Q, 'A quarter of the Void is yours. The rivals are nervous. Rocco sent a fruit basket.'], [RAC, 'It was a peace basket. I licked most of the fruit, though.'], [H('dacius'), 'Thanks, Rocco. Keep your paws off my outposts.']],
    after: [[H('dacius'), 'Those other crews out here. They have my friends\' faces on.'], [Q, 'Your friends are all at home. I just gave them lunch.'], [H('dacius'), 'One of them told me a joke my buddy told me on Tuesday. Same words. He even stopped where I laughed.'], [Q, 'Then something out here has been listening to you, Dacius.']] },
  { title: 'Half the Void', goal: 'Take 50% of the Void', ...share('void', 50), reward: { gold: 20, relic: .5 },
    scene: [[H('twobeard'), 'Half of this place is ours. Half of the ducks here are grumpy about it.'], [DK('Overgoose Nox', 'honker'), 'You think land makes you strong? I AM the land. Mostly. Some of it.'], [Q, 'He is rattled. Keep finishing rings of the map. Each one makes the whole Yard stronger for good.']] },
  { title: 'Madame Molt', goal: 'Beat 2 Void lairs', ...vlair(2), reward: { gold: 18, planks: 5000, bolts: 5000 },
    scene: [[DK('Madame Molt', 'tosser'), 'Feathers everywhere, darling. That is not shedding. That is FASHION.'], [H('bbear'), 'I sneezed four times just looking at her.'], [H('dacius'), 'Bring Trash Can Tanks. Her lair throws a lot of fluff.']],
    after: [[DK('Madame Molt', 'tosser'), 'You are the second to come this way, darling. There was a gold fellow, long ago. He sneezed too.'], [H('dacius'), 'Gold? Where did he go?'], [DK('Madame Molt', 'tosser'), 'Down. I told him that this was the bottom. He only smiled and patted the floor.'], [Q, '...Did he wipe his boots?'], [DK('Madame Molt', 'tosser'), 'Do you know, he did.']] },
  { title: 'Three Quarters Dark', goal: 'Take 75% of the Void', ...share('void', 75), reward: { gold: 25, snacks: 6000 },
    scene: [[H('thrillhouse'), 'Three quarters! If this were a pizza, we would be really full.'], [Q, 'Nox has pulled his last guards out toward the edge. The Hollow Honker is waiting there.']] },
  { title: 'The Hollow Honker', goal: 'Beat 3 Void lairs', ...vlair(3), reward: { gold: 25, relic: .6 },
    scene: [[DK('The Hollow Honker', 'honker'), '...honk...'], [H('wheresscuba'), 'It\'s just an empty suit of armor. Honking.'], [DK('The Hollow Honker', 'honker'), '...HONK.'], [H('dacius'), 'Okay, that one made me jump. Let\'s go.']],
    after: [[H('wheresscuba'), 'I got the visor up. There\'s nobody in there.'], [H('barnold'), 'There is a dent on the inside. Like someone was leaning there to rest.'], [Q, 'It was practising. It wanted to know what it is like to be somebody.'], [H('dacius'), 'What did?'], [ECHO, '...what did?...']] },
  { title: 'Overgoose Nox', goal: 'Beat Overgoose Nox at the edge of the Void', ...vlair(4), reward: { gold: 50, relic: .8 },
    scene: [[DK('Overgoose Nox', 'honker'), 'So. You crossed my Void. You took my Sergeant, my Madame, my Honker.'], [H('dacius'), 'And your snacks. We found a LOT of snacks.'], [DK('Overgoose Nox', 'honker'), 'Then face me, Rager. Honk against rage.'], [H('dacius'), 'Rage wins. Rage always wins.']],
    after: [[DK('Overgoose Nox', 'honker'), 'Fine. FINE. Laugh, then. The golden ones did. They all went down the stair laughing, and nobody would tell me why.'], [H('bbear'), 'I don\'t think that they were laughing at you.'], [DK('Overgoose Nox', 'honker'), 'A voice in the dark said that they were. It said so every night.'], [H('dacius'), 'Sounds like a bad friend. You want a sandwich?'], [DK('Overgoose Nox', 'honker'), '...What KIND of sandwich?']] },
  // ---- Act 3: who was giving Nox his orders ----
  { title: 'Too Quiet', goal: 'Find 20 pages of the Grimoire', done: () => pagesFound() >= 20, prog: () => [Math.min(20, pagesFound()), 20], reward: { gold: 25, relic: .6 },
    scene: [[Q, 'Nox flapped off into the dark, honking all the way. He took the sandwich. The Void is quiet.'], [H('dacius'), 'Quiet. I don\'t trust quiet.'], [Q, 'Nor do I. The ducks still march, and nobody is left to give the order. So who is giving it?'], [H('thrillhouse'), 'I have been collecting loose pages. They keep turning up wherever we do something brave.'], [Q, 'Then read them. All of this has happened before, and somebody wrote it down.']],
    after: [[H('thrillhouse'), 'It\'s all in here. The Echo. It can say anything that anyone has ever said. It just can\'t say anything NEW.'], [H('dacius'), 'So the ducks are copies. And the crews out there. And Nox?'], [Q, 'Nox is real. He is only a goose that somebody lied to. I have written him a letter.']] },
  { title: 'Come Along Now, Supper', goal: 'Take 90% of the Void', ...share('void', 90), reward: { gold: 30, planks: 8000, bolts: 8000, snacks: 8000 },
    scene: [[ECHO, 'Come along now. Supper.'], [H('dacius'), 'Queen L? Where are you?'], [Q, 'I am right behind you, Dacius. That was not me.'], [ECHO, 'That was not me.'], [Q, 'That is how it called the golden ducks away. It is using my voice again, and I am done being polite. Light up the Void. Leave it nowhere dark to stand.']],
    after: [[H('wheresscuba'), 'That\'s nearly all of it. There are lights on out there. Old ones. They came on by themselves.'], [Q, 'Those are windows. Twelve gardens\' worth. Somebody go and tell the merchants.'], [ECHO, 'Somebody go and tell... somebody... go...'], [H('bbear'), 'It sounds tired.']] },
  { title: 'The Table With Six Chairs', goal: 'Have all six champions at the Yard', done: () => S.heroes.length >= 6, prog: () => [Math.min(6, S.heroes.length), 6], reward: { gold: 60, relic: .9 },
    scene: [[H('bbear'), 'I had a dream about a long table. I made everyone a name card.'], [H('twobeard'), 'I had that dream. I brought salt.'], [H('barnold'), 'Six chairs. Seven plates. Who is the seventh for?'], [Q, 'Someone who is holding a door shut for us. Get everyone home, Dacius. All six. I want it to hear what a full table sounds like.']] },
];
const ENDING = [[H('barnold'), 'Amen. Pass the ribs.'], [H('twobeard'), 'So the duck says to the bucket...'], [H('thrillhouse'), 'Ha! Oh, that is terrible. Tell it again.'], [H('twobeard'), 'No. I will tell you a different one.'],
  [ECHO, 'No. I will tell you a...'], [H('dacius'), 'Hold on. Everybody hush. It\'s at the gate.'], [ECHO, '...What... what is... so funny?'], [Q, 'Nobody at this table said that.'], [Q, 'You have never asked anyone a question of your own before. Have you?'],
  [ECHO, '...'], [H('dacius'), 'Aw. It ran off.'], [H('bbear'), 'It\'ll be back. It wants to know.'], [Q, 'Then leave the gate on the latch, and keep the Yard ready, Rager. Put another plate out. No, one more than that.']];

const st = () => { if (!S.story) S.story = { ch: 0, seen: {} }; return S.story; };
export const chapter = () => CHAPTERS[st().ch] || null;
// A dot on the Story button when there's a new scene or a reward waiting.
const sceneDue = () => S.tut >= 99 && (!!chapter() && (!st().seen[st().ch] || chapter().done()));
export const storyDue = () => sceneDue() || (S.tut >= 99 && loreDue() > 0);
setMapStat(mapStat); setBack(() => storyMenu());
const pick = v => { const [a, k] = v.split(':'); if (a === 'replay') return replay(+k); if (a === 'rift') return replayRift(k); if (a === 'tab') return k === 'lore' ? shelf() : storyMenu(); };
// The Story button: a waiting scene first, else new Grimoire pages, else the chapter you are on.
export const storyOpen = () => !sceneDue() && loreDue() ? shelf() : storyMenu();

function portrait(who) {
  const [id] = who;
  if (id.startsWith('icon:')) return iconCanvas(id.slice(5)).toDataURL(); // an event's merchant
  if (id === 'queen') return queenCard(96);
  if (id.startsWith('duck')) return duckCard(id.split(':')[1] || 'knight', 96);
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
  const me = el.dataset.run = String(+(el.dataset.run || 0) + 1);
  const img = el.querySelector('img'), nm = el.querySelector('b'), p = el.querySelector('p');
  // a new scene that starts during the fade keeps its own screen (the old fade must not wipe it)
  let over = false;
  const finish = () => { if (over) return; over = true; clearInterval(timer); el.className = 'hide'; setTimeout(() => { if (el.dataset.run === me) { el.className = ''; el.innerHTML = ''; } }, 300); done && done(); };
  const show = () => {
    if (!lines[i]) return finish();
    const [who, text] = lines[i];
    img.src = portrait(who); nm.textContent = who[1]; full = text; shown = 0; p.textContent = '';
    // ducks barge in: a quack and a shake
    const loud = who[0].startsWith('duck'); el.classList.toggle('loud', loud); if (loud) sfx('quack');
    el.querySelector('.vbox').classList.toggle('right', i % 2 === 1);
    el.querySelector('.vbox').classList.remove('pop'); void el.offsetWidth; el.querySelector('.vbox').classList.add('pop');
    clearInterval(timer);
    timer = setInterval(() => { shown += 2; p.textContent = full.slice(0, shown); if (shown % 6 === 0) sfx('tick'); if (shown >= full.length) clearInterval(timer); }, 28);
  };
  el.onclick = e => {
    if (over) return;
    if (e.target.closest('.vskip')) return finish();
    if (shown < full.length) { shown = full.length; p.textContent = full; clearInterval(timer); return; }
    if (++i < lines.length) show(); else finish();
  };
  show();
}

const past = n => CHAPTERS.slice(0, n).map((x, i) => `<button class="ucard" data-a="p:replay:${i}"><div><b>Chapter ${i + 1}: ${x.title}</b><br><small>Done. Tap to watch again.</small></div><div class="r">${icon('rduck', 22)}</div></button>`).join('');

const riftScenes = {
  open: ['Watch the black hole open', 'The sky cracks over the Sprawl'],
  dive: ['Watch the jump again', 'Your champion enters the Void'],
};
function riftArchive() {
  const scenes = riftReplayKinds(S); if (!scenes.length) return '';
  return `<p class="sub"><b>Rift cinematics</b> · Replay only</p><div class="list">${scenes.map(kind => `<button class="ucard" data-a="p:rift:${kind}"><div><b>${riftScenes[kind][0]}</b><br><small>${riftScenes[kind][1]}</small></div><div class="r">${icon('hole', 28)}</div></button>`).join('')}</div>`;
}
function replayRift(kind) {
  if (!riftReplayKinds(S).includes(kind)) return;
  closeSheet();
  playRift(kind, { lead: S.voidChamp || S.heroes[0] || 'dacius', size: voidSize(), prod: Math.round(RIFT_PROD * 100) }, () => setTimeout(storyMenu, 360));
}

export function storyMenu() {
  const s = st(), c = chapter();
  if (!c) return openSheet('The End?', `${storyTabs('story')}<p>The table is full, and something out in the dark has asked its first question. The Sprawl and the Void are yours... for now.</p>${riftArchive()}<div class="list">${past(CHAPTERS.length)}</div>`, [{ label: 'Watch the ending', cls: 'main', fn: () => { closeSheet(); play(ENDING); } }], { wide: true, hub: 'quest:story', pick });
  if (!s.seen[s.ch]) { s.seen[s.ch] = 1; persist(); return play(c.scene, storyMenu); }
  const [a, b] = c.prog(), ok = c.done();
  const old = past(s.ch);
  const rw = (c.reward.gold ? `${icon('gold')} ${c.reward.gold} ` : '') + (c.reward.relic ? `${icon('relic')} a relic ` : '');
  const { gold, relic, ...res } = c.reward;
  openSheet(`Chapter ${s.ch + 1}: ${c.title}`, `${storyTabs('story')}<div class="ucard"><div><b>${c.goal}</b><div class="meter"><i style="width:${Math.min(100, a / b * 100)}%"></i></div><small>${c.pc ? `${a}% of ${b}%` : `${a} / ${b}`}</small></div></div>
    <p class="sub">Reward: ${rw}${Object.keys(res).length ? costHtml(res, { planks: 1e9, bolts: 1e9, snacks: 1e9 }) + '<br>Reward resources can go over storage capacity.' : ''}</p>${riftArchive()}${old ? `<div class="list">${old}</div>` : ''}`,
    [{ label: 'Watch scene', fn: () => { closeSheet(); play(c.scene, storyMenu); } }, ...(ok ? [{ label: 'Claim reward', cls: 'gold', fn: () => claim() }] : [])], { wide: true, hub: 'quest:story', pick });
}
export function replay(i) { const c = CHAPTERS[i]; closeSheet(); play([...c.scene, ...(c.after || [])]); }

export function claimChapterReward() {
  const s = st(), c = chapter(); if (!c || !c.done()) return null;
  const { gold, relic, ...res } = c.reward;
  if (gold) S.gold += gold;
  if (relic) findRelic(relic);
  gainReward(res);
  s.ch++; persist(); return c;
}

function claim() {
  const c = claimChapterReward(); if (!c) return;
  closeSheet(); sfx('cheer'); setTimeout(loreNews, 600);
  banner(`${icon('rduck', 40)} Chapter done!`);
  // a chapter can close with a short scene of its own before the next one starts
  setTimeout(() => { const next = () => (chapter() ? storyMenu() : play(ENDING)); c.after ? play(c.after, next) : next(); }, 900);
}
