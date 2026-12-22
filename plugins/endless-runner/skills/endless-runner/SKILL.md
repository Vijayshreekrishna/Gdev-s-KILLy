---
name: endless-runner
description: Build an original endless 3D game in the browser with three.js and TypeScript (an endless runner, ride, drive, glide, flight, surf or drift along a river, road, valley, coast or city) that plays well on phones and PC. One engine with two choices made when the game is created - style "real" (free CC0 photo textures, models and sky photos from Poly Haven, physically based materials, depth of field, raindrops on the lens) or "stylised" (everything made in code, nothing to download, works offline) - and controls "steer" (free analog steering, no lanes) or "lanes" (three lanes, swipe to change), plus an optional letter lens ("--lens ascii") that redraws the whole 3D picture as monospace characters (as in Akshar Yatra). Real curving course, flowing water, rain, mist, shadows, weather per stretch, fisheye dolly zoom, and fair "illusion" gates the player has to read. Includes a finished starter game, a new-game script, a theme file that makes each game its own, robot players that prove the course is fair and set the difficulty, tests for both control modes, and screenshot, frame-time and reference-video frame tools. Use this whenever someone wants a 3D endless game, a "Subway Surfers / Temple Run style" lane game made original, an infinite road or treadmill world, a realistic or cinematic look ("make it look like real life"), a game that "looks like this video", optical-illusion gameplay, a feeling of speed, an ASCII / text-mode / terminal look in 3D, or wants to move from 2D games to three.js, even if they only say "make a 3D runner" or "endless ride".
---

# Endless 3D games with three.js

The hero travels an endless course (a stream, road, valley, wave or street) that really curves in 3D. Rules run in a
deterministic sim on a straight measure (station s, offset x); the picture builds the curving world from the same
bends and draws it relative to a floating origin at the hero. A game is the shared engine plus its own theme.

Pair with: `game-balance-robots` (robot players), `browser-game-qa` (phone and PC checks), `multi-game-site` (one site
for many games). Screens follow the same conventions as `pixi-game-builder`.

## Two choices (and a lens), made at the start

| | |
|---|---|
| `--style real` | photo textures, models and a sky photo from Poly Haven (about 27 MB, downloaded per game, CC0); macro depth of field, grain, raindrops on the lens. A real-life, cinematic look. |
| `--style stylised` | the same set made in code (`src/made.ts`): painted tileable textures, sculpted rocks, ferns, log, stump, a sky with sun and clouds. No download, works offline, loads instantly; a cleaner lens. |
| `--controls steer` | free analog steering across the course: drag on a phone, hold ← → on a keyboard |
| `--controls lanes` | three lanes: swipe left or right (or press ← →) to move one lane |
| `--lens ascii` | optional: the finished picture redrawn as monospace letters (outlines from depth as line characters, the rest by brightness); `THEME.ascii` sets the letters, one ink colour and the cell size. Default `--lens clear` |

All three are stored in `src/config.ts` and can be changed later by editing that one line; the tests always check both
control modes. Decide the subject with the user first (setting, hero, what moves), and the style and controls with it.

