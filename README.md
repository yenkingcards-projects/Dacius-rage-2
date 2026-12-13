# Dacius Rage 2: The Rage Rages Back

A browser base-builder and raid game set in the Dacius Rage universe.
Build your Yard, train a crew, raid duck camps, and conquer the hex world map (the Sprawl).

Play: https://yenkingcards-projects.github.io/dacius-rage-2/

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
