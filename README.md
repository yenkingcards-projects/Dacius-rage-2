# Dacius Rage 2: The Rage Rages Back

A browser base-builder and raid game set in the Dacius Rage universe.
Build your Yard, train a crew, raid duck camps, and conquer the hex world map (the Sprawl).

Play: https://yenkingcards-projects.github.io/dacius-rage-2/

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
