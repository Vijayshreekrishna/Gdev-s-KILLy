---
name: pixi-game-builder
description: Build a complete, original 2D browser game with PixiJS v8 and TypeScript that plays well on both PC and phones, from a one-line idea to a tested, installable game with levels, worlds, first-task tutorials, stars, sound and music made in code. Use this whenever someone asks to make, clone-in-spirit, or prototype a 2D game ("make a game like X", "build a level-based puzzle/runner/racing/rhythm/stealth game", "add a new game to my games repo"), or wants a game to work on smartphones, even if they don't mention PixiJS. Includes a starter template and a script that creates a new game folder in seconds.
---

# PixiJS 2D game builder

This skill turns a game idea into a finished, original 2D web game. It encodes what worked across nine games
built this way (racing, digging puzzle, troll platformer, cricket, hole-swallowing, hill driving, music tiles,
carrom, stealth): a deterministic rules engine, a robot player that proves levels winnable, PC and phone controls,
and an automated browser check before calling anything done.

## 1. Pin the idea down (briefly)

Turn the request into a one-paragraph design before writing code: the core action (what the player does every
second), how a level is won and lost, what changes from world to world, and the controls on PC and on a phone.

**Make it original.** "Like Hill Climb Racing" or "like Magic Tiles" means the same *kind* of play, not a copy:
give it its own name, characters, setting, art, music and levels. A strong local theme helps (an auto rickshaw on
hill roads, ragas instead of pop songs, a Holi colour ninja instead of an assassin). Avoid violence when a playful
alternative exists. Never reuse a real game's name, characters, art, music or level layouts.

Default structure unless the user says otherwise: 4 worlds × 5 levels (fewer for small games), the first level of
every world open from the start, each later level opened by winning the one before, a short **first task**
(interactive tutorial) the first time a world is entered, 3 stars per level, and a "quick/endless" mode if it fits.

