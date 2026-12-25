# Dacius Rage 2: The Rage Rages Back

A browser base-builder and raid game set in the Dacius Rage universe.
Build your Yard, train a crew, raid duck camps, and conquer the hex world map (the Sprawl).

Play: https://dacius-rage-2.vercel.app/

## Into the Void (expansion preview)

Conquer the first Sprawl and jump through the black hole to unlock a new era of the same Yard. Your existing save, crew, buildings and original Sprawl remain yours.

- **A bigger main Yard:** 24×24 before the Void, 32×32 on entry, 36×36 when you claim one-quarter and 40×40 at three-quarters. Expansions stay unlocked permanently, even when you return to the original Sprawl or lose land.
- **Rage Hall 11–15:** after the first dive, claim 25%, 50%, 75% and 90% of the Void to unlock the next four tiers. Existing building and crew costs through level 10 are unchanged. At higher tiers, expand storage, defenses and crew capacity; research up to level 15, enjoy larger booster reaches and faster training, and unlock three extra hunting grounds. (Hall 11 unlocks on entry.)
- **The Twelve Fallen Gardens:** check the Gardens ledger from the Void map. Reclaim at least half a region and its beacon to restore it. Each seal grants a distinct permanent bonus and Golden Ducks.
- **Unusual terrain:** Void hexes retain the original coordinates, but terrain overlays affect travel, defenses, enemy strength and income.
- **Rival kingdoms:** five other champion crews have identifiable capitals, distinct tactics and surrounding fortress bonuses. Liberating a capital grants a one-time lasting reward.
- **Campaign routes:** select troops to attack a mastered Void hex and choose Plan campaign. Tap a route of up to eight adjacent targets and launch. The same surviving army advances; the campaign stops if the next target becomes invalid, too strong or unmastered. Cancel to stop after the current march.
- **Specialized outposts:** at outpost level 3 in the Void, choose a resource, research, defense or scouting role. Neighboring specialized posts reinforce one another. Losing the hex removes its specialization.
- **Distinct boss phases:** each of the four Void Showdown bosses changes behavior at half health. Read the phase descriptions and adapt your tactics.
- **Champion ascension:** in Champions, train your Void leader on one of three paths. Ascension ranks unlock at champion levels 1, 8 and 15. Change paths freely.
- **Echo Expeditions:** after finishing the story, visit Quests → Adventure → Echo for repeatable tactical battles with escalating levels, rotating rules and deterministic retries. Each cleared stage rewards you once.

### Playtest without replacing your save

Use the development preview with `?debug&voiddemo=entry` to jump directly into the expansion, `?debug&voiddemo=late` for 78% conquest, or `?debug&voiddemo=echo` for the completed-story challenge loop. These optional debug games use separate localStorage keys, so your ordinary save is never read or modified. Removing the query returns to the ordinary game.

### Void expansion regression tests

```sh
node test/void-yard.mjs
node test/void-tiers.mjs
node test/void-gardens.mjs
node test/void-rivals.mjs
node test/void-campaigns.mjs
node test/void-endgame.mjs
```

Run the existing tests below as well. Development uses a separate branch; merging to `main` is the production deployment switch.

## The Grimoire
- **73 lore pages in 10 books** that open as you play. Quests, then Story, then Grimoire.
- **Twenty richer story chapters** with opening scenes and consequences, the same rewards and replayable ending. The recovered garden windows and Echo Atlas now unlock additional testimonies as you explore.
- Every relic has a line of its own, and the villagers gossip about how far the story has got.

## What's new in v0.8: Merry Duckmas (10 to 31 December, every year)
- Snow on every lawn, ducks in little hats, and Zhür, Agent of the North, with a cart beside your Yard.
- Every fight pays Cheer and Candy Canes. Cheer fills a 20-step reward pass; Candy Canes buy things at the cart, with one item at half price each day.
- A Santa Suit and an Elf Outfit for all champions, and five North Pole relics. You keep them all year.
- 20 holiday boons in Hold the Line.
- The Christmas Lair: five siege rooms in a row with a boss in each. Your boons and flag come with you, and you have three candles.

