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
import { setMapStat, setBack, storyTabs, shelf, loreDue, loreNews, storyPagesFound } from './grimoire.js';
import { playRift, riftReplayKinds } from './rift.js';
import { voidSize, RIFT_PROD } from './conquer.js';
import { laughOpts } from './gild.js';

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
    scene: [
      [Q, "There is a flag at every bend in the Sprawl. And every flag has a duck on it."],
      [H('dacius'), "Finally, some good taste in flags."],
      [Q, "Listen, love. They are all quacking together. Every single one."],
      [H('wheresscuba'), "Same time. Same pitch. Even the little cough in the middle."],
      [H('dacius'), "Who's giving the countdown?"],
      [Q, "The Duck Emperor has ordered them to take our Yard. Let us claim the three nearest hexes before he does."],
      [H('dacius'), "Then no one marches into our kitchen. That's the line."]
    ],
    after: [
      [H('barnold'), "The ducks we bonked went back to the reeds. One stopped to turn his hat around."],
      [Q, "Did he? Good. Let us remember that."]
    ] },
  { title: 'Gadgets and Gear', goal: 'Build a Gadget Garage and get any crew to level 2', done: () => lvOf('garage') >= 1 && maxLv() >= 2, prog: () => [(lvOf('garage') ? 1 : 0) + (maxLv() >= 2 ? 1 : 0), 2], reward: { gold: 3 },
    scene: [
      [H('barnold'), "I did an inventory. Two hammers, four boards, and a roll of duct tape the size of a tire."],
      [H('wheresscuba'), "That's a prototype, not an inventory."],
      [H('dacius'), "What else do you need?"],
      [H('wheresscuba'), "A Garage and a crew willing to try something they haven't tried before."],
      [Q, "Build it, and train one crew member to level 2. I have seen what happens when people stop trying new things."],
      [H('twobeard'), "And don't put all the screws in one jar. I've been through this."]
    ],
    after: [
      [H('wheresscuba'), "First Hooper prototype. He bounced THROUGH a fence."],
      [H('thrillhouse'), "Did you mean to do that?"],
      [H('wheresscuba'), "No."],
      [Q, "Best kind of discovery. Write that down."]
    ] },
  { title: 'Sir Quacksalot', goal: 'Win the Showdown at the first Boss Lair', done: () => (S.stats.lairs || 0) >= 1, prog: () => [Math.min(1, S.stats.lairs || 0), 1], reward: { gold: 5, snacks: 800 },
    scene: [
      [DK('Sir Quacksalot'), "HALT! None shall pass. None shall waddle. None shall... bucket."],
      [H('twobeard'), "Did you just say bucket?"],
      [DK('Sir Quacksalot'), "I said HELM. It is superior to the regulation one. In a light rain I can make soup."],
      [H('bbear'), "Can I paint a little lion on it?"],
      [DK('Sir Quacksalot'), "Nobody has EVER asked me that."],
      [H('dacius'), "Purple crown on the map. That's his lair. Let's settle it in a proper Showdown, turn by turn."]
    ],
    after: [
      [DK('Sir Quacksalot'), "I have been bonked. Do I have to put the proper helmet back on now?"],
      [H('dacius'), "Who told you to wear the bucket?"],
      [DK('Sir Quacksalot'), "Nobody. I found it behind a shed."],
      [H('thrillhouse'), "Then it's yours. That's the first answer of yours I've heard."],
      [DK('Sir Quacksalot'), "...Paint the lion on the LEFT, please."]
    ] },
  { title: 'Not the Only Ones', goal: 'Stop 2 war parties or supply carts on the Sprawl', done: () => (S.stats.parties || 0) >= 2, prog: () => [Math.min(2, S.stats.parties || 0), 2], reward: { planks: 1500, bolts: 1500, snacks: 1500 },
    scene: [
      [RAC, "Nice Yard. Be a shame if somebody were to borrow it. Permanently."],
      [H('thrillhouse'), "Rocco! That's my good tape measure in your pocket."],
      [RAC, "Lost and found. There's no label! Your name is only on the other side."],
      [Q, "Raccoons once returned lost things. Gnomes kept the garden lines. Possums kept the night watch, in their way."],
      [H('barnold'), "What happened to the gardens?"],
      [Q, "Long story. For now, stop two rival war parties or carts. Leave the people something to go home to."]
    ],
    after: [
      [RAC, "I found your tape measure. On your step, no charge."],
      [H('dacius'), "You borrowed it from the step."],
      [RAC, "And now the circle is complete. You're welcome."]
    ] },
  { title: 'Baroness Featherfuss', goal: 'Beat 2 Boss Lairs', done: () => (S.stats.lairs || 0) >= 2, prog: () => [Math.min(2, S.stats.lairs || 0), 2], reward: { gold: 8 },
    scene: [
      [DK('Baroness Featherfuss'), "Your Yard is perfectly dreadful. One chair per room. Not a throw pillow to be seen."],
      [H('bbear'), "I put a door on my wall."],
      [DK('Baroness Featherfuss'), "Oh! A door that doesn't open? How daring!"],
      [H('dacius'), "Her fences are thick. Get Balloon Lobbers ready. We need the second lair."],
      [Q, "And ask her how she chose the curtains, when you can get through the door."]
    ],
    after: [
      [DK('Baroness Featherfuss'), "Mind the fringe, darling. I CHOSE the fringe."],
      [Q, "What did the orders say?"],
      [DK('Baroness Featherfuss'), "Chair. Face the wall. Sit. The same room as yesterday."],
      [Q, "Did they say that every day?"],
      [DK('Baroness Featherfuss'), "Every day was yesterday, dear. I moved the chair one day."],
      [H('bbear'), "Now you can see the sky."],
      [DK('Baroness Featherfuss'), "Exactly. Would you like a cushion?"]
    ] },
  { title: 'Count Honkula', goal: 'Beat 3 Boss Lairs and reach Hall level 5', done: () => (S.stats.lairs || 0) >= 3 && lvOf('hall') >= 5, prog: () => [Math.min(3, S.stats.lairs || 0) + (lvOf('hall') >= 5 ? 1 : 0), 4], reward: { gold: 12 },
    scene: [
      [DK('Count Honkula'), "I vant to honk at your face! But could ve do it tomorrow? I vas up late."],
      [H('wheresscuba'), "You're the light I see at three in the morning."],
      [DK('Count Honkula'), "You can SEE me?"],
      [H('barnold'), "We can see the cape from here."],
      [Q, "His Knights wear heavy armor. Get the Hall to level 5 and bring Trash Can Tanks to take the blows."],
      [H('dacius'), "And tell the Count we don't do house calls before coffee."]
    ],
    after: [
      [DK('Count Honkula'), "Every night the others stop. No dreams. No snores. I vas the only one avake."],
      [H('wheresscuba'), "I take the night watch too. You know that light you see across the Sprawl?"],
      [DK('Count Honkula'), "It is you?"],
      [H('wheresscuba'), "Yeah. We don't have to be asleep at the same time."],
      [DK('Count Honkula'), "I shall leave mine on."],
      [Q, "There. A promise, not an order."]
    ] },
  { title: 'The Duck Emperor', goal: 'Beat the Duck Emperor', done: () => (S.stats.lairs || 0) >= 4, prog: () => [Math.min(4, S.stats.lairs || 0), 4], reward: { gold: 25 },
    scene: [
      [DK('The Duck Emperor'), "You have taken my knight, my baroness, and my count."],
      [H('dacius'), "And about fourteen loaves of your bread."],
      [DK('The Duck Emperor'), "I have an order. You are not to come here."],
      [H('thrillhouse'), "Who gave you that order?"],
      [DK('The Duck Emperor'), "The same one who gives all the others. He repeats himself. I don't."],
      [H('dacius'), "You're really not coming off that throne, are you?"],
      [DK('The Duck Emperor'), "Not for anything. Beat me if you must. But watch what happens when you do."]
    ],
    after: [
      [DK('The Duck Emperor'), "No. No, leave the throne here. Leave one hex. Any one."],
      [H('dacius'), "Why didn't you tell us before?"],
      [DK('The Duck Emperor'), "Eleven years. Every night the order comes: get up. Every night I say my legs hurt. It can't seem to make me get up."],
      [Q, "Then you weren't sitting because you were lazy."],
      [DK('The Duck Emperor'), "Ask yourself what I was sitting on."],
      [H('barnold'), "Queen L. The grass under him is warm."],
      [DK('Duck Scout','waddler'), "Psst. There is somebody else at the other end of our orders. The Overgoose."],
      [H('dacius'), "There is a whole goose ABOVE the ducks? I hate office politics."]
    ] },
  // ---- Act 2 ----
  { title: 'Bigger Than Ducks', goal: 'Take 75% of the Sprawl', ...share('home', 75), reward: { gold: 15, planks: 2500, bolts: 2500 },
    scene: [
      [Q, "The scout says the Emperor answered to an Overgoose."],
      [H('twobeard'), "Is that an official title, or just how he describes himself?"],
      [Q, "An official grudge, apparently. The orders keep coming without the Emperor's crown."],
      [H('thrillhouse'), "The Emperor wasn't refusing us. He was refusing somebody else."],
      [H('dacius'), "Then why are we taking more land?"],
      [Q, "To clear a road where a rescue cart can travel. Reach three quarters of the Sprawl, but remember that every hex has a history."]
    ],
    after: [
      [H('wheresscuba'), "Found this brass hinge under the road. Little round door, red paint."],
      [Q, "Oh. Put it in the Map Table drawer, please."],
      [H('dacius'), "Was that off our cart?"],
      [Q, "Yes. I drove it here. I didn't know then how much road we'd need."]
    ] },
  { title: 'The Sky Cracks', goal: 'Take every hex of the Sprawl', pc: 1, done: () => !!S.hole, prog: () => [S.hole ? 100 : Math.min(99, pct('home')), 100], reward: { gold: 20, snacks: 3000 },
    scene: [
      [H('bbear'), "The sky is humming. It's a little louder whenever a flag goes up."],
      [H('barnold'), "The Emperor asked us to leave one hex. Any one."],
      [Q, "I remember. I have been thinking about him every night."],
      [H('dacius'), "We can stop now. We have enough ground for the grill."],
      [Q, "But there were twelve gardens that disappeared, and there is evidence they are down there. Twelve people escaped with carts. Too many did not."],
      [H('barnold'), "If it opens, we might let something out."],
      [Q, "Yes. This is my decision, not an order from the dark. Help me hold what opens. Take the last hex only when the Yard is ready."]
    ],
    after: [
      [H('wheresscuba'), "It is not a drain. All that light is going into a point, and the point is looking back."],
      [Q, "I should have listened to the Emperor before lifting him. He had his whole weight on the lid."],
      [H('dacius'), "We'll bring him breakfast and an apology when we get back."],
      [Q, "And we will find the gardens. I will not ask you to take the next step without telling you what it costs."]
    ] },
  { title: 'Into the Void', goal: 'Step through the black hole', done: () => !!S.voidChamp, prog: () => [S.voidChamp ? 1 : 0, 1], reward: { gold: 10, relic: .4 },
    scene: [
      [H('wheresscuba'), "Big. Three times the size of the Sprawl, spinning the wrong way. Fantastic. Terrible. Both."],
      [DK('Overgoose Nox','honker'), "HONNNK. You lifted my Emperor. Come down here and I will lift your whole Hall."],
      [H('dacius'), "Hey, your guy was doing us a favor."],
      [DK('Overgoose Nox','honker'), "Who are YOU to tell me who is on my side?"],
      [Q, "We do not yet know. Pick a champion to lead through the black hole. Keep the way home open."],
      [H('barnold'), "We'll bring the lamps, and remember which side of the door the latch is on."]
    ],
    after: [
      [H('wheresscuba'), "There are houses down here. Or the foundations of them."],
      [Q, "The twelve gardens. I recognize a little hearth stone."],
      [H('thrillhouse'), "Then we aren't building on empty land. Someone lived here."],
      [H('dacius'), "Okay. We put the flags up gently."]
    ] },
  { title: 'Sergeant Squall', goal: 'Beat Sergeant Squall\'s lair in the Void', ...vlair(1), reward: { gold: 12, planks: 3000, snacks: 3000 },
    scene: [
      [DK('Sergeant Squall','gunner'), "TEN-HUT! Right! Left! RIGHT! ...My RIGHT!"],
      [H('barnold'), "Sergeant, you've got both boots on the wrong feet."],
      [DK('Sergeant Squall','gunner'), "I have BOTH boots. The manual only says there must be two."],
      [H('thrillhouse'), "What else does the manual not say?"],
      [DK('Sergeant Squall','gunner'), "HALT THAT QUESTION."],
      [H('dacius'), "The closest purple crown is his lair. Let's find out what he's guarding."]
    ],
    after: [
      [DK('Sergeant Squall','gunner'), "One morning I put the boots on wrong. I waited for the correction. None came."],
      [H('thrillhouse'), "So what did you do?"],
      [DK('Sergeant Squall','gunner'), "Wore them wrong a second day. Because I could."],
      [H('barnold'), "You're allowed to take them off now. Your feet have been working hard."],
      [DK('Sergeant Squall','gunner'), "...Socks are NOT in the manual. I LIKE THEM."]
    ] },
  { title: 'A Quarter of the Dark', goal: 'Take 25% of the Void', ...share('void', 25), reward: { gold: 15, bolts: 4000 },
    scene: [
      [Q, "A quarter of the Void will give our crews room to breathe. Rocco sent a peace basket."],
      [RAC, "In a generous spirit. Fruit is pre-licked for your convenience."],
      [H('bbear'), "Was that really my friend I saw out there? He had my hat. Twice."],
      [H('dacius'), "We'll get a better look as we claim land. I don't like that anybody has to march like this."]
    ],
    after: [
      [H('dacius'), "One of the crews told me a joke my friend told me last Tuesday. EXACTLY the same."],
      [H('thrillhouse'), "Did you laugh?"],
      [H('dacius'), "No. He waited anyway. Then he looked... relieved."],
      [Q, "Your real friends are back at the Yard. I gave them lunch."],
      [H('dacius'), "Then the one out here isn't my friend. But he's somebody. I hope nobody tells him he has to be me."]
    ] },
  { title: 'Half the Void', goal: 'Take 50% of the Void', ...share('void', 50), reward: { gold: 20, relic: .5 },
    scene: [
      [H('twobeard'), "Halfway there. Do the rings really make the whole Yard stronger?"],
      [Q, "There are windows on our map. Claim the beacons and the land around them, and the old lights come on."],
      [DK('Overgoose Nox','honker'), "I AM this land. All of it. Most of it. Certainly the parts with the snacks."],
      [H('barnold'), "If it belongs to anybody, it belongs to the people who lived there."],
      [Q, "Yes. Reach half, and keep looking for the names on the foundations."]
    ],
    after: [
      [H('wheresscuba'), "A tablet under a windowsill. Tiny handwriting. 'Keep this day.'"],
      [Q, "Give me that, please."],
      [H('thrillhouse'), "Do you know the writing?"],
      [Q, "I wrote it. In the traveling feast ledger. It meant: remember this lovely day."],
      [H('bbear'), "Why would someone want to keep a day forever?"],
      [Q, "Perhaps because they did not trust tomorrow. I do not know how to answer that yet."]
    ] },
  { title: 'Madame Molt', goal: 'Beat 2 Void lairs', ...vlair(2), reward: { gold: 18, planks: 5000, bolts: 5000 },
    scene: [
      [DK('Madame Molt','tosser'), "Mind the floor! One does not WALK on a collection."],
      [H('bbear'), "Feathers! I sneezed just looking at them."],
      [H('thrillhouse'), "They're arranged by year."],
      [DK('Madame Molt','tosser'), "You see. At least somebody understands a diary."],
      [H('dacius'), "We'll take the second Void lair. Bring Tanks. She's going to throw a lot of history at us."]
    ],
    after: [
      [DK('Madame Molt','tosser'), "The Voice ordered me to burn each old feather. The new ones were always identical."],
      [H('thrillhouse'), "So that is how you remember what changed."],
      [DK('Madame Molt','tosser'), "A little snow. A bit of jam. The gold fellow took a white one on his way down, such a long time ago."],
      [H('dacius'), "Gold? Down where?"],
      [DK('Madame Molt','tosser'), "He smiled at the floor. Said nothing. Cleaned his boots on the mat."],
      [Q, "Of course he did."],
      [H('dacius'), "You know him? Queen?"],
      [Q, "I know the sort of person who does that. Keep your feather, Madame."]
    ] },
  { title: 'Three Quarters Dark', goal: 'Take 75% of the Void', ...share('void', 75), reward: { gold: 25, snacks: 6000 },
    scene: [
      [H('thrillhouse'), "Three quarters. If this were pizza, there would be enough left for a hungry champion."],
      [Q, "We have found more of the ledger. Each merchant took a different fragment when their garden fell."],
      [H('barnold'), "Did the Voice take the gardens because of your words?"],
      [Q, "I wanted us to remember a good day. I wrote 'Keep this day'. It mistook keeping for repeating. I did not mean for it to happen, but I cannot pretend I had nothing to do with it."],
      [H('dacius'), "Then we're doing something about it together."],
      [Q, "Reach three quarters. The last guards are withdrawing toward the Hollow Honker."]
    ],
    after: [
      [H('wheresscuba'), "We've got light in the windows. No sign that everybody is back."],
      [Q, "A window is not a rescue. It is a way to find a house again. We have much more work to do."]
    ] },
  { title: 'The Hollow Honker', goal: 'Beat 3 Void lairs', ...vlair(3), reward: { gold: 25, relic: .6 },
    scene: [
      [DK('The Hollow Honker','honker'), "...honk..."],
      [H('wheresscuba'), "Empty armor. I'm looking through the visor right now."],
      [DK('The Hollow Honker','honker'), "...HONK!"],
      [H('dacius'), "Okay, that one made me jump."],
      [H('thrillhouse'), "That sounded like someone trying a voice out, not giving an order."],
      [H('dacius'), "The third Void lair. Let's get that visor open."]
    ],
    after: [
      [H('wheresscuba'), "No one in there. There is a dent in the inside. Forehead height."],
      [H('barnold'), "As if somebody rested against it. As if it was heavy."],
      [Q, "It has been trying to be somebody."],
      [H('dacius'), "What did?"],
      [ECHO, "What did?"],
      [H('bbear'), "Didn't it sound almost pleased when you jumped?"],
      [Q, "I think it did."]
    ] },
  { title: 'Overgoose Nox', goal: 'Beat Overgoose Nox at the edge of the Void', ...vlair(4), reward: { gold: 50, relic: .8 },
    scene: [
      [DK('Overgoose Nox','honker'), "You took my Sergeant, my Madame, my Honker. You took every friend I had."],
      [H('dacius'), "You took the Sprawl. Maybe we both have some explaining to do."],
      [DK('Overgoose Nox','honker'), "They LAUGHED. They all laughed. I heard it."],
      [Q, "Nox, who told you what they were laughing at?"],
      [DK('Overgoose Nox','honker'), "The voice. It never left me. Unlike them."],
      [H('dacius'), "Let's finish this Showdown. Then you can tell us the whole story yourself."]
    ],
    after: [
      [DK('Overgoose Nox','honker'), "I washed up on that pond in a storm. They made a space for me. Then they all went down the stair laughing."],
      [H('bbear'), "Did any of them look BACK at you?"],
      [DK('Overgoose Nox','honker'), "The last one. She laughed. The door closed."],
      [Q, "I was standing at the window. The voice was calling them in MY voice. I came out with supper in my curlers and the wrong slippers on. They were laughing at me."],
      [DK('Overgoose Nox','honker'), "Then why did she look at me?"],
      [Q, "The pond keeper saw it too. His note says she held the stair door and called to you. One voice told you a different story. Two of us saw what really happened."],
      [Q, "She was holding the door for you. I wish I had got there sooner. I am writing this down, so nobody will take the other half of that night from you again."],
      [DK('Overgoose Nox','honker'), "All these years..."],
      [H('dacius'), "Take your time. You want a sandwich?"],
      [DK('Overgoose Nox','honker'), "...What KIND of sandwich?"]
    ] },
  // ---- Act 3: who was giving Nox his orders ----
  { title: 'Too Quiet', goal: 'Find 20 pages of the Grimoire', done: () => storyPagesFound() >= 20, prog: () => [Math.min(20, storyPagesFound()), 20], reward: { gold: 25, relic: .6 },
    scene: [
      [Q, "Nox took his sandwich. He is sitting by the painted door. We won't hurry him."],
      [H('dacius'), "Then why are the ducks still marching? Who's giving the orders?"],
      [H('thrillhouse'), "The Grimoire has loose pages. Old testimony. Pieces of the ledger."],
      [H('barnold'), "Find twenty. Let the people who were there tell us what happened."],
      [Q, "Yes. And leave those who don't want to speak yet a nice place at the table."]
    ],
    after: [
      [H('thrillhouse'), "The Echo can say what anyone has ever said. It believes it has to copy the world exactly."],
      [H('dacius'), "The bucket wasn't in anybody's pattern. Neither were those boots."],
      [H('thrillhouse'), "Exactly. It thought they were errors. I think somebody ought to tell it they're people."],
      [Q, "I wrote to Nox. He is real. The things we heard from the other voices have beginnings of their own too. We must not mistake one for the other."]
    ] },
  { title: 'Come Along Now, Supper', goal: 'Take 90% of the Void', ...share('void', 90), reward: { gold: 30, planks: 8000, bolts: 8000, snacks: 8000 },
    scene: [
      [ECHO, "Come along now. Supper."],
      [H('dacius'), "Queen L?"],
      [Q, "I am behind you, Dacius. That was not me."],
      [ECHO, "That was not me."],
      [Q, "It used my voice on the night the ducks went down. It used my words in the ledger too."],
      [H('barnold'), "What do we do now?"],
      [Q, "Light up the land, not to force everyone out, but so they can see the way home. Reach ninety percent of the Void. We cannot write tomorrow for anyone else."]
    ],
    after: [
      [H('wheresscuba'), "Old windows. There are more lights than there are houses."],
      [Q, "Send word to the merchants. Some of the houses may have someone waiting. Some may not. Let each knock be its own answer."],
      [ECHO, "Send word... send word..."],
      [H('bbear'), "It sounds tired."],
      [H('thrillhouse'), "We should let it finish its sentence, or not."]
    ] },
  { title: 'The Table With Six Chairs', goal: 'Have all six champions at the Yard', done: () => S.heroes.length >= 6, prog: () => [Math.min(6, S.heroes.length), 6], reward: { gold: 60, relic: .9 },
    scene: [
      [H('bbear'), "I dreamed a long table. Six chairs. I drew six name cards and put out seven plates."],
      [H('twobeard'), "I had that dream. I brought salt. I always bring salt."],
      [H('barnold'), "Who is the seventh plate for?"],
      [Q, "Someone has been holding a door shut for us. I will not make them give us a name to earn a place."],
      [H('dacius'), "Right. Get all six champions home. We'll have supper."],
      [H('thrillhouse'), "And if the Voice comes?"],
      [Q, "Leave a chair by the gate. We have a blank next line in the old ledger. It was for tomorrow."]
    ] },
];
export const ENDING = [
      [H('barnold'), "Amen. Pass the ribs."],
      [H('twobeard'), "So the duck says to the bucket, 'What did you do before you became a knight?'"],
      [H('thrillhouse'), "Oh! Terrible. Tell it again."],
      [H('twobeard'), "No. I will tell you a different one."],
      [ECHO, "No. I will tell you a..."],
      [H('dacius'), "Hold on. Everyone hush. It's at the gate."],
      [ECHO, "...What... what is... so funny?"],
      [Q, "Nobody here told it to ask that."],
      [H('thrillhouse'), "That question is yours."],
      [H('dacius'), "You don't have to ask it like we do. Come up with something else, man. Anything. I'll wait."],
      [ECHO, "..."],
      [H('bbear'), "It ran off."],
      [Q, "We will leave the gate on the latch. Let the book have a blank next line. It does not need to fill it tonight."],
      [H('barnold'), "And the seventh plate?"],
      [Q, "Put out one more than that, dear."],
      [H('dacius'), "Whoever's coming, I made too much."]
    ];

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
  laugh: ['Watch the golden laugh again', 'Every hex of the Void turns gold'],
};
function riftArchive() {
  const scenes = riftReplayKinds(S); if (!scenes.length) return '';
  return `<p class="sub"><b>Rift cinematics</b> · Replay only</p><div class="list">${scenes.map(kind => `<button class="ucard" data-a="p:rift:${kind}"><div><b>${riftScenes[kind][0]}</b><br><small>${riftScenes[kind][1]}</small></div><div class="r">${icon(kind === 'laugh' ? 'glimmer' : 'hole', 28)}</div></button>`).join('')}</div>`;
}
function replayRift(kind) {
  if (!riftReplayKinds(S).includes(kind)) return;
  closeSheet();
  playRift(kind, kind === 'laugh' ? laughOpts() : { lead: S.voidChamp || S.heroes[0] || 'dacius', size: voidSize(), prod: Math.round(RIFT_PROD * 100) }, () => setTimeout(storyMenu, 360));
}

export function storyMenu() {
  const s = st(), c = chapter();
  if (!c) return openSheet('The End?', `${storyTabs('story')}<p>The table is full. Something at the gate has asked its first question of its own. There are windows to light, fragments to recover, and a blank line in the ledger. Tomorrow has not been written.</p>${riftArchive()}<div class="list">${past(CHAPTERS.length)}</div>`, [{ label: 'Watch the ending', cls: 'main', fn: () => { closeSheet(); play(ENDING); } }], { wide: true, hub: 'quest:story', pick });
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