## 2. Create the project from the template

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/pixi-game-builder/scripts/new-game.mjs <folder-name> "<Game Title>" --tagline "One line about the game." --port 4190 --into <repo or parent dir>
```

This copies `assets/template/` (a small working game, "Lantern Catch"), renames it, and runs `npm install`.
Run `npm test` straight away to confirm the copy works, then replace the game itself. In a repo with one folder per
game (see the multi-game-site skill), put it beside the others so the site build picks it up.

The template's files and what to change:

| File | Role | Change it? |
|---|---|---|
| `src/sim.ts` | Rules only: no DOM, no Pixi, no timers, seeded random. Same seed + same inputs = same result | Rewrite for your game |
| `src/levels.ts` | Worlds, levels, first tasks (`LESSONS`) | Rewrite |
| `src/stage.ts` | Pixi drawing; reads the game, never changes it; app icon | Rewrite |
| `src/audio.ts` | Web Audio tune and effects, no sound files | Retune |
| `src/main.ts` | Screens, level map, lessons, pause/info/result, keys, mouse, touch, test hook `window.__game` | Adapt controls and HUD |
| `src/kit.ts`, `src/kit.css` | Shared helpers: saving, wake lock, fullscreen, vibration, arrow-key menus, level map | Rarely |
| `src/style.css` | This game's colours, display font and corner shapes | Always: make it look different |
| `tools/robot.ts`, `test/` | Robot player (reaction, aim and noticing set by one skill dial) and tests, including pace and the daily run | Rewrite with the rules |

The template already has what every game needs, so keep and adapt these rather than dropping them:
- **Pace** (`firstReward`, `longestWait` in `sim.ts`) with a test that the first reward comes within 8 s and no
  wait lasts over 2 s; `win-table.ts --pace` from game-balance-robots prints them per level.
- **Today's run** (`dailyLevel`, `markDaily`, `streakOn` in `levels.ts`): one seeded level a day, the same for
  everyone, a streak that forgives one missed day, and tests for both. The title shows "Today's run · 🔥 3".
- **Phone text**: HUD 16-18 px, `text-size-adjust: 100%`, short task lines, big callouts marked `data-qa-big`.

## 3. Build in this order

1. **Rules first (`sim.ts`)**, with a fixed time step (`DT = 1/60`, or 1/240 for physics) and events (`ev.push({k:'hit'})`)
   that the screen and sound layers react to. Keep it pure so Node can run thousands of games.
2. **Robot player and tests** before art. A robot with a `skill` setting (reaction delay, aim error) proves every level
   can be won and that standing still loses. Use the game-balance-robots skill to tune difficulty from measured win
   rates. This catches unwinnable levels, invisible walls and exploits long before a human would.
3. **Drawing (`stage.ts`)**: all art in code, Canvas 2D painted once into textures, or Pixi `Graphics`. Pick a strong
   look per game (matchbox-label inks, toy town from slightly above, wooden board, Holi colours) and outline shapes.
   For a polished, furnished look (lit props, people, food, vehicles, photo textures) bake sprites with the art-kit
   skill and keep the code drawing as the fallback.
4. **Screens and controls (`main.ts`)**: keep the template's flow. One screen visible at a time: never show a popup
   on top of another screen. "Back" from the level list goes to the title.
5. **Sound**: a short generated loop per world plus effects for every important event.
6. **Check in a real browser** with the browser-game-qa skill (desktop, six phone sizes, real touch and keys).

Read `references/patterns.md` for code patterns and pitfalls (physics, cameras, fixed steps, pseudo-3D drawing,
phone input) when you reach that part.

## 4. Controls: give the player control, on every device

- **PC:** keyboard with sensible keys (arrows/WASD; Space for the main action; P pause, I info, R restart, F full
  screen) *and* mouse where it makes sense (follow, click, drag). Hold-to-modify beats on/off toggles on a keyboard.
  Show only the keys that work right now in a small on-screen hint.
- **Phone:** big buttons or gestures sized for thumbs (≥ 80 px), multi-touch where two things happen at once,
  `touch-action: none`, vibration on key events, full screen and wake lock when a level starts, sound resumed on
  the next tap (iPhones suspend audio).
- **No automatic play.** Never steer, brake or act for the player; assists that take control feel broken.
- Count a press when it happens, not on the next frame (catch the simulation up to the event time).
- A key press that ends a level must not also skip the result card (ignore keyboard "clicks" for ~450 ms).

## 5. Feel: fast, readable, in control

Players judge the game in its first minute on a phone. Read `references/game-feel.md` before building the HUD and
controls, and hold every game to it:

- **Fast:** the first action within 3 s of Play and the first reward within 8 s; no wait over 2 s with nothing to
  decide. Measure it with the robot player.
- **Show, don't tell:** a few words on screen at a time during play; icons, arrows and colour instead of sentences;
  first tasks teach by doing, one short line at a time.
- **Readable:** HUD and card text 11-16 px on phones and `text-size-adjust: 100%`; live info at a glance.
- **In control:** act exactly where the finger touches; round thumb buttons labelled with what they do *now*; no
  hidden gestures; every role playable (defence as well as attack); juice on every input.
- **Deep:** each world changes decisions, not just numbers; something to get better at.

## 6. Done means checked

Before reporting back:

- `npm test` passes, `npm run build` passes (TypeScript strict).
- The browser check passes on desktop and phone sizes with no console errors, and you have looked at screenshots.
- Each world plays differently (new hazard, mechanic or pressure), and later levels need more skill or upgrades.
- The feel checklist at the end of `references/game-feel.md` holds, and you have played it at a phone size yourself.
- The README says how to run it, test it and what each file does.

When you report to the user, say plainly what was tested and what was not (for example "not tried on a real phone"),
and if the user tracks API spend, include the cost (session-cost-report skill). Ask before pushing to a remote.

`references/checklist.md` is a one-page checklist to go through at the end.
