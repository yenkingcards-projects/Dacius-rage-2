# Dacius Rage 2: notes for Claude

Plain HTML + Canvas 2D + ES modules. No build step, no npm in the game. GitHub Pages serves `main` from the repo root, so main = live.

## Run
- `python3 -m http.server 8642`, open `/?debug` for `window.__dr2` (S, go).
- `node test/sim.mjs` runs headless battle sims (needs Node 18+).

## File map
- `index.html`, `css/style.css`, `manifest.webmanifest`
- `js/data.js` all numbers: buildings (B), crew (U), ducks, heroes, costs, build times.
- `js/rng.js` seeded RNG + hash.
- `js/battle.js` deterministic battle sim (DT 1/30), pathing, duck waves. Used by raids and duck raids.
- `js/camp.js` builds enemy camp layouts from a level + seed.
- `js/world.js` hex map (axial coords), raid rules, land bonus, retake rolls.
- `js/save.js` save state (localStorage `dr2-save-v1`), timers, resources, building and training.
- `js/art.js` all pixel art drawn in code (sprites, cards, icons). `js/audio.js` WebAudio sfx.
- `js/view.js` camera, pan/zoom, ground and building drawing. `js/ui.js` HUD, sheets, toasts.
- `js/yard.js`, `js/map.js`, `js/raid.js` the three scenes. `js/main.js` boot, loop, menu.

## Rules
- Family friendly: no swearing, nothing gory.
- Call that hero "Wheresscuba", never "Kenny".
- Everything original. Genre ideas are fine; no names, art, music, UI look or levels from other games.
- No system emoji on screen; icons come from `art.js`.
- Keep it light and fast on a phone browser.
- Keep the battle sim deterministic (only use the seeded rng inside `battle.js`).
