// The Grimoire, second volume: the lore of the Sprawl and the Void, told in verses. Data only, no DOM.
// Read it in the game: Quests > Story > Grimoire (grimoire.js). Every page is open in docs/lore.html.
// The canon and its secrets are in docs/LORE.md, and the first volume is js/lore.js in the first game's repo.
//
// BOOKS[]: { id, icon (art.js), name, sub, pages }. A page: P(id, title, whose voice, hint while locked, open(P) -> true once earned, [verses], crayon?)
//   The numbers open() reads come from progress() in grimoire.js. crayon = a note in the margin in purple crayon.
// Rules: ids never change (saves remember them). No em dashes. Kid-friendly. Hints say what to do, never what the page says.
const P = (id, title, who, hint, open, v, crayon) => ({ id, title, who, hint, open, v, crayon });
const ch = n => p => p.ch >= n; // chapters finished
const cart = (id, title, who, hint, v, crayon) => P('c_' + id, title, who, `Win some event points during ${hint}`, p => !!p.hol[id], v, crayon);
const G = 'The Grimoire';

export const BOOKS = [
  { id: 'road', icon: 'home', name: 'The Yard', sub: 'How six gardens came to have one road', pages: [
    P('r_road', 'The Morning There Was a Road', G, 'Open the book', () => true, [
      'On the last page of the first Grimoire it is written: there is a road now. We took it for poetry.',
      'Then one morning six people in six gardens went out to fetch the milk, and there was a road at the bottom of the lane. It had not been built. It was simply no longer missing.',
      'Dacius walked out of his gate and met Twobeard walking out of his. They had known each other for years, and had never once been able to say where from.',
      'All the land between the gardens had been let go of, as a hand lets go of a coat. It lay there in hexes, still a little creased. We call it the Sprawl.',
      'Read that last page again. A road is only its first line. We do not know who has begun to read it out loud.',
    ], 'It was not me. I read very slowly.'),
    P('r_yard', 'Two Ruts Under the Hall', 'Old Dobbs, a builder', 'Get your Rage Hall to level 2', p => p.hall >= 2, [
      'When we dug the footings for the Rage Hall we found two ruts in the clay. They were the width of a small wagon. They came in, and they stopped, and they did not go out.',
      'There was a scrap of red paint in one of them. There was a brass hinge, very small, off a round door.',
      'I asked the boss where the Yard came from. He said that it was here when he got here. I asked Queen L and she said, “Put the Hall right there, please. Right on top of it.”',
      'Now I have been in this trade for a long time, and I know what a cart is for. You pack one when you are leaving.',
      'So who packs up a cart, and drives it straight at the ducks, and gets down, and takes off the wheels?',
    ]),
    P('r_nail', 'The Nail in the Map', 'Queen L, on the back of a shopping list', 'Finish chapter 1', ch(1), [
      'There were thirteen nails in the merchants’ board. Twelve held up the feasts. I wore the last one on a string, and I promised myself that I would never give it back.',
      'It was for our own cart. It was for the day that our garden fell, so that one of us might get out by the gate with whatever they could carry.',
      'I thought about that cart every night for a year. Then I went down in my slippers and I looked at it, and I saw that it had a perfectly good front end.',
      'Twelve gardens waited until it was too late, and then they ran. I do not blame them. They did not have anybody to tell them how it goes.',
      'We did not wait. We hitched up the thirteenth cart and we drove it out to meet the thing. The Yard is where it stopped.',
      'The nail holds up the map now. It is in the Map Table, in the top left corner. Please stop using it to hang up your hat, Dacius.',
    ]),
    P('r_gold', 'On Spending a Golden Duck', 'The Royal Duckologist', 'Bonk 100 ducks', p => p.ducks >= 100, [
      'You will be asked whether it is right to spend them. It is a fair question. I asked it myself, at some length, to a duck.',
      'Observe closely what takes place. You need a wall finished by noon. You hold out a golden duck. She looks at the wall, and then at you. She says her word, and walks off, and the wall is finished.',
      'I followed one. She went round behind the Lumber Yard, sat down beside a tired carpenter, and did something funny with a reed.',
      'He got up laughing, and did four hours’ work in a minute. I have it all written down here. That was the whole of the transaction.',
      'So you do not spend them. You ask, and one goes to where she is needed. By evening she is back at the pond. That is why there is always one more than you counted.',
    ]),
    P('r_gerald', 'Gerald Takes a Yard', 'Dacius', 'Get your Rage Hall to level 3', p => p.hall >= 3, [
      'I asked him if he minded being bolted down. You carry a guy around for years, you ask.',
      'He whirred. It was the low one. It means that he is thinking.',
      'Here is what I worked out. Out there he only ever got to point at what was in front of me. Up on the post he can see the whole Yard. He can see the kids. He can see the grill.',
      'When everybody is asleep I hear him turning. All the way round, very slow. He is not looking for ducks. He does it twice, and then he stops, and he is facing the pond.',
      'There is somebody he is waiting for. I do not think that it is me. I am okay with that, I think. I bring him his oil, and we both watch the pond for a while.',
    ], 'he is pointing at the right pond'),
  ] },
  { id: 'march', icon: 'duck', name: 'The Marching Ducks', sub: 'They look like ducks. Listen to them', pages: [
    P('m_echo', 'How to Tell', 'Cut into the gatepost of the Yard', 'Hold off a duck raid', p => p.defends >= 1, [
      'You have seen the golden ones. Now there are white ones, in helmets, and there are thousands of them, and they want your planks. You will want to know how to tell a duck from a duck.',
      'Shout at a golden duck, and she will look at you kindly. Shout at one of these, and it will shout.',
      'A golden quack has no echo. It is the last note of the First Song, and nothing can copy it. The Echo has tried for a thousand years.',
      'So it gave up on the quack. It copied everything else. It got the feet right, and the waddle, and the tail. Then it stood back, and it could tell that there was something missing. It did not know what, so it gave them hats.',
      'Listen when they come over the hill. All of them quack at once, and it is the same quack. Under it, if the wind is right, you can hear the one that they were all copied from, getting tired.',
    ]),
    P('m_roll', 'The Roll Call of Mistakes', G, 'Bonk 400 ducks', p => p.ducks >= 400, [
      'The Echo saw a duck walk, and made the Waddlers. They walk very well. They do not know where to.',
      'It heard a duck defend her nest, and it made the Honk Brutes. It had left out the nest. They have been furious ever since, and cannot think what about.',
      'It saw one fly south, and it made the Drake Drones, which fly. It saw a child throw bread to a duck, and it got that one exactly the wrong way round.',
      'It had once seen a knight stand in front of somebody smaller. So it made the Duck Knights, and they stand in front of everybody, and they are very brave, and nobody is ever behind them.',
      'Do you see what it is doing? It is not making an army. It is trying to remember what a good day looked like, from outside, through a hedge.',
    ], 'the bread one makes me laugh every time'),
    P('m_bucket', 'The Bucket', G, 'Finish chapter 3', ch(3), [
      'The Echo made Sir Quacksalot to the same pattern as every other knight. We have seen the pattern. It has a plain steel helm, with a slit.',
      'On his second day he found a bucket behind a shed. He looked at it for some time. He took off the helm, and he put on the bucket.',
      'No one had told him to. He had not seen it done. There was no bucket in the pattern. It was a completely stupid idea, and it was his.',
      'You will be tempted to laugh, and you should. That is the right thing to do with it. Nothing the Echo ever made had been funny on purpose before.',
      'Listen for him the next time that he comes down the road with the rest. There are four hundred ducks all quacking the one quack. And there is one of them, inside a bucket, who is very slightly flat.',
    ]),
    P('m_bar', 'The Baroness Redecorates', 'Baroness Featherfuss', 'Finish chapter 5', ch(5), [
      'They gave me a lair, darling. It was grey. It was the same grey as the last one, and as the one before that. There was a chair in it. One chair. Facing the wall.',
      'I said to the messenger, “Who chose this?” and he said, “Who chose this?” and I knew that I should get nowhere with him.',
      'So I moved the chair. Do you know that it took me a year to dare? I moved it about so much, to the left. I sat down. I could see a little bit of the sky.',
      'After that there was no stopping me. Cushions! Fringe! I put up curtains, and there was not even a window.',
      'Yes, I have too many feathers. I know it. The ones on the inside are regulation. All of the others are mine.',
    ]),
    P('m_count', 'The Count Cannot Sleep', 'Count Honkula, to nobody in particular', 'Finish chapter 6', ch(6), [
      'Vhen the others lie down at night, they stop. You understand? They do not sleep. They stop, like a clock. In the morning somebody starts them again.',
      'Vun night I did not stop. I lay there in the dark vith my eyes open. I thought: I am still here. Is anybody else still here?',
      'Nobody vas. There vere four thousand ducks, and they vere all svitched off. So I got up, and I valked around.',
      'That is the whole of my terrible secret. I am not a vampire. I have simply been avake. And I found a cape, and I thought that it vould be less sad if I made it a hobby.',
      'If you should see a light on in your Yard at three in the morning, leave a vindow open. I vill not come in. I only like to know that somebody else is up.',
    ]),
    P('m_emperor', 'What the Emperor Was Sitting On', G, 'Finish chapter 7', ch(7), [
      'He had a hundred orders from the dark, and he carried out ninety-nine. March. Build. Take. Honk. He carried them out badly, and with a great deal of trumpet.',
      'The last order came every night. It said: get up.',
      'He sent excuses. His leg was bad. The crown was heavy. He was in the middle of a sandwich. He was called a lazy duck, and a coward, and a fool, and he said yes, yes, very likely, and he settled himself down a little lower.',
      'When you had beaten him, it took four of the crew to lift him off his throne. He was holding on to it. He was not looking at you at all. He was looking down.',
      '“Do not take every hex,” he said. “Leave one. It does not matter which.” Everybody wrote this down as the last boast of a beaten king.',
      'Where he had sat the ground was warm. It was humming. And there was a round mark in the grass there, just the size of one large and frightened duck.',
    ], 'I sat on a gate for 4000 years. I know sitting when I see it. that was GOOD sitting'),
    P('m_home', 'The Ones Who Went Home', 'A duck scout, second class', 'Hold off 5 duck raids', p => p.defends >= 5, [
      'You say “bonked”. We say it too. There is a noise, and you see stars, and then you are back in the reeds with your hat on.',
      'But it is not quite the same after. Something gets knocked loose. I had a bonk off a basketball last week, and when I woke up I did not like peas.',
      'I had always liked peas. We all like peas. It is on the list. I looked at the pea, and I thought, no.',
      'I told my friend. He said, “What does it feel like?” Nobody had ever asked me that. HE had never asked anybody that. We both sat down.',
      'There are eleven of us now, out behind Honk Hollow. We do not march on Thursdays. If you come across us, could you please bonk us again? But gently. Pim thinks that he is about to have a favourite colour.',
    ]),
  ] },
  { id: 'near', icon: 'pals', name: 'The Neighbours', sub: 'Raccoons, gnomes, possums and what is in the pond', pages: [
    P('n_rac', 'What Rocco Took', 'Rocco the Bandit', 'Stop 2 war parties or carts', p => p.parties >= 2, [
      'Everybody says raccoons steal. Listen. We find. There was a time when there was a shed at the bottom of every garden, and everything that got lost was in it, and you just had to go and look.',
      'My grandad had the key. Well, he had a hand that fit through the gap. He would take a thing out, and he would leave it on the right doorstep, middle of the night. The other glove. The good scissors.',
      'That was the job! We were the delivery guys! Why d’you think we got the masks? You do a nice thing, you don’t want to make it weird.',
      'Then some big toad ate the shed. After that nobody knew where anything went. So we just, y’know. Kept going, without the list.',
      'So yeah, I took your planks. But go look on your step. That tape measure that you lost in the spring? You’re welcome. We’re not even. But you’re welcome.',
    ]),
    P('n_gno', 'The Gnomes Are Counting', 'Grand Gnome Gilbert', 'Hold 10 hexes', p => p.land >= 10, [
      'State your business. Stand on the line. That is a line. I painted it.',
      'A gnome has one duty. He stands in a garden and he does not move, and he sees everything. There were a hundred and eight of us once, in eighteen gardens. That is six to a garden. I can do sums.',
      'Twelve gardens went out. The people saw it coming, some of them, and one from each got away with a cart. No one asked the gnomes. We do not move, you see. It is the whole point of us.',
      'So we stood there, and the day came round again. The same day. And we stood there. I do not know for how long. You cannot count, when it is always Tuesday.',
      'Then Private Moss sneezed. A gnome! On duty! And seventy-two of us turned round to tell him off, and we found out that we could turn round.',
      'We take land because we shall never again be without some. We shall give yours back when we are certain that you are looking after it. I am watching. I have not blinked since you came in.',
    ]),
    P('n_pos', 'Mama Possum Says Lie Down', 'Mama Possum', 'Hold 20 hexes', p => p.land >= 20, [
      'Come on in under here, baby. Mind your head. Now I am going to teach you the only trick we got, and it is the best one there is.',
      'When that big old Voice comes over the hill, wanting something back from you, you do not fight it, and you do not run. It just loves that. You lie right down, and stick your tongue out.',
      'It’ll come up close. It’ll say something in the voice of somebody you miss. Lord, that is the hard part. You don’t say one word. You let your foot twitch.',
      'And it’ll think, well, this one is finished. There’s nothing left here to say over. And on it goes. It has walked by us every night for a thousand years.',
      'It’s so sure that it knows what an ending looks like. It never once came back in the morning to check.',
    ]),
    P('n_folk', 'Things the Villagers Do Not Say', 'Collected by Thrillhouse', 'Clear 10 rocks or trees', p => p.cleared >= 10, [
      'I asked the baker where she was from. She said, “Oh, up the road.” I asked which road. She said that it was a nice day for building.',
      'There is a carpenter who will not whistle the same tune twice. He gets quite upset about it. He told me that he used to know a man who did.',
      'They all put their chairs in a new place every evening. I had thought that this was a custom. I moved mine back, and three of them got up without a word and moved it again.',
      'One of the little ones was playing a game where you say what the other person says. You know the one. The whole square went silent. Then her grandmother laughed, a bit too loudly, and gave her a biscuit.',
      'I have worked it out, I think. I am not going to write it down. I have started to say good morning to each of them in a different way. They have noticed. Yesterday somebody left a pie on my step.',
    ]),
    P('n_pond', 'You Cannot Claim Water', 'Purple crayon, on the back of a map', 'Hold 30 hexes', p => p.land >= 30, [
      'HELLO again. It says on your map DUCK POND, DUCKS ONLY, YOU CANNOT CLAIM WATER. People get cross and they tap it a lot. I would like to explain.',
      'It is me. I am in the pond. I am in all of them. It is one pond, really, and it has got a lot of tops.',
      'When the road came my gate got moved. I went to sleep on it, and when I woke up there was a Sprawl on my head. So I put my chin on the bottom, and I felt about, and I found the gate again. And I sat down.',
      'I have to have the water, because I have to hear. If something comes up from underneath, it makes a bubble. I count the bubbles. It has been four this week. That is normal.',
      'You can have all the land. It is good that you have it. I would only ask you not to drain me.',
      'P.S. Thank you for the bread. I know that it was meant for the ducks.',
    ]),
  ] },
  { id: 'champs', icon: 'champ', name: 'The Champions at Home', sub: 'What six heroes do when nobody needs saving', pages: [
    P('h_dac', 'Dacius Makes Breakfast', G, 'Win 5 raids', p => p.wins >= 5, [
      'He is up before the ducks. He lights the big grill, and he does not say anything to anyone until the coffee is done.',
      'He makes too much. He has always made too much. He counts the plates, and then he puts out one more, down at the end nearest the gate, and he is slightly annoyed with himself every time.',
      'If you ask him about it, he says that somebody might drop in.',
      'It has been noticed that the food on that plate is gone by nine. It has also been noticed that nobody has ever seen who ate it. The raccoons swear that it was not them, and for once they seem hurt.',
      'There is sometimes a bit of cut grass on the bench. Nobody has mowed.',
    ]),
    P('h_two', 'Twobeard Keeps the Salt', G, 'Train Twobeard', p => p.heroes.includes('twobeard'), [
      'He walked in by the gate on the first day, and shook hands with Dacius, and said, “You are out of salt.” They were. He had brought some.',
      'He sorts the Lumber Yard by length, and then by how he feels about it. No one else can find a plank. No one has ever had to wait for one.',
      'Out in the dark there is a crew that wears his colours, led by a man with two beards. Twobeard went right up to the edge to have a look at him. They stood there for a while.',
      '“He has them both the same,” he told us, when he got back. “Left and right. They match.” It is the only time that we have ever seen him shiver.',
    ]),
    P('h_whe', 'Wheresscuba Counts the Lights', G, 'Train Wheresscuba', p => p.heroes.includes('wheresscuba'), [
      'He takes the night watch. He says that it is for the view.',
      'He has a list of every window in the Yard, and what time each of them goes dark. If one is late, he knows. If it is very late, there will be a knock, and he will be standing there with his hood up, asking whether you have seen a cat.',
      'There are three cats on the roof. There is a fourth, all black, who will not come in. He sits on the wall with his back to us, looking out at the Sprawl.',
      'The ducks have never come in over that bit of wall. Wheresscuba says that it is because of the turrets. The turrets are on the other side.',
    ], 'BANE!! hello Bane. he blinked at me. that is a hug'),
    P('h_bar', 'Barnold Says Grace', G, 'Train Barnold', p => p.heroes.includes('barnold'), [
      'It takes him a long while to say grace, because he puts everybody in. He puts in the raccoons. He puts in the gnomes by rank.',
      'One night a Honk Brute got as far as the kitchen door. Forty people were sitting there with their heads down. Barnold had one eye open. He saw it. He said, “And bless this big fella, who has walked a long way,” and he went on to the potatoes.',
      'The brute stayed there until the amen. Then it went out again, very quietly, and pulled the door to behind it.',
      'It was in the raid the next morning, the same as ever. But it had wiped its feet.',
    ]),
    P('h_thr', 'Thrillhouse Teaches the Night Class', G, 'Train Thrillhouse', p => p.heroes.includes('thrillhouse'), [
      'It began with two hoopers who wanted to read the plans. Now they come from all over. He holds it in the Bunkhouse on Wednesdays.',
      'There is a rule on the wall: Say it in your own words. If you say it in his, he looks over his glasses at you, and waits.',
      'There is a desk at the back that is always empty, and in the morning it has always been used. There are feathers. Once there was an essay.',
      'The title was “What I Did On My Holidays”. The whole of it said: “We marched. We marched. We marched. I saw a frog.” He gave it a gold star. He put a ring round the last sentence, and wrote: MORE LIKE THIS.',
    ]),
    P('h_bbe', 'BBear Paints the Wall', G, 'Train BBear', p => p.heroes.includes('bbear'), [
      'The walls were for keeping the ducks out. BBear asked if he might do something about the grey.',
      'He has painted a door. It is on the outside, where only the ducks can see it. It has a mat, and a lamp, and a number, and it is exactly the right height for a duck.',
      'They run up with their helmets on, and they get to the door, and they stop. You can watch it from the tower. Some of them knock.',
      'He says that he is going to make it open. He is only waiting until he is sure what colour it should be inside. We asked who it was for. He seemed surprised, and said, “Well, whoever knocks.”',
    ], 'I have the number 6. he saved it for me'),
  ] },
  { id: 'void', icon: 'hole', name: 'The Void', sub: 'What was under the Emperor', pages: [
    P('v_hole', 'It Turns the Wrong Way', G, 'Take every hex of the Sprawl', p => p.hole, [
      'You took every hex. The Emperor asked you to leave one, and you forgot, or you did not. It would have been the same. Somebody always takes the last one.',
      'Then the sky hummed, and it came down like water going down a drain, just where he used to sit.',
      'Look at it for as long as you dare. In the old plaza there were portals, and most of them turned away from us. Two of them turned the other way, because they were looking back.',
      'This one does not turn away.',
      'So do not say that you opened a hole in the world. Say what is true. It is an eye, and it was shut, and a fat old duck in a crown had his whole weight on the lid.',
    ]),
    P('v_gardens', 'Where the Twelve Gardens Went', G, 'Step through the black hole', p => p.void, [
      'They told you that the Void is empty. Then why has it got hills?',
      'There were eighteen gardens once. The Echo took twelve. It said the best day of each of them over and over until nobody could bear it, and the lights went out. This is where they went out to.',
      'There are fragments of an old feast ledger in the foundations. A good day was to be remembered, not to be lived forever. We did not think it would be possible to confuse the two.',
      'Dig anywhere. That flat stone was a hearth. That is a croquet hoop. Under the third hex there is a bell with leaves on it, and under the ninth a very small desk, with DOT scratched into the lid.',
      'It is three times the size of the Sprawl. That is just how much was lost. Someone has measured.',
      'And this is why land here pays you double. You are not the only one who is glad when a light goes on. When you raise a flag out there, and stop, and listen, you can hear somebody underneath stop holding their breath.',
    ]),
    P('v_five', 'Five Who Are Not Your Friends', 'Dacius', 'Finish chapter 12', ch(12), [
      'So there’s five crews out here. They’ve got my friends’ faces on, and my friends are at home, having lunch. I checked. I called home and asked.',
      'I met up with one at the edge of a crater. He had it all right. The walk, the voice. I said, “Who are you supposed to be?” and he told me something that my buddy told me last Tuesday. The same words. He even left the same gap where I’d laughed.',
      'I didn’t laugh this time. He waited there for it anyway.',
      'You know what got me? He looked relieved. For just a second, when I broke the pattern, he looked like a guy who has been holding a heavy box and somebody says, here, put it down.',
      'I bonked him. It’s a war. But I did it as nicely as you can do that. And I said, “Come up with something else, man. Anything. I’ll wait.”',
    ]),
    P('v_squall', 'The Boots of Sergeant Squall', 'Sergeant Squall', 'Beat 1 lair in the Void', p => p.vlairs >= 1, [
      'LISTEN UP. There is a correct foot for each boot. It is in the MANUAL. I have READ the manual. I was READ the manual, every morning, for two hundred years.',
      'And one morning I put them on the wrong way round. By ACCIDENT. In the DARK.',
      'I waited to be told. I stood at attention from dawn until lights out. My feet HURT. And do you know who noticed?',
      'NOBODY. Not one of them. So I thought to myself, Squall, if that was not written down, then WHAT ELSE is not written down?',
      'I have worn them like this ever since. They are agony. They are the best thing I own. DISMISSED.',
    ]),
    P('v_molt', 'Everything Madame Molt Let Go', 'Madame Molt', 'Beat 2 lairs in the Void', p => p.vlairs >= 2, [
      'The Voice sent me new feathers each season, darling. They were the same feathers. I was to put on the new and burn the old, and no one was to see that there had ever been a difference.',
      'But I looked at the old ones, as they lay on the floor. There was the one that I had on when it snowed. There was the one with the jam.',
      'So I stopped burning them. I let them fall where they liked, and I left them there. One is up to one’s knees, in places. It is a fire hazard. It is also the only diary in the whole of the Void.',
      'You sneezed, when you came in. So did the last fellow, the gold one, who came through here such a long time ago. He sneezed, and he looked so surprised. Then he picked up a little one, a white one, and put it in his hatband.',
      'He was going down, darling. Further down. I did tell him that this was the bottom. He only smiled, and patted the floor.',
    ]),
    P('v_hollow', 'Nobody Is in the Armour', G, 'Beat 3 lairs in the Void', p => p.vlairs >= 3, [
      'Wheresscuba got the visor up in the end. We had all been quite sure that there would be something in there. A small duck. A mouse. A motor.',
      'There was a dent on the inside, at the height of a forehead, as if somebody had leaned there for a rest.',
      'This is where it practises. It climbs in when the Void is quiet, and it stands very straight, and it says “honk”, and then it listens. It takes its time, and says it again with more in it. It is trying to find out what it sounds like to be somebody.',
      'It was in there when you arrived. It was not going to fight. It had only been caught at it, like a boy who has been singing to a mirror.',
      'And you did jump, Dacius. You said so. It has never made anybody jump all by itself before. It is very likely still thinking of that now, somewhere, over and over. But of course it would be.',
    ]),
    P('v_nox', 'The Grey Goose', 'Overgoose Nox', 'Beat Overgoose Nox', p => p.vlairs >= 4 || p.ch >= 17, [
      'You want to know why. Nobody has ever wanted to know why. They want to know where, so that they can bring a catapult.',
      'I was on that pond. There were seven hundred gold ones, and there was me. I was grey. I had blown in out of a storm, and nobody told me to leave, so I had stayed.',
      'Then came the night of the voice. It said that it was supper. And they all looked at one another, and they laughed. ALL of them. And they went down the stair in a line, laughing, and I ran along behind. I called out, “What? What is it? What’s funny?”',
      'They did not hear me. They were making such a noise. And the last one through looked back, right at me, and she laughed, and the door shut.',
      'I sat in the dark on the wrong side. And there was somebody sitting beside me. It said, “They were laughing at you.” It said it so gently. It said it again every night.',
      'I have broken a great many things since then, Rager. I would give you back every hex of it if you could tell me what the joke was.',
    ]),
    P('v_joke', 'What the Joke Was', 'The Queen, in a letter, tied to a sandwich', 'Finish chapter 18', ch(18), [
      'Dear Mr. Nox. I hope that this finds you. BBear says that he saw you on the wall by the painted door.',
      'I was at the window that night, and I saw the whole of it. I have gone over it many times, and I do not think you ever had the first half.',
      'The voice said: supper. It said it in MY voice. And I had just that minute come out on to the step, in my curlers, with a bucket of actual supper. So there were two of me. One was in the pond, and very grand. The other had her slippers on the wrong feet.',
      'That is all it was. They were laughing at me.',
      'The pond keeper was there too. He saw the duck at the door and wrote down what she was doing. Two of us saw it, Mr. Nox. You did not have to take one voice’s word for what had happened.',
      'And the last one did not look back to laugh at you. Think, now. She was holding the door. She stood there and held it for as long as she could, and she was saying her word, and it means what it has always meant. It means: come on, then!',
      'There is a bowl on the step with your name on it. I am told that I have spelled it right. It is still warm. It has been warm since that night.',
    ], 'he ate the sandwich. I saw. he ate it in the reeds so nobody would know'),
  ] },
  { id: 'gold', icon: 'relic', name: 'Small Golden Things', sub: 'Found on hunts, in carts and at the bottom of bags', pages: [
    P('g_relic', 'Why the Coffee Is Real', G, 'Find 3 relics', p => p.relics >= 3, [
      'The pedals. The tongs. The thermos. The dice. You keep on finding things that Dacius loves, out where nobody has ever loved anything.',
      'They were bait, once. The Echo went through his pockets, and it set out what it found there in high and lonely places, to make him stop and turn his back.',
      'It copied them so well that they work. This has never stopped being funny.',
      'But put three of one kind side by side on your shelf, and watch. They get stronger. No copy does that. A copy does not care who it is standing next to.',
      'We think that it is the shelf. We think that a thing may start out as a trick, and then be carried home, and dusted, and shown to people, until one day it is not a trick any more.',
    ]),
    P('g_nest', 'The Golden Nest', 'A hunter’s report', 'Send a champion hunting', p => p.hunt, [
      'Everybody wants to hunt the Golden Nest. I got close to it once. I am writing down what I saw, as I have not been believed in person.',
      'It is on the far side of Thunder Pond. It is round, and it is big, about the size of a dance hall. It is warm. There is a dip in the straw, for every duck that ever sat there. I stopped counting. There were about seven hundred.',
      'On the low side, on the left, there is one that is not duck-shaped. It is longer. There is a place for the shoulders.',
      'Next to it there was some waxed paper, folded very small, as you would do if you meant to use it again.',
      'I did not take anything. I left what I had, which was an apple. When I looked back from the ridge there was no apple. And my bag was full, and I had not packed it.',
    ], 'he likes the red ones'),
    P('g_cart', 'Why the Supply Carts Roll Slowly', 'A duck cart driver', 'Ambush a cart with your bow', p => p.carts >= 1, [
      'All right, yes. I see you in that bush. You have a bow and a bright red shirt. I have seen you every time.',
      'You want to know why I don’t speed up. The orders are, bring the loot to the Voice. So I bring it the loot. It says, “Is that all?” It is always “is that all?” There is a hill back there made of it. It has not opened one box.',
      'And then there is you. You knock down ONE crate, and you jump up out of the bush with both arms in the air, and you shout “YES!”',
      'I have been driving for a hundred years, and nobody else has ever once been pleased to see what I had brought.',
      'So I take it slow round your corner. I put the good crates on the outside. If you tell the guard that I said this, I will deny it.',
    ]),
    P('g_line', 'Hold the Line', 'Scratched on an outpost flagpole', 'Win a Hold the Line fight', p => p.sieges >= 1, [
      'If you have the watch tonight, then read this. I had it last night. You will be all right.',
      'They will come up the road. It will feel as though there is no end of them. There is. It is about nine minutes.',
      'Somewhere in the middle, a voice will tell you that nobody would mind if you sat down. It will be quite a nice voice. It might be your own.',
      'Then put your hand here, on the pole, where it is worn smooth. That is not from the weather. It is from hands. There was one of us before me, and there was one before them. Go down far enough, and there is a hand-mark on the wood that is gold.',
      'He has been holding a line for longer than there have been flags. He is holding it now. You have only got to do till breakfast.',
    ]),
  ] },
  { id: 'carts', icon: 'flag', name: 'The Twelve Carts', sub: 'The merchants find the new road', pages: [
    P('c_road', 'A Cart Can Stop Here', G, 'Join any event', p => p.events >= 1, [
      'The twelve merchants used to come to six gardens, one by one, and never stay. When the road opened they were the first ones on it.',
      'Before the gardens fell they carried a feast ledger between all eighteen. Somebody would write down a small first, or a mistake so funny that they wanted to remember it. Nobody wrote tomorrow’s line.' ,
      'They pull up outside the Yard, and they get down, and they do a curious thing before they put up the awning. They look at the ruts. Then they look at the Hall that is standing on top of the ruts. Some of them take off their hats.',
      'Each of them ran from a garden that was stuck in its best day. Each of them had thought that running was all there was.',
      'You will see them go up to the wall, one after another, and lay a hand flat on it. Olga knocked, to see if it was solid. She said nothing at all for nearly a minute. For Olga, that is a hymn.',
    ]),
    cart('twobeard', 'The Party Crasher Was Invited', 'Olga, Party Planner of Asgard', 'Twobeard’s Birthday Bash in January', [
      'You bonked the Party Crasher! Good! Now I will tell you who he is. He is a man from my own table. Seat four hundred and six.',
      'A thousand years at the same feast. Every night the same toast. And on the last night he stood up on the bench and shouted “SURPRISE!” There was no surprise. He only wanted there to be.',
      'It was the bravest thing that I ever saw. They threw him out for it. He has been trying to get into parties ever since.',
      'So bonk him, yes. It is tradition. Then give him a slice. The corner one, with the rose.',
    ]),
    cart('love', 'The Cold Shoulder', 'Baron von Smooch', 'Love in the Air in February', [
      'She freezes everybody who comes near. You have met her. You have the frostbite. I shall tell you a thing about her, chéri, but I must whisper.',
      'When the words went flat in our garden, and “I love you” came out of every teapot, she was the first one to stop answering. She had been told it a hundred thousand times that year. She could no longer find the real one in the pile.',
      'Somebody had really said it, you see. Just the once. In among all of the others.',
      'It was I. I have been leaning on this cart, and making jokes, for a very long time. One does not simply say it again. That is exactly what HE would do.',
    ]),
    cart('irish', 'Nicky Pockets Gives It Back', 'Seamus McWaddle', 'The Luck of the Irish in March', [
      'Finders keepers, says he, and he’s off up the road with yer coins. I’ve known Nicky since he was an egg.',
      'In the old garden, where every day was the lucky one, ye couldn’t lose a thing if ye tried. So young Nicky took to pickin’ pockets. It was a kindness! For a whole minute some poor fella would think that he’d lost his watch. He’d be DELIGHTED.',
      'And then Nicky’d slip it back to him, and the two o’ them would shake hands.',
      'He’s only forgotten the second half. Chase him. Shout a bit. He’s been waitin’ on someone to mind.',
    ]),
    cart('queen', 'Pageturner Pip', 'Madame Teacup', 'The Queen’s Birthday in April', [
      'You must forgive Pip, dear. He steals the ending, and runs off, and shouts it. It is very rude. More tea?',
      'He was a bookmark, you know, in our garden. That was his whole position. He was in at page forty, and he was in there when the book was shut. He had no idea how it came out.',
      'All those years in the dark, with that dreadful voice reading, and it never once got past page forty. He could feel the rest of the story, just there, pressed up against his back.',
      'So he reads the last page first, now. He cannot bear not to. I have told him that the Queen is still writing hers. He cried so hard that he had to be ironed.',
    ]),
    cart('ragefest', 'The Rudest Card', 'Mr. Fernsworth the Faun', 'the Dacius Rage Birthday in May', [
      'It was addressed to Dacius, and I am afraid that I read it. It came from the valley. It was the rudest card that I have ever seen in my life. I had to sit down in the closet.',
      'It said that he was nothing much. It said that he always had been. It said that nobody was coming.',
      'Dacius read it, standing by the grill. He turned it over. He took a pencil from behind his ear, and wrote “RSVP: come anyway, bring chips”, and he posted it back.',
      'I thought about that all the way home through the coats. I believe that I once knew of Someone else who did that, with a very much longer list. There was a table then, too. It is all rather the same table, I think.',
    ]),
    cart('grill', 'The Mustard and the Ketchup', 'Big Smokey, Grill Sergeant', 'The Great Grill-Off in June', [
      'You asked why they are not speaking, recruit. That is CLASSIFIED. Sit down.',
      'They were on the same tray. Every Saturday, for four hundred years of the same Saturday. Ketchup would say, “After you.” Mustard would say, “No, after YOU.” It was funny the first time.',
      'Then one day Mustard just went first. No “after you”. Nothing. Ketchup was so hurt that it did not pour for a month.',
      'But that was the crack, recruit! That was the first thing to go different in that whole backyard! I got the cart out through that crack!',
      'I have never told either of them. I keep them on opposite ends of the shelf. If they make up, I will have to salute, and I do not cry in uniform.',
    ]),
    cart('starfire', 'The Big Dud', 'Professor Kaboom', 'The Starfire Festival in July', [
      'Everybody laughs at the Dud. Fizzle! Pfft! He is in the very first room, and people hardly look at him. I built him, you know.',
      'He was to be the greatest one I ever made. I lit him. We all stood back. Further than that! And he went… pfft.',
      'And in that awful quiet a little girl said, “It’s all right. I liked the bit before.”',
      'The Echo could do my rocket all night long. It could do every rocket in the shed. But it never could do the Dud. You cannot copy a thing that did not happen!',
      'He is the only one who got out of there under his own steam. He rolled.',
    ]),
    cart('midway', 'High Striker Hal', 'Ringmaster Roxanne', 'The County Fair in August', [
      'Step right up and ring the bell! Only nobody ever does, do they? I’ll let you in on it, sugar. I know how it is rigged.',
      'It isn’t. It never was. It is the straightest game on the Midway. It’s only that the bell is up there a little higher than folks believe that they can hit.',
      'Hal knows it. He has stood by that bell for a hundred years, saying “so close!” and meaning it, and hoping so hard that his hat shakes.',
      'When you hit him with everything you’ve got, and he goes over backwards, you listen. There’s a ding. It is him. He does it with a spoon. He has carried that spoon the whole time, just in case.',
    ]),
    cart('recess', 'The Substitute', 'Coach Quackers', 'Recess Rumble in September', [
      '*TWEET* You met the Substitute. Grey suit. Grey bag. Does the roll call. Did you notice what is WRONG with him?',
      'He calls out the names, and he does not look up. He is not checking who is here. He is reading out who was here on the best day we ever had. Sixty years ago! They have all got grandkids!',
      'That is no teacher. That is HIM, in a tie. It is the nearest that I ever stood to him. He smelled of chalk, and of nobody.',
      'I put up my hand. I said, “Sir, may I be excused?” And do you know, he looked at the list? He went all down it. He could not find what he was supposed to say.',
      'I just walked out. The door was never locked. Eleven of us. NOW HUSTLE.',
    ]),
    cart('haunt', 'Ghostly Gertrude Says Boo', 'Count Quackula', 'Spooky Season in October', [
      'Gertrude is a real vun. I tell you this in confidence. The others are only habits, in sheets. Gertrude is my aunt.',
      'She vas on her vay to somevhere much nicer. She had her hat on. And she looked back, and she saw that Voice, sitting in her own chair, telling my family that it vas her.',
      'So she came all the vay back up the stairs. She stood behind it. She vas a very small voman. And she said, right in its ear, a thing that she had never said in her life.',
      'She said, “Boo.”',
      'It has not gone into a house vith a light on since that night. She could go home now, if she liked. She says she vill stay until the end of the season. She says that every year.',
    ]),
    cart('gobble', 'Count Cornelius and the Crows', 'Grandma Gobbles', 'The Great Gobble in November', [
      'Sit, sweetie. That Count Cornelius took the silver again, didn’t he? He does love a shiny thing. Let him have the spoons. Have some squash.',
      'He is a crow, and nobody ever sets a place for a crow. They set up a man made of straw, with his arms out, to say so.',
      'The year that the lamps went out on my long table he was up in the rafters. He saw it go by, chair after chair, “same, same, same”. And he did what a crow does. He dropped a spoon.',
      'CLANG. Right on the plate. Everyone jumped. That is how I got as far as the door with the pie.',
      'So there is a place set for him now. He does not know that. He believes that he is stealing it.',
    ]),
    cart('christmas', 'What Zhür Heard Under the Snow', 'Zhür, Agent of the North', 'Merry Duckmas in December', [
      'You have a Yard now. It is… warm. I have stood outside of it for some nights. Do not be concerned. I was counting the chimneys. There are more than there are houses.',
      'Snow keeps what it hears. I have told you this. Now your Sprawl has snow on it. So I put down an ear. I have several.',
      'I heard marching. It was all in step. I heard one bucket. Beneath that I heard seven hundred hearts, very slow, like one large animal asleep. I heard a man breathing. He was humming to keep awake. He only knows the one song.',
      'And I heard, beneath all of it, in a very small voice, something that I had never heard before. I have heard everything. I waited with it until morning.',
      'It was the Echo. It was practising. It said: “What… what is… what is so…” And there it stopped, because it had no one to get the rest from.',
      'I have reported this to the one who checks the list. He put down his pen. He said, “Leave the door on the latch.”',
    ]),
  ] },
  { id: 'restored', icon: 'flag', name: 'The Recovered Windows', sub: 'What the lanterns found beneath the flags', pages: [
    P("window_lantern", "The Lamp Left On", "Count Quackula", "Finish chapter 18 and restore Lantern Garden", q => q.ch >= 18 && !!q.gardens?.lantern, [
      "We call it Lantern Garden on the new map. That vas not its name vhen I lived there. It is the thing that vas found beside the old doorstep.",
      "That vas Gertrude's lamp. She came back from a very nice place one evening, and she found the Voice in her chair saying that she vas home.",
      "She said Boo, a word she had never said before. The Voice went. She put the lamp in the doorway, to let anyone who vas still outside know which house vas hers.",
      "When I left with the cart I took a slip of the feast ledger. On it the next day's supper vas not written. I kept it that vay.",
      "The window is lit again now. I stood and stood before it. Nobody came down the path. That is all right. A light is a promise to wait, not a promise that nobody is lost."
    ]),
    P("window_clover", "Something Lost on Purpose", "Seamus McWaddle", "Finish chapter 18 and restore Clover Garden", q => q.ch >= 18 && !!q.gardens?.clover, [
      "Ah, that's a clover growing through the stone where our little lost-property box used to be. We had the luckiest Tuesday that ever was.",
      "Nicky Pockets took to lifting a watch, and slipping it back. Nobody could lose anything on a day that was never going to finish. He gave the poor watch owners a grand minute of worry, and a grander minute of relief.",
      "I put the tale of that watch into our traveling ledger. I did not put its owner's name, for he was terrible proud of himself.",
      "When the cart started rolling I tore off the bit about givin' it BACK. The bit about taking it got stuck under a plate.",
      "Yesterday I found the other bit, in this garden. I shall stitch the two pieces together with different thread, so even Nicky can see which bit he forgot."
    ]),
    P("window_copper", "Absent, For Once", "Coach Quackers", "Finish chapter 18 and restore Copper Garden", q => q.ch >= 18 && !!q.gardens?.copper, [
      "COPPER GARDEN. On the foundation there is a little plate with DOT scratched on it. Do NOT scratch your name into school furniture, unless the school has been gone for sixty years.",
      "The Substitute called the same register every morning. He did not look up once. Every name was from the best day on record. Roll call was all he remembered.",
      "That day had been good because a pupil who never spoke up had asked a question. We had put the question in the ledger, and the Voice had not understood the mark at the end.",
      "When I escaped with the cart I tore out the register's final row. It is blank. Nobody was supposed to be assigned to it.",
      "I shall pin the blank bit above the garden's new door. Tomorrow the register may be DIFFERENT. That is excellent. Class dismissed."
    ]),
    P("window_hearth", "Mustard Goes First", "Big Smokey", "Finish chapter 18 and restore Hearth Garden", q => q.ch >= 18 && !!q.gardens?.hearth, [
      "ATTENTION. We found the old grill in the corner of this garden. That crater was where the grease tin used to go. DO NOT park a tank on it.",
      "We once ate the very finest burger known to the county. We wrote that much in the ledger, and the next day somebody read it back. Same patty. Same ketchup. Same terrible joke about buns.",
      "On the day Mustard went first, Ketchup didn't say his usual line. He was upset! The order was broken because somebody's feelings were different.",
      "I ripped a bit of the list of recipes off and took it with the cart. There is no quantity beside SALT. It says taste and see.",
      "Now I am making lunch beside the beacon. Different recipe. I have two bottles, and I am not telling which one gets used first."
    ]),
    P("window_bell", "The Ding We Heard", "Ringmaster Roxanne", "Finish chapter 18 and restore Bell Garden", q => q.ch >= 18 && !!q.gardens?.bell, [
      "A bell in the grass, sugar. Not the bronze part; just the ring in a stone where the post stood. I know the bell we used to have.",
      "Everybody remembers the biggest game's winner. In the ledger I kept the page about the littlest player, whose hammer barely lifted the marker. Hal gave him another go, even after the prize table was packed away.",
      "It was the applause Hal remembered, not the prize. But the strange days kept stopping before the best bit. He carried a spoon to ring a bell that couldn't be reached.",
      "I carried the ledger's bit about second chances out with my cart. The corners are covered with confetti.",
      "Since the beacon lit we have heard one little ding. It may have been a loose hinge. I would like to think it was not."
    ]),
    P("window_library", "Page Forty-One", "Madame Teacup", "Finish chapter 18 and restore Library Garden", q => q.ch >= 18 && !!q.gardens?.library, [
      "My dear, the stone upon which the Library Garden beacon stands has the weight of a book. Pip was a bookmark in a book much like it.",
      "There were stories written down for the first time in that feast ledger. One ended with a little girl opening a window. I copied its ending into a book.",
      "When the Voice read the same day back, it could not turn beyond page forty, because that was where the day ended. Poor Pip lay there waiting to find out if the girl had opened her window.",
      "The fragment I kept after the garden fell is the heading of what should have come next. A date, and no entry underneath.",
      "I shall not write the girl's ending for her. I shall lend the book to the first child who comes home and ask what she thinks ought to happen."
    ]),
    P("window_sunrise", "The Card in the Hedge", "Mr. Fernsworth", "Finish chapter 18 and restore Sunrise Garden", q => q.ch >= 18 && !!q.gardens?.sunrise, [
      "There is a stone in the Sunrise Garden with a little place worn into it where a paper card was left to dry. I do know that stone, and I am terribly fond of it.",
      "We wrote the name of each guest at our birthday table in the ledger. There was a space whose guest did not come. We wrote 'next year' beside it.",
      "It seemed a small hopeful thing. The Voice repeated the invitation, and repeated the empty chair, and never got any closer to next year.",
      "I brought the torn margin away in the cart. I can still read the word 'welcome'. I do not know who wrote it, and I shall not assign a name.",
      "Now there is a lamp in the garden, and on the step I have left a card. It says 'come if you would like'. No date."
    ]),
    P("window_oak", "One Spoon Was Enough", "Grandma Gobbles", "Finish chapter 18 and restore Oak Garden", q => q.ch >= 18 && !!q.gardens?.oak, [
      "Sweetie, there used to be an oak by the table in this garden. It had such a fine place for a crow to sit.",
      "We put the best Thanksgiving in the ledger because the year before had been so hard. I remember writing down who was thanked and who had brought the squash.",
      "Count Cornelius wasn't in it. He had sat above our heads the whole day. When all the lamps went out and the Voice sat down, he dropped a spoon. Everyone jumped. There was a gap.",
      "I carried the pie out through that little gap with a folded paper underneath it, because I couldn't bear to leave the ledger all alone.",
      "The new window looks high enough to see from our road. I have set the tiniest plate out there, under the branch. It is not a trap."
    ]),
    P("window_comet", "The Bit Before", "Professor Kaboom", "Finish chapter 18 and restore Comet Garden", q => q.ch >= 18 && !!q.gardens?.comet, [
      "Stand WELL BACK. That is a launch pad under the Comet Garden, and there is the mark of the most unsuccessful rocket I ever built.",
      "The feast ledger has a page of my sums, and one crooked star a child drew on it. Everybody had been excited about the biggest rocket in the world.",
      "It fizzled! The child said she liked the bit before. That had not been in any plan of mine. We put that bit into the ledger instead of the explosion.",
      "I got out with the paper that said FUSE, and right beside it there is nothing. The little note was elsewhere. I have missed it for years.",
      "I found the crooked star scratched into the garden stone. No spark needed to copy it. You may look as long as you like. I shall not set it off."
    ]),
    P("window_rose", "The Missing Reply", "Baron von Smooch", "Finish chapter 18 and restore Rose Garden", q => q.ch >= 18 && !!q.gardens?.rose, [
      "Ah, mon ami. Behind this beacon is the place where the two rose trellises leaned together. We never did get them to match.",
      "Somebody wrote down my first 'I love you' in the feast ledger. I had blushed, she had laughed, and the writer thought the blush the finest part.",
      "When the Voice repeated those words, one hundred thousand times, my beloved could not find the real one in among them.",
      "I took the part of the page where she had not yet answered. Nothing about her was written there. Nobody's reply is owed to anybody, you understand?",
      "I have put that little blank slip in my pocket again. I have leaned on this cart for too long. Perhaps tomorrow I shall ask whether she would like a walk."
    ]),
    P("window_crown", "The Guest Who Changed the Toast", "Olga, Party Planner of Asgard", "Finish chapter 18 and restore Crown Garden", q => q.ch >= 18 && !!q.gardens?.crown, [
      "ALL RISE! We found one of the old feast benches beneath Crown Garden. Seat four hundred and six had a very nasty split in it.",
      "The Party Crasher made that split when he stood on the bench and shouted SURPRISE! Nothing happened. He was only trying to make our toast DIFFERENT.",
      "We used to write the best new joke each year in the feast ledger. That year's joke had the word 'surprise' in it. The Voice could repeat the word but not the surprise.",
      "I escaped with the cart and a torn list of the places at the table. There is a little greasy bit beside the missing guest's number. He ate the corner of a cake.",
      "That number has been put back on the bench. Whether he takes it is up to him. If he does, I am going to shout SURPRISE. It will be the first time that I mean it."
    ]),
    P("window_iron", "The Line Under the Snow", "Zhür, Agent of the North", "Finish chapter 18 and restore Iron Garden", q => q.ch >= 18 && !!q.gardens?.iron, [
      "You have lit the Iron Garden. From above the window I can hear a very old sleigh bell. It has one note. The snow knows it.",
      "We carried the feast ledger between gardens. I remember a child who signed her name in the wrong place, next to the list of presents. The mark was on the bottom, not the top.",
      "The Voice made the list exactly right, every time. It never remembered where the child had meant to sign. It is not the ink that confused it. It was what a child wanted to do.",
      "I have the strip of paper with the unfinished date. I have warmed it under my coat for years. The snow did not finish the date, and neither did I.",
      "A garden has a window now. The one who checks the list asks us to wait and see whether somebody opens it. I have been asked to keep watch, not count names."
    ]),
    P("crown_one", "The Fort With Two Front Doors", "Dacius, a field report", "Finish chapter 18 and liberate a rival capital in the Void", p => p.ch >= 18 && p.rivalCrowns >= 1, [
      "We took one of those forts with my buddies' faces all over it. The hall was arranged exactly as the one back home. Right down to a piece of bread under the table.",
      "But there were two front doors. The captain couldn't tell me why. That was the thing that got him in trouble with the orders, so I asked if he was going to keep it.",
      "He thought awhile, and said yes. I told him I thought it was better that way. We wrote the names of the people holding the fort on the map, not mine.",
      "Some of them may come back with another idea. We haven't won every future argument by winning this one."
    ]),
    P("crown_all", "Five Seats at Five Tables", "Queen L", "Finish chapter 18 and liberate all 5 rival capitals in the Void", p => p.ch >= 18 && p.rivalCrowns >= 5, [
      "The five keeps are lit. Your friends are sitting here at the Yard with me. They were never the commanders of those other keeps.",
      "We do not know all the names of the commanders there yet. Do not give them your friends' names unless they ask for them.",
      "Each fort gave us a permanent piece of help. What matters to me is that each will have a place to meet tomorrow, when they may have different opinions from ours.",
      "Leave seats at their own tables as well as ours. We have had enough of a single feast being the only one anybody is allowed to have."
    ])
  ] },
  { id: 'atlas', icon: 'hole', name: 'The Atlas Testimonies', sub: 'Fragments recovered from the Echo', pages: [
    P("e_latch", "The Door on the Latch", "Queen L, a note pinned to the Atlas", "Finish the story", p => p.ch >= 20, [
      "The Voice asked what was so funny, and ran. I had thought for so long that I would want an answer when it finally asked a question. In fact I only wanted to give it supper.",
      "Thrillhouse has opened a map made of memories. There is no new garden on it. Take care what you think you have seen.",
      "A piece of a day may have come through the Eye, and a different piece may be missing. Your expeditions will help us lay those pieces next to one another.",
      "Do not read it as an order. If you come home with a different story from the one that I remember, I should like very much to hear it."
    ]),
    P("e_ward1", "The Flower That Was Put in the Wrong Pot", "Collected by BBear", "Clear 5 Echo Expeditions", p => p.ch >= 20 && p.echoBest >= 5, [
      "In the Astral Gardens we found a path of four very ordinary flowerpots. All four had the same flowers. Except the fifth, which Madame Molt guarded with both wings.",
      "It had one tiny plant whose roots had got into the wrong soil. I think that is why the garden remembered it.",
      "The fragments show her letting go of a feather to help another duck. That was what the memory kept. It was not trying to show us a monster's worst day.",
      "Somewhere there is a merchant who cannot remember how the last afternoon of her garden actually ended. I brought a little leaf to her. She knew the shape before I had finished speaking."
    ]),
    P("e_ward2", "The Shattered Road", "Old Dobbs, measuring a gap", "Clear 10 Echo Expeditions", p => p.ch >= 20 && p.echoBest >= 10, [
      "A bridge is supposed to go over a gap. This one was breaking in exactly the places where it had already broken, over and over.",
      "On the far side there was the impression of two boots, one pointed the wrong way. I put a second plank across, a little too long, so it would catch on the edge.",
      "There was a great empty suit of armor there, holding its visor in its hands. I do not know whether that was the first time. The memory has got so much missing.",
      "Dacius asked me whether he ought to build a bridge back home. I told him yes. Not because this one was bad. Because no one should have to wait for the exact right bridge."
    ]),
    P("e_ward3", "The Reflection That Waited", "Wheresscuba", "Clear 15 Echo Expeditions", p => p.ch >= 20 && p.echoBest >= 15, [
      "I stood at the Mirror Basin and lifted my hand. My reflection saluted. Then it waited for me to lower my hand.",
      "There were old light marks on the shore, where the night watch had hung a lamp. We went from bank to bank carrying the lamps, and one never got its chance to come on.",
      "Sergeant Squall was standing on that island. I asked him if we could leave the watch light on tomorrow, as well. He didn't have an answer in his manual.",
      "Next time you see the reflections in there, don't match every one of them. See which of them puts down a hand first."
    ]),
    P("e_ward4", "A Chair With a View", "A goose who did not sign his name", "Clear 20 Echo Expeditions", p => p.ch >= 20 && p.echoBest >= 20, [
      "You fight the memory of Nox at the Cinder Citadel. He was sitting alone on that great throne, telling everyone he owned all the land.",
      "Queen L took me up to the kitchen window. She showed me where she was standing, and where that last duck was standing, and where I was standing. We did not go back down the stair.",
      "I found a note tucked behind the Warden's throne. It was not a command. It said 'there is a chair at the table'.",
      "I have moved the throne to face the kitchen. This is not an invitation to sit on it. But I shall leave the chair nearby until somebody asks."
    ]),
    P("e_badroute", "A Line We Did Not Follow", "Thrillhouse", "Win an Echo Expedition on the Fractured Path", p => p.ch >= 20 && p.fractures >= 1, [
      "Two trails through the Atlas: one that the map remembers, one where somebody stepped over a line and made the day turn.",
      "We did the difficult one. It took longer, and it was a bit of a mess. The map nevertheless kept what we'd done, with a second set of marks beside it.",
      "I have put the two reports in the same folder. A difference is not proof of a lie. It may be the first bit of a story that the old report was never asked to notice."
    ]),
    P("e_shards", "Pieces of a Day", "Thrillhouse", "Unlock any Echo Attunement", p => p.ch >= 20 && p.attuned >= 1, [
      "The shards glitter, but it is not the glitter that is interesting. Each has a bit of a memory we recovered with it.",
      "One is the way a gate swung open just far enough. One is the light from a lamp we kept carrying. One is the feeling of standing still until the friend beside you stood up.",
      "We have made the little things into equipment. A Strider, a Lantern, a Ward. Use whichever lesson fits the road you are on. There is no prize for using the same one forever."
    ])
  ] },
  { id: 'none', icon: 'scroll', name: 'Loose Pages', sub: 'They do not belong to any book', pages: [
    P('x_door', 'Things That Were on the Mat This Morning', 'The night watch, Wheresscuba', 'Find 12 pages', p => p.pages >= 12, [
      'Monday. One tape measure. One left glove. A note: “not even, but youre welcome.”',
      'Tuesday. One pea, on a leaf, with a bite out of it. Next to it, one single raspberry, whole. I think that someone was making a comparison.',
      'Wednesday. A feather, grey, big. I put it in the drawer. I did not tell the others.',
      'Thursday. No marching all day. Nobody knows why.',
      'Friday. Waxed paper, folded very small. It had been washed.',
      'Saturday. A drawing of a duck, in purple. Except that I have the Yard’s purple. So who has the other one?',
      'Sunday. Nothing was on the mat. But it had been straightened.',
    ]),
    P('x_count', 'The Emperor Asks for Work', 'Old Dobbs, a builder', 'Find 22 pages', p => p.pages >= 22, [
      'He came to the back gate in the rain. No crown. He said that he was looking for a position. I said, what can you do? He said, “I can sit.”',
      'I was about to laugh. But Queen L was at the window, and she came straight out, with no umbrella on, and stood in front of him. She said, “How long did you hold it?”',
      'He said, “Eleven years, ma’am. I would have gone on. They lifted me.” And she said, “I know. I am so sorry. We didn’t know what you were.”',
      'She took him over to the old well behind the Hall, the one that we boarded up, the one that hums. She did not have to explain it to him. He looked in. He turned round twice, and he settled himself down.',
      'I take him a sandwich at noon. He has asked for his trumpet. He says that he will only use it if something moves.',
    ], 'a colleague!!!'),
    P('x_prac', 'Heard at the Bottom of the Well', 'Whoever has the noon watch', 'Find 32 pages', p => p.pages >= 32, [
      '“Nearly there,” it says. “Nearly there.” That one is the Diver’s. It has had it for years.',
      '“Supper,” it says. “Come along now.” That one is the Queen’s, and she puts her fingers in her ears.',
      '“Come up with something else, man. Anything. I’ll wait.” It says that a lot now. That is Dacius’s. Nobody can remember him saying it down a well.',
      'Then there is a gap. It did not use to leave gaps.',
      'And then there is a noise. It is not a word. It is like a stick on a railing, or like a gate that nobody has ever oiled. It goes up in the wrong place. It only did it once, and then it was quiet for the rest of the day, as if it had scared itself.',
      'The Emperor lifted one foot, and looked down. “Bless you,” he said.',
    ]),
    P('x_page', 'The Next Line', 'In a hand that nobody knows', 'Finish the story', p => p.ch >= 20, [
      'The last page of the first book says how it ends. It says: there is a road now. And here is the road.',
      'It says: on top of the fountain somebody opens the other eye. We went to look this morning. She is still asleep. But she has turned her head, and she has turned it toward the Void.',
      'It does not say anywhere that a goose would be there. It does not say anything of a bucket, or a badly placed boot, or a duck who does not care for peas. We have been over it and over it. They are not in the Song.',
      'You know what that means. You were told it on the very first page. Nothing in the Song was sung twice. And so whatever is not in it at all has got to be new.',
      'The Echo set out to copy the world, and it made mistakes. And each mistake got up, and looked about, and asked for a different hat.',
      'It thinks that it has been failing for all this time. Somebody ought to tell it what it has been doing. It has been making things up.',
      'At the end of the old ledger there is a line that was deliberately left blank. It was for tomorrow, and nobody had thought what to write there yet. I have left it blank.',
    ], 'I will tell it. I am nearest. I just have to think how to say it so it does not get scared'),
  ] },
];
export const PAGES = BOOKS.flatMap(b => b.pages.map(p => Object.assign(p, { book: b.id })));