## What's in v0.7: relics, hunts and archery
- **Level 10:** every building (and crew research) now goes up to level 10, each with its own look.
- **Boost buildings:** the **Soda Fountain** mends what's near it, the **Amp Stack** makes nearby turrets hit harder, and the **Data Center** makes them fire faster and speeds up research. Tap one to see its reach. Knock one over in a raid and its boost stops. Your best Amp Stack and Data Center also help in Hold the Line.
- **Relics:** 20 to find, in 4 sets (The Band, Cookout, Night Shift, Road Trip). Find copies to level them up to 5. Show them off in up to 7 spots; 3 from one set gives a bonus. They come from lairs, every 5th Hold the Line level, hunts and archery.
- **Hunting Lodge:** send champions to 6 hunting grounds. They hunt on their own, even while the game is closed, bring back loot, relics and XP, and buy themselves better gear.
- **Archery:** a first-person bow. **Cart Ambush:** lean out of the bushes, knock the loot off moving duck carts and hide when a guard throws bread. **Duck Pond Open:** eight arrows, a sliding target and wind. Supply carts on the World map can be shot too.

## What's in v0.5: plans, posts and speed
- **Upgrade manager:** one button lists everything you can improve, with a best pick and one-tap upgrades.
- **Outposts:** win a Hold the Line level on 4 outposts and you can pay to skip that level on the others. Every 5th level has a boss wave with double rewards. Build **barracks** on an outpost to train crew there.
- **Surround:** the more of your hexes touch a target, the stronger your crew fights there, from x1.15 up to x2. Lairs give your Showdown team extra Power and health instead.
- **Send troops** from any of your hexes to any other, or home.
- **Battle plans:** three plans of squads of up to 10, in the order you drop them. One tap drops a whole squad.
- **Faster:** 1x, 2x and 4x speed everywhere, Skip to end once you have two ducks, and duck raids on your Yard can be skipped from the start.
- **Training:** x1, x5, x10 or Max, or hold a card to keep adding.
- **Firework Rack:** a turret that only hits flyers, hard and from far away.
- **Showdowns:** units in reach are lined up for you after a move, with a plain verdict (Good attack, Even trade, Risky). New tricks: gang up on a target for more damage, brace to take less. The ducks got tougher.
- **Neighborhoods** layout: like buildings together. Waiting resources show their amount on the building.

## What's in v0.4: three ways to fight
Everything shares the same champions, crew, turrets and land.
- **Raids** (camps and forts): nothing starts until you tap Raid. Bonked troops fade out right away.
- **Hold the Line** (land you hold): tower defense. Build turrets beside the road, post your champion, upgrade between waves. Each win raises the outpost a level: more income, more garrison room, tougher next time. Yard turret levels and the garrison you sent both count. You can also meet a war party here instead of leaving it to the garrison.
- **Showdowns** (boss lairs, and Skirmishes from the Heroes button): turn-based tactics on a grid. Muscle beats Gadget beats Trick beats Muscle, terrain matters, and you see the odds before you attack. Champions earn XP and levels that make them stronger everywhere. Bonked champions recover; bonked crew are gone.
- **Champions are researched.** You start with Dacius; the rest unlock by Rage Hall level, cost and time. Older saves keep Dacius and the champion they last picked.
- **Map:** your land is solid blue inside one bright border, rivals have their own colours, and gold dashes mark what you can raid. Tap your land to send **reinforcements**, watch them march, or recall them.
- **Village life:** villagers work, haul goods, hammer, eat, chat and sleep, with day and night. Tap one to hear what's on their mind.
- **Missions** have their own button, with finished ones on top and a Claim all.
- **No more hold-to-confirm,** and clearer, labelled buttons.