## Start a game

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/endless-runner/scripts/new-game.mjs <folder-name> "<Game Title>" --style real|stylised --controls steer|lanes [--lens ascii] --tagline "One line." --port 4190 --into <repo>
cd <folder-name> && npm test && npm run dev
```

It copies the starter, renames it, writes the choices, runs `npm install` and (real style only) `tools/fetch-assets.mjs`.
The starter is a finished game: a newspaper boat down a monsoon stream, three stretches with their own weather,
three illusion gates (fork, chute, curtain), a soak meter, marigolds, a first-ride lesson, robot players and 17 tests.
Make it your own; never ship it reskinned only. Keep it original: invent the theme, hero, places and names. "Like
game X" means the genre and the feel, never its name, characters, art, music or levels.

**A new game is mostly one file: `src/theme.ts`.** The engine reads THEME: world scale `K` and `HOVER` (flying heroes),
slope and falls, weather per stretch (`looks`), surface mode (0 flowing water, 1 a wet film like a rainy street, 2 solid
ground where water shows only as the fork's still mirror), reflection sky, particles (rain, snow, dust), bank shape and
material weights, props, the hero (a Group plus an update for flapping, a tail, soaking), pickups, the heal item,
obstacle style (or a custom builder and a fixed height for spires), the barrier to hop, gate colours, an optional open
ocean, and extra GLSL for the banks (lit windows). Then: for the real style pick assets by role in
`tools/fetch-assets.mjs` (bed, mud, ground, earth, stone, bark; bankRock, obstacle, plant, log, stump); change words
with `scripts/reword.mjs <game> <table.json>` and the icon with `scripts/set-icon.mjs <game> <icon.js>`. High Pass
(eagle), Coast Road (surfer), Night City Rain (paper kite) and Desert Highway (sandboarder) in the repo are worked
examples of themes; Maya Marg is an older stylised lane runner for ideas (grass fields, lit clouds, a giant gateway).

| Change | Where |
|---|---|
| Style and controls | `src/config.ts` |
| Everything visual about the game | `src/theme.ts` |
| Course rules: bends, width, speed, hazards, gates | `src/sim.ts` (`curv`, `width`, `flow`, `Track.row`, `Track.laneRow`, `Track.gate`, `Game.step`) |
| Lane spacing and speed | `LANE`, `LANE_V`, `LANE_W` in `src/sim.ts` |
| Which free assets (real) | `TEXTURES`, `MODELS`, `HDRI` in `tools/fetch-assets.mjs`; names in `src/assets.ts` |
| Code-made assets (stylised) | `src/made.ts` |
| Course cross-section, bank materials, props | `src/stream.ts` (`bankY`, `buildChunk`) |
| Water, ground blend, falling water | `src/materials.ts` |
| Hero model, pickups, rain | `src/boat.ts` |
| Weather and light per stretch, gates, camera | `LOOKS`, `gateModel`, `frame` in `src/world.ts` |
| Lens: depth of field, drops, bloom, grade, fisheye, the letter lens | `src/lens.ts` (letters: `THEME.ascii`, `CONFIG.lens`) |
| Screens, controls, tips, fonts | `src/main.ts`, `index.html`, `src/style.css` (give every game its own font and colours) |
| Sound and music | `src/audio.ts` |

## How it is built

| File | Job |
|---|---|
| `src/config.ts` | style and controls; no three.js, so tests and robots read it |
| `src/sim.ts` | `Game.step(cmd)` at 60 Hz: analog steer or lane presses, and a hop; `Track` makes rows that always leave a reachable free line or lane |
| `src/path.ts` | heading = integral of curvature, height = slope plus falls; extends only where the track is final |
| `src/stream.ts` | one 6 m chunk: surface, bed and banks in the chunk's own coordinates, plus props to place |
| `src/air.ts` | haze that glows toward the light plus mist that pools low, for every material |
| `src/assets.ts` / `src/made.ts` | loads the downloaded assets, or builds the same set in code |
| `src/world.ts` | floating origin, chunks, instanced props in ring slots, pooled things, gates, hero, camera, lens |
| `tools/robot.ts` | robot players that search a line (or lanes) through the rows they can see |

Read [references/course-world.md](references/course-world.md) before changing the path, chunks, props or camera,
[references/realism.md](references/realism.md) before touching materials, light or the lens,
[references/stylised.md](references/stylised.md) before changing code-made assets,
[references/steering-balance.md](references/steering-balance.md) before changing controls, hazards or difficulty,
[references/illusions.md](references/illusions.md) before adding or changing a gate,
[references/ascii-lens.md](references/ascii-lens.md) before using the letter lens, and
[references/matching-a-look.md](references/matching-a-look.md) when asked to match a reference video or post.

## Rules that each cost a round trip

1. **Look at frames, not words.** Compare `tools/shots.mjs` screenshots with the reference after each change; use
   `--debugcam` (overhead view, no blur) when something looks wrong in the low macro view. For a reference video,
   grab its frames with `scripts/frames.mjs` first.
2. **One clock.** Distance comes from speed once, in the sim; shaders and effects read the sim, so pausing freezes
   everything and a boost speeds everything up together.
3. **Winding.** A strip built in the wrong order is culled; through a transparent surface you then see the sky.
   If a surface ignores every shader change (even "paint it red"), it is not being drawn.
4. **One surface from bed to bank.** The bed must rise to meet the bank's foot exactly at the water's edge (`EDGE`,
   `depthAt`); overlapping layers under transparent water show as dark strips. Keep foam patchy, never long lines.
5. **Snippets end with a newline**, and shader hooks run in order: a helper cannot use `vMapUv` before three declares it.
6. **Follow the course, not straight lines.** Place the camera on the path behind the hero, or it cuts through banks.
7. **Generate ahead of the picture.** The world needs the track ~200 m ahead; `Path.extend` stops 50 m short of `track.end`.
8. **Read only the material layers present.** A five-layer splat sampled everywhere doubled the frame time.
9. **Fairness by search.** A robot that plans through rows (real sideways reach, or real lane-change time) must
   never be hurt; if it is, fix the generator, never the test. Every illusion needs a tell the robot models.
10. **Lanes are not a reskin of steering.** Rows must be wider apart, slips cost a whole lane, the tell must be read
   closer (a lane change is quick), and everything must sit exactly on a lane. The tests check all of it.
11. **Know your models' sizes.** Free models range from 17 cm pebbles to 60 m rock formations; read their bounding
   boxes and set prop scales as `wanted metres / (model metres * K)`. Code-made models copy the sizes of the ones
   they replace. Place props on the bank as the mesh draws it (`meshBankY`), not on the smooth formula.
12. **On solid ground the bed is the surface.** Keep it flat at the course level (modes 1 and 2).
13. **Phones first.** No MSAA on the HDR target, 1024 shadows, pixel ratio 1.25, automatic resolution drop, smaller
   code-made textures on touch, a calm-camera toggle, swipes and taps both work.
14. **Node 24 strips types only**: no parameter properties or enums; keep `process` out of browser code.

## Check it

Hold the game to `references/game-feel.md` (moving within 3 s of Play, a few words on screen at a time, 11-16 px HUD
text on phones, steering that answers within a frame, juice on every hit and pickup).

1. `npm test` (17 tests: fairness, first ride, idling loses, beginner < normal < expert, illusions, gates, barriers,
   determinism, in both control modes, plus lanes geometry), then `npm run robot -- 30 8000 steer` and
   `... lanes` (aim: beginner ~1 km, normal a few km, expert far, oracle never hurt).
2. `npm run dev`, then `node tools/shots.mjs --url http://localhost:<port>/ --out shots --at 15,45` and per gate
   `--gate fork --at -8,-2`. Open the images; judge every gate from far and near.
3. `node <browser-game-qa>/scripts/qa.mjs --dir . --icons --cover`, then `node tools/fps.mjs <url>`. For draw calls,
   triangles, texture memory and download against a phone budget, use the three-polish skill's `probe.mjs`.
4. `npm run build`. Report what was tested and what was not (real phones, sound, long sessions) and the download size.
