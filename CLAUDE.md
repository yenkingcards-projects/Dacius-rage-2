# Dacius Rage 2: notes for Claude

Plain HTML + Canvas 2D + ES modules. No build step, no npm in the game. Vercel deploys `main` from the repo root, so main = live.

## Run
- `python3 -m http.server 8642`, open `/?debug` for `window.__dr2` (S, go).
- `node test/sim.mjs` runs headless battle sims (needs Node 18+). `test/siege.mjs` and `test/tactics.mjs` do the same for the other two modes; rerun them after changing numbers. `test/economy.mjs` (costs fit storage), `test/boosts.mjs` (boosters, relics, hunts) and `test/archery.mjs` too.
- `node test/smoke.mjs` (under a minute, a few seconds with `NO_PIXELS=1`) plays the real game in the pretend browser `test/minidom.mjs`: new game, reload, broken save, full storage, every menu and fight. Run it before every push; `LOUD=1` lists each screen.

## File map
- `index.html`, `css/style.css`, `manifest.webmanifest`
- `js/data.js` all numbers: buildings (B), crew (U), ducks, heroes, costs, build times.
- `js/rng.js` seeded RNG + hash.
- `js/battle.js` deterministic battle sim (DT 1/30), pathing, duck waves. Used by raids and duck raids.
- `js/camp.js` builds enemy camp layouts from a level + seed.
- `js/world.js` hex map (axial coords), raid rules, land bonus, retake rolls.
- `js/conquer.js` Sprawl rules without DOM: troop marches that take hexes (foe strength vs your strength x surround), the black hole (opens once when the home map is fully claimed) and the Void (a 3x map with rival champions; maps swap through `swapMap` in save.js). Void land pays double (`VOID_PAY`). Black hole rewards are paid once each in `S.rift`: `riftOpen` (+10% production in `S.perm.prod`) and `riftChest` on the first dive.
- `js/rift.js` the two full-screen black hole scenes (`playRift('open'|'dive', o, done)`), canvas plus end cards; map.js plays them once and holeSheet replays them.
- Snack upkeep: only troops out on the land eat (Yard crew are free); a full BBQ Pit's extra feeds the army first (`S.fedBy`); `snackHours()` for the warning. Squads in a raid shrink as crew are dropped by hand (`liveSquads` in raid.js). Plans auto-fill by `STYLES` in plans.js; base layouts in `PRESETS` (layouts.js). Tower defense crew think every 6 steps (`think` in siegesim.js): meet the lead duck, fall back below 30% health, shooters step back.
- Troop rules (save.js / conquer.js): a hex level only resolves on its own after `AUTO_NEED` (4) manual raid wins at that level or tougher (`S.lvWins`); before that it is raided by hand with crew from the Yard or staged next door (`ctx.src` in raid.js). Hexes can go over their room; `spillTick` walks the extra to nearby land over about an hour. Every crew member eats `EAT` Snacks per room per hour. Troop Maker (train.js) is the slider trainer.
- `js/outposts.js` the Outposts board (map bar button): every hex you hold, most pressing first (attack coming, over room, barracks free), with one-tap Defend (`defendPlan`: nearest crew that arrives in time, rally army last, aiming for the 1.2x that always holds), Train everywhere (`trainPlan`: Yard bunks and every free barracks with the last Troop Maker mix) and Gather at the rally point. A warn report also offers Send defenders. Marches from `rallyAll` carry `ral`; when the last one lands an "Army ready" report goes out.
- `js/reports.js` battle reports (`report()` in save.js writes them, newest first, 30 kept) that slide in at the top when they land, the Reports list, and the Collect all button (ready once an hour or after `COLLECT_TAKES` hexes taken; no timer shown).
- `js/save.js` save state (localStorage `dr2-save-v1`), timers, resources, building and training.
- `js/glass.js` the WebGL sheet over the canvas: surface grain, lamp light, fog, bloom, ACES colour. Steps down on slow phones (`pace`). `js/light.js` everything painted on the canvas itself: shadows (`castOf`), contact dark (`seamOf`), rims, water nets (`caustics`), sun and fog settings per scene (`air`). Draw a light with `glow()` so the sheet can see it. What is real and what is a look-alike: `docs/GRAPHICS.md`. The pond is in `view.js` (`POND`, `drawPond`, `pondLight`), map lakes in `lakeLight` (map.js).
- `js/art.js` all pixel art drawn in code (sprites, cards, icons). `js/audio.js` WebAudio sfx.
- `js/view.js` camera, pan/zoom, ground and building drawing. `js/ui.js` HUD, sheets, toasts.
- `js/siegesim.js` (rules, no DOM) and `js/siege.js` (screen): Hold the Line tower defense. Scene `td`, opts `{k}` or `{k, party}`.
- `js/boons.js` siege data: `POSTS` (what each champion gives a turret they man), `PATHS` (the two final upgrades per turret), `PAIRS` (two kinds of turret within `PAIR_R` help each other), `SPOTS` (Hilltop and Power outlet pads), `BOONS` (pick 1 of 3, only every `BOON_EVERY` waves: cards are meant to be rare). Effects live in `towerDef`/`cast`/`hurt` in `siegesim.js`.
- `js/tactics.js` (rules, no DOM) and `js/showdown.js` (screen): turn-based Showdowns. Scene `tac`, opts `{tile}` (lair) or `{skirm: n}`.
- `js/lore.js` **data:** the Grimoire's books and pages, relic lines (`RELIC_LORE`), villager gossip (`FOLK`). Read `docs/LORE.md` first (canon, spoilers); proofread at `docs/lore.html`. Page ids never change. `js/grimoire.js` opens pages from play (`progress`, `scanLore`, kept in `S.lore`) and draws the shelf (Quests > Story > Grimoire). A new relic needs a `RELIC_LORE` line. Story chapters are saved by number: only add at the END of `CHAPTERS`.
- `js/champs.js` champion research and levels. `js/village.js` villagers, day and night.
- `js/rank.js` Rage Rank (points from stats, a reward per rank, gifts), 3 daily jobs + weekly chest, map ring rewards (+1% production each). Test: `node test/progress.mjs`.
- Decorations (statue, flowers, lamp, arch) are bought with Golden Ducks: `B[t].orn`, kept in `S.cos.orn`, placed free. Story Act 2 (chapters 8-17) runs on the Void map; its bosses are `VOID_LAIRS`.
- `js/ducks.js` Missions, Daily, Duck shop. `js/npc.js` rival crews, war parties, garrison fights.
- `js/train.js` training sheet (Lawn and outpost barracks). `js/plans.js` battle plans (squads of 10). `js/upgrades.js` upgrade manager.
- Holiday events (Christmas is "Merry Duckmas", 10 to 31 December, every year, by the date on the device). Force with `?debug&holiday=christmas`, hide with `?debug&holiday=off`:
  - `js/holidays.js` data and rules: dates, reward pass (20 tiers), shop stock, merchant lines, Cheer pay per fight (`cheer(kind, win)`), candles and lair progress. Saved in `S.hol[id]`; suits in `S.cos`.
  - `js/holidayboons.js` the event's siege boons (hooks listed at the top). Lair bosses are `LAIR` in `siegesim.js`; a room is a siege with `room` set (scene `td`, opts `{lair: 'christmas'}`).
  - `js/holidayart.js` all pictures: icons, suits, boss and duck looks, cart, portal, snow. It fills `HOL` in `art.js`, so `art.js` never imports it. `js/merchant.js` Zhür's menu and the Cheer line on result screens.
  - **New holiday:** an entry in `HOLIDAYS`, boons and relics tagged `holiday: id`, its icons, and suits in `SUITS` + `HOL.suits`. The lair and the merchant still assume one lair and one look; give them a lookup by id when a second event needs its own.