// One line for each relic, shown under it once you own it.
export const RELIC_LORE = {
  fuzz: 'It hums one note when a real duck is near.', delay: 'The only thing the Echo ever made that is better than the original.', wah: 'It sounds like somebody asking a question.',
  pick: 'There is a D scratched on it. It is not in Dacius’s writing.', vinyl: 'Side B is an hour of somebody not quite laughing.',
  tongs: 'Click them twice. Everyone does. Nobody knows who started it.', skewer: 'Seven holes in it. Six people at the table.', chips: 'From a tree that says it was asked nicely.',
  pepper: 'A dragon tried it once and wrote a poem.', cooler: 'There is always one more in there than you counted. You know why.',
  mug: 'It is warm when you find it. It is always warm.', thermos: 'For the last watch before morning. Refill it for the next one.', beans: 'The Espresso Wraith cried when it smelled these.',
  grinder: 'Slow is the secret. The Echo never got that far.', siphon: 'Thirty breaths a cup. The shrines count the same way.',
  keys: 'They fit a car that nobody has found yet.', dice: 'They only ever roll a number you have not had before.', freshy: 'Smells of cut grass, whatever it says on the packet.',
  quiver: 'One arrow in it is older than bows.', hubcap: 'Look into it. The person looking back blinks first.',
  gingerfists: 'Baked by someone who thought gloves were too sad.', snowcannon: 'Snow keeps what it hears. This one is full of yelling.', ornaments: 'Each has a tiny garden painted inside.',
  jinglebell: 'It rings, and then it stops. The North is proud of that.', candycane: 'One stripe for each time that the list was checked.',
  // the events' relics: what each merchant got out of a garden with
  tb_helm: 'It still has cake in one wing.', tb_horn: 'It played the same toast for a thousand years. Now it takes requests.', tb_hammer: 'Olga says it is only for opening jars.',
  lv_rose: 'It bites everyone but the Baron. He says that this hurts more.', lv_choco: 'One is missing. There is a very sorry note in the gap.', lv_arrow: 'He missed once, on purpose. This is that one.',
  ir_luck: 'It fell off a horse who did not need it.', ir_harp: 'It will not play the same tune twice, and it gets cross if you ask.', ir_pot: 'Someone looked for the bottom. They send postcards.',
  qn_teacup: 'Still warm. The Queen has not said whose it was.', qn_book: 'The last page is blank. There is a pencil tucked in it.', qn_wand: 'It grants one wish: that you had asked nicely.',
  rf_pepper: 'It blows out its own candle.', rf_umbrella: 'Lent by a faun. He would like it back by snowfall.', rf_horns: 'Blow one, and a crowd cheers from somewhere that is not there yet.',
  gr_spatula: 'It has flipped ten thousand burgers. It remembers one.', gr_sauce: 'The secret is that someone else tasted it first and said more salt.', gr_corn: 'Grown in a row of eighteen. This is from the sixth.',
  sf_goggles: 'The Professor says to stand further back than that.', sf_sparkler: 'A little girl wrote her name with it, and it is still a bit there.', sf_burst: 'It has never been lit. It is the bit before.',
  mw_ribbon: 'It says FIRST PLACE. It does not say at what.', mw_popcorn: 'The bucket is from a fair that nobody can find on a map.', mw_hammer: 'If you listen after the ding, there is a small, happy sigh.',
  rc_pencil: 'It has a rubber on the end. The Echo has never understood that part.', rc_whistle: 'It only means one thing: you can go out now.', rc_bag: 'There is a note at the bottom from somebody\'s mum. It is the best thing in there.',
  hn_bat: 'Count Quackula says that he is not a pet. He is on a visit.', hn_broom: 'It sweeps up behind it. Good manners.', hn_cauldron: 'It has bubbled ever since an aunt said Boo.',
  gb_acorn: 'It is a whole forest that has not made up its mind.', gb_mug: 'Two handles. It was made for passing on.', gb_cornucopia: 'You cannot see the back of it. Something in there says thank you.',
};
// What the villagers mutter, once the story has got that far: [chapters finished, line].
export const FOLK = [
  [0, 'They all quack the same quack. Did you notice?'], [0, 'I put my chair somewhere new every night. Habit.'], [0, 'Somebody left a glove on my step. It was MY glove.'],
  [2, 'Thrillhouse says good morning a new way every day. I like that.'], [3, 'One of them had a bucket on. I waved.'], [5, 'A duck told me my curtains were brave.'],
  [6, 'I saw a light on at three. It was a duck. He bowed.'], [7, 'The ground hums where the Emperor sat.'], [7, 'We did not have a Tuesday for a long time where I come from.'],
  [9, 'Do not look at the hole too long. It looks back.'], [10, 'My old house is out there in the Void. I would know that hill.'], [16, 'A big grey goose is sitting in the reeds. Leave him be.'], [18, 'There are bowls on the step. One has NOX on it.'],
  [7, 'The Emperor was doing the night watch all that time. Nobody brought him a blanket.'], [12, 'I told the man in the other keep he could have his own name. He asked me to come back tomorrow.'],
  [13, 'The Queen keeps an old torn page in her apron. It is not a list of orders.'], [17, 'There is a window in the dark, but do not go calling every house home just yet.'], [18, 'Nox came to the door. I put the kettle on and said nothing at all.'], [20, 'Two plates extra at the table now. I have stopped asking whose they are.'], [20, 'The old ledger has a blank line at the bottom. That is how it ought to be.'],
];