## Golden Ducks
- **Daily streak:** claim Golden Ducks once a day. Days 1 to 7 pay 3, 4, 5, 6, 8, 10, then 25 plus a resource crate on day 7. Every full week adds +2 to every day (up to +10). A Streak Saver lets you miss one day; it refills on each day 7.
- **Trophies:** 12 trophies with 3 tiers each, paying 5, 15 and 40 Golden Ducks.
- **Golden Duck shop:** Builder Huts (3rd and 4th builder), resource crates, finish training now, a 2-hour Duck Shield, and Hall flag colours. No real money anywhere.
- **Welcome back:** after 10+ minutes away, a summary of what your Yard made, what finished and what's ready.
- **Vibration** on claims (Android; iPhone on iOS 18+). Turn it off in the menu.

## What's in v0.3 (the big one)
- **10 crew types:** new Skaters, Medics (heal), Balloon lobbers (splash), Tanks and Kites (flyers). Research crew levels 1 to 5 in the new Gadget Garage.
- **Base layouts:** 3 pre-made layouts (Turtle, Keeper, Spread), 3 save slots, and a drag-to-edit layout mode.
- **Living Sprawl:** three rival crews (Raccoon Rascals, Garden Gnomes, Possum Posse) hold forts, march on camps and on your land, and run supply carts. Duck war parties march at your border. Tap any group to ambush it. Terrain (forest, rocky, orchard, hill, lake) changes income and defense. Flattened camps come back after 10 minutes.
- **Story:** 7 chapters with Queen L, goals and rewards, replayable scenes.
- **Friends and clans (offline):** share a friend code, add friends, practice-raid their base, make a clan with a badge.
- **Premium feel:** burst animations; iris scene transitions; sheets slide out.
- **Loading screen** with the game's name and a real progress bar (sprites are pre-drawn while it loads).
- **Speed:** battles use a spatial grid, a typed-array path heap and no per-frame garbage. About 315 units step in ~0.13 ms. `?debug` shows FPS.

## What's in v0.2 (the quality pass)
- Angled 3D-style Yard and battles, with hand-drawn (in code) buildings that move: turrets aim and fire, saws spin, smoke rises.
- Queen L walks new players through their first few minutes: collect, build a turret, train crew, first raid, upgrade the Hall.
- Rocks, trees, bushes and stumps to clear (sometimes a Golden Duck inside). Crew wander around the Yard.
- Building action bar (Info, Upgrade, Collect, Train, Finish, Move), tabbed Shop, resource bars with max, builders count.
- Raids: 30s scouting, white no-drop zone that flashes when you tap it, screen shake, debris, smoke, loot flying to the counter, star banners, animated results.
- Gear Bots pop fences open; Bruisers go for defenses; crew no longer stack on one spot.
- Timers under 30 seconds finish free.

## What's in v0.1
- **Your Yard:** place and upgrade buildings. Lumber Yard, Scrap Shop and BBQ Pit make Planks, Bolts and Snacks while the game is closed.
- **Crew:** train Hoopers, Cat Snipers, Bruisers, Monarchs and Gear Bots at the Training Lawn.
- **Raids:** pick a hero commander, drop crew around a duck camp, tap a building to send everyone at it, and use your hero's power.
- **The Sprawl:** a hex map. Raid hexes next to your land; 2 stars claims one. Outposts pay income, strongholds protect your land, lairs hold Duck Throne bosses.
- **Duck raids:** every few minutes the ducks attack your Yard and your defenses fight back.
- Golden Ducks finish builds early. No real money anywhere.

## Run it locally
```
python3 -m http.server 8642
```
Then open http://localhost:8642. Add `?debug` to expose `window.__dr2`.

## Tests
```
node test/sim.mjs
```
Runs headless raid and defense sims and checks the battle sim is deterministic.

```
node test/balance.mjs
```
Checks camp, lair and field-battle difficulty by level and benchmarks a 300+ unit battle.

```
node test/siege.mjs
node test/tactics.mjs
```
Bots play Hold the Line and Showdowns to check the difficulty curve.

```
node test/economy.mjs
node test/boosts.mjs
node test/archery.mjs
```
Check costs and storage up to level 10, boosters, relics and hunts, and both archery modes.