- `js/relics.js` relic data, sets, `relicFx` (adds up what is on display). `js/relicart.js` their pictures and rows.
- `js/hunts.js` hunting grounds, odds and gear (no DOM). Timers and bags are `huntTick`/`emptyBag` in `save.js`.
- `js/archery.js` (rules, no DOM, seeded) and `js/bow.js` (screen): archery. Scene `bow`, opts `{mode: 'cart'}`, `{mode: 'cart', party}` or `{mode: 'range'}`.
- `js/quests.js` the Adventure sheet (Archery, Hunts, Relics).
- `js/yard.js`, `js/map.js`, `js/raid.js` the other scenes. `js/main.js` boot, loop, menu.

## Rules
- **Menus are nested.** The Yard has World, Crew, Shop, Quests and a cog. Anything new goes inside one of them: add it to `HUBS` in `ui.js`, pass `hub: 'shop:ups'` to `openSheet`, handle it in `onBar` and its dot in `dotOf` (`yard.js`). Don't add corner buttons.
- **Duck raids are an event:** the button and the flock outside the Yard only show while a raid is due (`S.nextRaid`).
- A building's resource sign sits on the building, never floating above it.
- **Where and which turret must matter** (siege): `TOWERS[].vs` matchups, road covered (`coverage`), pairs and special pads. `test/siege.mjs` plays a planner, a careless and an idle bot: the planner should win nearly always, the careless one should lose more as levels rise.
- **Outpost defenses:** from outpost level 10 (`FORT` in `data.js`) you build turrets that stay, saved in `S.forts[hex]` as `{ i: pad, t, lv }`. Scene `td` with opts `{k, fort: 1}`. They start every fight there, can't be sold in a fight, and are lost with the land. Pads are saved by index, so never reorder a road's pads.
- Family friendly: no swearing, nothing gory.
- Call that hero "Wheresscuba", never "Kenny".
- Everything original. Genre ideas are fine; no names, art, music, UI look or levels from other games.
- No system emoji on screen; icons come from `art.js`.
- Every level of a building must look different. `buildingSprite` dresses buildings bigger than 1 tile with max over 6: a base (`levelPad`), corner posts (`levelPost`), a banner from level 6 (`levelBanner`), and from level 8 a live shine (`levelShine` in `drawLive`). Fences grow taller each level.
- Rally point: one hex per map (`S.rally`, in `MAP_KEYS`) with no room limit, so nothing spills from it. "Move all here" (`rallyAll`) marches every free crew member from the Yard and your land to it, leaving land with a war party coming. Turning it off brings the limit and the hourly spill back.
- Quest dots mean news: the archery cart dot clears once its tab is seen (`S.arch.seen`), the idle-hero dot once the Hunts tab is seen (`S.idleSeen`). The Quests button opens on the tab with the dot.
- Keep it light and fast on a phone browser.
- Light and texture live in `js/light.js` (glows, puffs, cast shadows, sunlit sprites, air) and `js/mapart.js` (Sprawl hexes, clouds, markers). Paint heavy pictures once with `once()`, then stamp them. The sun is always upper left.
- No hold-to-confirm: one tap does it. A fight starts only from its start button, never from picking a champion.
- New save fields go in `fresh()` in `save.js`; loading fills in what old saves lack.
- Siege roads stay near the middle (x - y within 9) so the board fits a phone.
- Keep the battle sim deterministic (only use the seeded rng inside `battle.js`).
- Friend codes store a building by its position in `B` (`data.js`), so add new buildings at the END of `B`.
- Speed is shared: read `S.speed`, change it with `nextSpeed()`.
- Outpost numbers (`SKIP_NEED`, `POST_PAY`, `BARR`) and the surround bonus (`SURROUND`) live in `data.js`.
- Siege champions: up to 3 (`TEAM`), each with their own power cooldown. They hold the road or man a turret (`post`). ALL IN fires every power for free. Any power near a boss that is winding up its honk stops it.
- Siege saves: `tdTeam` (last team), `tdPlan[hex]` (winning build order, replayed by "Same build"), `tdAuto`.
- `#bbar` is redrawn only when its `key` changes; live numbers are set in place by `hud()` so a redraw never eats a tap.
- Boosters (`fountain`, `amp`, `data`): reach and strength are `boostsFor` in `data.js`. `Battle.tune()` works turret numbers out again whenever something falls, so a fallen booster stops helping.
- All bonuses go through `fx()` in `save.js` (relics on display plus sets). A battle gets its bonuses passed in as `gear`/`heroX`; never read `S` inside a sim.
- Adding a relic: an entry in `RELICS` with an effect key `relicFx` knows, and a picture in `relicart.js`.
- Every module in `js/` needs a `modulepreload` line in `index.html`.
- Freeze guards: the main loop asks for the next frame first and runs each part in a try (`safe` in main.js); errors go to `oops`, which keeps the last 8 in localStorage `dr2-errors`. `unstick()` clears a dimmed layer with no sheet. view.js clears stale touches when a new first finger lands, on lost capture, and when the app goes to the background. story.js `play` keeps a new scene that starts during the old fade.
- Bars never rebuild: `patchKids` (ui.js) updates #bar children matched by data-y/id, so a button that stays keeps its element (no pop-in replay, presses land). `setHtml` skips unchanged blocks. Use these, not innerHTML, for anything refreshed on a timer.

