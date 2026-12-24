[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/cafor01/emberfall-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/cafor01/emberfall-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

# Emberfall Vale — An Open-World Courier's Tale

Emberfall Vale is an original, single-page open-world game drawn entirely with canvas 2D: no
images, no fonts, no libraries, no network requests — just plain ES modules that a static server
can serve as-is.

You are a cloaked courier in a small river vale. Elder Aldric has a sealed letter for Maren at
Windmill Hill; Maren knows why Ember Bridge is broken; and when the bridge is mended the road
south opens toward the old Ember Shrine and, at dusk, the Old Ember Lighthouse whose beacon has
stood dark for a century. The whole world — village, river, Stone Bridge, Mirror Lake, windmill,
lighthouse and the snowy Frostspine Peaks — is visible in a single glance from the cover camera,
and every landmark in the screenshots is a place you can walk (or row, or drive) to.

![cover](screenshots/1-cover.jpg)

## How to play

Open `game/index.html` through any static HTTP server (for example `node serve.ts` or
`python3 -m http.server` in `game/`), click or press Enter on the title card, and follow the amber
dashes. A dashed amber route on the ground, on the minimap and on the full map always points at
the current objective; the quest panel (top-left) adds a direction arrow, distance and the ember
shard tally.

- **Walk / run** with WASD or the arrow keys; hold **Shift** to run.
- **E** interacts with whatever the prompt offers: talk, take a plank, board or leave a vehicle,
  or light the beacon.
- **M** opens the Traveller's Map (Esc also closes it). Clicking the map — or the world — plants
  an orange waypoint pennant.
- **Mouse wheel** (or `+` / `-`) zooms the camera between 0.62× and 1.26×.
- **Enter / click** dismisses the title splash.

Two vehicles change how the vale is crossed:

| Vehicle | Where | Behaviour |
| --- | --- | --- |
| Ferry boat | Moored at Mirror Lake Dock (south of the Stone Bridge east bank) | Rows only on water, leaves a wake, and offers a short lake crossing to the lighthouse shore. Press E near dry land to step off. |
| Courier cart | On Village Road beside the market | Fast on dirt roads (268 px/s), slow on grass (128 px/s), blocked by water, walls, trees and mountains. |

The courier cannot swim. Rivers and the lake block foot travel except over the Stone Bridge, the
repaired Ember Bridge and the pier planks.

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrows | Move (walk on foot, row the boat, drive the cart) |
| `Shift` | Run (on foot) |
| `E` | Interact: talk, pick up, board / leave a vehicle, light the beacon |
| `M` / `Esc` | Toggle / close the full Traveller's Map |
| Left click | Set a waypoint (world view or map overlay) |
| Mouse wheel, `+`, `-` | Zoom camera (clamped) |

## Quest chain

1. **The Sealed Letter** — Talk to Elder Aldric at the village green, then carry his sealed letter
   across the Stone Bridge to Maren the Windmill Keeper on Windmill Hill.
2. **Mending the Way** — Maren asks for oak for Ember Bridge. Find the five glowing planks
   scattered along the lanes and meadows, bring them to Odo the Carpenter at the broken bridge
   south of the village, and he rebuilds it.
3. **The Ember Beacon** — With the bridge mended, follow Beacon Road to the Old Ember Lighthouse,
   wait for dusk if you like, and light the lamp. The rotating beam sweeps Mirror Lake, the sky
   holds at dusk, and the "Beacon Lit!" banner marks the end of the oath. Free roam follows.

**Optional discovery goal:** ten glowing ember shards are hidden across the vale — in the west
meadow, by the river, behind the repaired bridge at Ember Shrine, on Windmill Hill, on the Beacon
ridge, the lighthouse point and the northern pines. Walk over one to collect it; the HUD and both
maps count them (x / 10). After the beacon is lit the objective arrow points at the nearest shard.

**People you will meet:** Elder Aldric, Maren the Windmill Keeper, Odo the Carpenter, plus five
villagers (Bram the Baker, Sable the Trader, Old Fern, Pip, Hollis the Smith) who stroll the
village and offer hints when you talk to them. A "!" above a head marks quest work.

**Route choice:** the classic way to Windmill Hill is Village Road → Stone Bridge → Windmill Road.
To reach the lighthouse you can take Beacon Road around the top of Mirror Lake, or row the ferry
from the dock across the lake and step ashore near the beacon. The Ember Shrine and its shards
only open up once Ember Bridge is mended; the northern pines hide two more shards reachable only
on foot.

## Tech notes

- **Entry point:** `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
  into `MAKEFUN_OUTPUT_DIR` (default `/output`) and writes `dossier.json` with the kit's
  `buildDossier` from `vendor/makefun-game.ts`; it reports every gate refusal it can find before
  exiting non-zero.
- **Runtime:** `game/index.html` loads `game/src/main.js` as an ES module. No external assets, no
  external fonts, no network requests, no build step. Everything is rendered on a single canvas
  at device pixel ratio 1, sized to the window.
- **World:** 3200 × 2200 world pixels. The ground (grass tufts, meadow flowers, dirt roads, sand
  rims, hills, snow-capped peaks) is painted once to an offscreen canvas; water is re-drawn every
  frame with two layers of drifting highlights clipped to the river, lake and creek; the scenery
  (395 planted pines and oaks, 12 buildings, 11 lamps, 8 signposts, fences, stalls, well, pier,
  campfire) and all actors are merged into one y-sorted pass with view culling.
- **Simulation:** fixed-cap `dt` loop. The day cycles every 480 s and holds at dusk once the
  beacon is lit; `lightingAt()` turns the clock into a mild dusk / night tint so the default scene
  stays bright. Collision is axis-separated with substeps, a coarse pre-baked road mask for the
  cart's road bonus, soft radial pushes for tree trunks and an ellipse/polyline water field with
  bridge and pier deck overrides.
- **Rendering style:** oblique top-down billboards with soft ground shadows, tall landmarks
  (windmill sails, 250 px lighthouse tower with a rotating additive beam), swaying trees, walking
  bob and cloak flutter, sparkles, dust, petals by day, fireflies at dusk, and a vignette.
- **Screenshots:** `?shot=cover|map|boat|lighthouse` builds a real deterministic game state (quest
  chapter, clock, courier/vehicle position, camera lock, overlay flags) and lets the ordinary
  render loop draw it; the title splash is bypassed. `cover` = vista with the courier on Village
  Road, quest panel and minimap; `map` = full Traveller's Map with labels and dashed route;
  `boat` = courier rowing the ferry up the Emberflow below the Stone Bridge with wake; `lighthouse`
  = dusk at the lit beacon with the completion banner.

### Source layout (`game/src/`)

| File | Job |
| --- | --- |
| `config.js` | Tuning constants: world size, camera, speeds, day clock, colours, outfits, lighting |
| `world-data.js` | Authored geography: river/lake/creek, roads, bridges, buildings, props, forests, landmarks, pickups, NPCs, dialogue, route graph |
| `terrain.js` | Ground painting, seeded tree planting, road mask, water/land/building/prop collision, soft tree pushes |
| `render-terrain.js` | Camera follow/clamp, ground blit, animated water, wake, bridges, dashed route, markers, world labels |
| `render-buildings.js` | Trees, cottages, halls, windmill, lighthouse, shrine, pier and village props; static item list |
| `render-actors.js` | Courier/villager figures, quest markers, ferry, cart, planks, shards, lighthouse beam |
| `render-world.js` | Y-sorted scene composition, ambient petals/fireflies, dust/sparks, dusk wash and vignette |
| `render-hud.js` | Quest panel, prompts, dialogue, toasts, banner, off-screen pointer, controls strip, title splash |
| `minimap.js` | Generated map base, corner minimap, full Traveller's Map overlay with icons, labels and route |
| `player.js` | Courier movement, collision, facing, stride/bob and footstep dust |
| `vehicles.js` | Boarding, dismounting, boat rowing + wake, cart road/off-road movement |
| `quests.js` | Quest state machine, objectives, conversations, pickups, bridge repair, beacon, route finding |
| `npcs.js` | Named NPC spawning, strolling and quest markers |
| `input.js` | Keyboard, mouse click and wheel queues |
| `shots.js` | The four deterministic screenshot presets and boat autopilot |
| `main.js` | Boot, state, update loop, camera, interactions, rendering order |

### Screenshots

| File | Scene |
| --- | --- |
| `screenshots/1-cover.jpg` | Cover vista: courier in the foreground, village, Stone Bridge, river, Windmill Hill, Mirror Lake and Old Ember Lighthouse with quest panel, shard tally, minimap and dashed route |
| `screenshots/2-map.jpg` | Full Traveller's Map with the route from the bridge to Windmill Hill, grid, legend, scale bar, compass and hour dial |
| `screenshots/3-boat.jpg` | Courier rowing the ferry up the river below the Stone Bridge, wake rings trailing, chapter 2 HUD |
| `screenshots/4-lighthouse.jpg` | Dusk at the Old Ember Lighthouse: beacon lit, beam sweeping the lake, "Beacon Lit!" banner |

### Local checks

```bash
# syntax-check every module
for f in game/src/*.js; do node --check "$f"; done

# build the output directory and dossier
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE). Original world, names, art and code by the Emberfall Vale authors.
