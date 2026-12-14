# Dacius Rage 2: The Rage Rages Back

A browser base-builder and raid game set in the Dacius Rage universe.
Build your Yard, train a crew, raid duck camps, and conquer the hex world map (the Sprawl).

Play: https://dacius-rage-2.vercel.app/

## What's new: Golden Ducks
- **Daily streak:** claim Golden Ducks once a day. Days 1 to 7 pay 3, 4, 5, 6, 8, 10, then 25 plus a resource crate on day 7. Every full week adds +2 to every day (up to +10). A Streak Saver lets you miss one day; it refills on each day 7.
- **Trophies:** 12 trophies with 3 tiers each, paying 5, 15 and 40 Golden Ducks.
- **Golden Duck shop:** Builder Huts (3rd and 4th builder), resource crates, finish training now, a 2-hour Duck Shield, and Hall flag colours. Every spend is hold-to-confirm. No real money anywhere.
- **Welcome back:** after 10+ minutes away, a summary of what your Yard made, what finished and what's ready.
- **Vibration** on holds and claims (Android; iPhone on iOS 18+). Turn it off in the menu.

## What's in v0.3 (the big one)
- **10 crew types:** new Skaters, Medics (heal), Balloon lobbers (splash), Tanks and Kites (flyers). Research crew levels 1 to 5 in the new Gadget Garage.
- **Base layouts:** 3 pre-made layouts (Turtle, Keeper, Spread), 3 save slots, and a drag-to-edit layout mode.
- **Living Sprawl:** three rival crews (Raccoon Rascals, Garden Gnomes, Possum Posse) hold forts, march on camps and on your land, and run supply carts. Duck war parties march at your border. Tap any group to ambush it. Terrain (forest, rocky, orchard, hill, lake) changes income and defense. Flattened camps come back after 10 minutes.
- **Story:** 7 chapters with Queen L, goals and rewards, replayable scenes.
- **Friends and clans (offline):** share a friend code, add friends, practice-raid their base, make a clan with a badge.
- **Premium feel:** hold-to-confirm on gold spends, upgrades and quitting; burst animations; iris scene transitions; sheets slide out.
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