- **Words on the canvas:** never `fillText` under the lighting. Use `txt()`/`label()` from `view.js`: they draw on `#ink`, a canvas above `#glass`, in the same 700 system-ui as the page (`FONT`), with a dark pill (`pill`) for reading over art. No outlines, no drop shadows. HTML words over art use `.t` (a soft `--halo`). At most two fonts: system-ui and the Grimoire's crayon hand.
- **To level 10:** `jumpPlan` in `save.js` sums every level's price and time up to `min(JUMP_TO, max)`, stops at the first locked level, and goes only as far as you can pay. One build or research, one builder. Wired: `upJump`/`startUpgrade(e, to)`, `researchJump`/`startResearch(u, to)`, `postJump`/`skipPost(k, to)`, `barrJump`/`buildBarracks(k, to)`. `jumpLine` in `ui.js` shows it. `test/jump.mjs`.
- **Lists keep their order while open:** `steady(key, list, id)` in `ui.js`. The upgrade helper uses it, with one row per building type and per outpost (tabs Yard, Crew, Outposts). An outpost's own sheet has Troops and Buildings tabs (`landTab`).

## Into the Void expansion invariants
- `GRID` remains 24 for ordinary camps and tower-defense maps. The main Yard uses the permanent `yardSize()` value. Home and friend raid battles use the actual layout's size per Battle instance; existing friend code v2 still reads, expanded layouts use v3.
- Hall caps and the Yard size are separate permanent high-water unlocks based on claimable (non-pond) Void land, including a parked Void map. Do not shrink either after land loss.
- Keep Void map coordinates, base tile types and terrain stable for older saves. `gardens.js` provides original region/beacon overlays and per-tile Void modifiers. Garden and capital bonuses are claimed only once; do not reset them when the map changes.
- `voidposts.js` governs connected specialties. Campaigns retain only the army that actually reaches each target. Both campaign and specialty data belong in MAP_KEYS; cancellation never summons the army home or duplicates it.
- `endgame.js` defines ascension, boss phase and expedition rules, called from the existing combat/UI code. Keep story chapter IDs and old save fields compatible.
- Run all six `test/void-*.mjs` regression scripts in addition to established tests before merging.

- Kingdom skins: `kingdoms.js` defines the classic appearance and six Rage 1 hub-inspired cosmetic looks, plus fifteen Hall architecture stages. `kingdomart.js` paints each landmark using the same 4×4 footprint. `S.cos.kingdom` is independent of champion selection, flags, suits and gilding; old saves default to classic. `V.kingdom` scopes themed art/terrain to the player's Yard and own duck defense, never enemy camps. Use skin-aware card previews in Yard menus, clear themed sprite caches when switching, and keep the live turret's height in step with `hallDeck`. `test/kingdoms.mjs` verifies appearance data, save migration and independence from gameplay.
