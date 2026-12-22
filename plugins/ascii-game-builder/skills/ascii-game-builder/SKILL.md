---
name: ascii-game-builder
description: Build an original 2D browser game drawn entirely in characters (ASCII / text-mode / terminal look) in TypeScript on a plain canvas, from one of two finished starters - "grid" (turn-based on a map of cells: roguelike, dungeon, puzzle, tactics, sokoban, from Akshar Gufa) or "arena" (real time at 60 fps in a square arena: arcade, dash, survival, bullet dodge, waves, from Akshar Toofan) - with a swappable look pack (7 colour-and-font themes such as diya, neon, frost, jungle, phosphor terminal, holi) and a swappable music pack (7 soundtracks made in code such as raag drone, dhol groove, synthwave, chiptune, lo-fi, taiko, eerie ambient). Includes a new-game script, a restyle command that re-themes a game in one line, robot players, rule tests, a browser check at phone and desktop sizes, icons and a cover picture. Use this whenever someone wants an ASCII, text, terminal, roguelike, letters or "made of characters" game, wants a new game in the style of Akshar Gufa or Akshar Toofan, wants to re-theme or re-score one of these games ("same game, different theme / sound / vibe"), or asks for a quick, offline, tiny-download arcade or puzzle game, even if they never say ASCII.
---

# ASCII games: two starters, swappable looks and music

Every game made here is drawn with characters on a 2D canvas, so it is tiny, loads instantly and works offline.
A game is three things that change independently:

| | Where | Changes |
|---|---|---|
| **Starter** (the rules) | `--kind grid` or `--kind arena` | how it plays; you rewrite this into a new game |
| **Look** (colours and font) | `src/look.ts`, from `assets/looks/` | every colour on the canvas and the page, the app colour, the cover |
| **Music** (soundtrack) | `src/music.ts`, from `assets/music/` | scale, key, tempo, instruments, drum kit, groove or ambient; effects follow its key |

Pair with: `game-balance-robots` (difficulty from robot win rates), `browser-game-qa` (phones and PC),
`multi-game-site` (one site for all games). For 3D, the `endless-runner` skill has the same letter look as a lens
(`--lens ascii`, from Akshar Yatra).

## 1. Decide with the user (briefly)

- **What it is**: the core action every second, how a run is won or lost, what grows harder. Pick the starter
  that is closer: turn-based thinking on cells → `grid`; reflexes in real time → `arena`.
- **Theme, look and music**: run `node ${CLAUDE_PLUGIN_ROOT}/skills/ascii-game-builder/scripts/new-game.mjs --list` and suggest a look and music that
  fit the theme (a heist → neon + synthwave; a haunted temple → jungle + cave-hush; a festival → holi + bhairav-dhol).
  If none fits, write a new pack (section 4).
- **Original only.** "Like game X" means the genre and feel; invent the name, cast, places, words and levels.
  Never copy another game's name, characters, art, music or level layouts.

## 2. Create it

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/ascii-game-builder/scripts/new-game.mjs <folder> "<Title>" --kind grid|arena --look <look> --music <music> \
     --tagline "One line." --eyebrow "a heist in letters" --port 4210 --into <repo>
cd <folder> && npm test && npm run dev
```

The script copies the starter, adds the shared engine (`paint.ts`, `synth.ts`), the look and the music, renames
everything (title, logo, save key, port, cover words, app colour) and runs `npm install`. Use a free port; the
repo's games use 4180-4209.

Restyle any game made here later (or try several looks in a minute):

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/ascii-game-builder/scripts/new-game.mjs --restyle <game-dir> --look frost --music lofi
```

## 3. Make it yours (never ship a reskin)

The starters are finished games (Akshar Gufa, Akshar Toofan), so a fresh copy still talks about stepwells, diyas
and bhoots, or a storm and dashes. Before showing anything, rewrite:

1. **The rules** in `src/sim.ts`: the new core action, the cast (letters, their behaviour, numbers), items,
   waves or floors, scoring, the daily twist. Keep it pure (no DOM, seeded random) so tests and robots run in Node.
2. **Every word**: [references/make-it-yours.md](references/make-it-yours.md) lists where each starter keeps its
   words (title screen, lesson, tips, legend, log messages, banners, word lists, cover).
3. **The robot and tests** to the new rules; aim difficulty with measured win rates (game-balance-robots).
4. **Controls** if the action changed: phone (tap, swipe, drag; big targets) and PC (keys and mouse), shown in
   the hint line. Keep the first-game lesson: it teaches one thing at a time, by doing.
5. **The icon** (`paintIcon` in `src/draw.ts`) and run `node tools/icons.mjs` for icons and the cover.

Give each cast member a colour **by role** from the look (`C.red` for the dangerous one, `C.gold` for treasure,
`C.ice` for something cold or ghostly), never a hex number: then every look recolours the cast consistently.

## 4. Looks and music

Read [references/looks-and-music.md](references/looks-and-music.md) before writing a new pack. In short:

- A look is a font stack plus named colours (`Look` in `paint.ts`): page (`bg panel ink soft mute`), glow colours
  (`glow pop hint hero warn`), twelve cast colours and seven world colours. Canvas code reads `C.<name>`; the style
  sheet reads `var(--<name>)` and makes faded tints with `color-mix()`. Dark backgrounds only; cast colours must
  differ in brightness as well as hue.
- A music pack (`Music` in `synth.ts`) sets `feel` ('groove' or 'ambient'), `scale`, `root`, `bpm`, `lead`,
  `bass`, `pad`, `drums` (dhol, electro, chip, soft, taiko, none), `space`, `bassLine`, `phrases` and `level`.
  Effects call `this.hz(step, R * k)` so they stay in key. Set `sound.heat` (0-1) as the game gets harder.

## 5. What players come back for

[references/what-players-like.md](references/what-players-like.md) lists the hooks that work across these games
(short runs, a daily challenge with a streak, juicy feedback, a lesson by doing, one more try) and ideas for new
ASCII games that suit each starter. Use it when choosing the idea or when a game feels flat.

## 6. Done means checked

- The feel rules in `references/game-feel.md` hold: first action within 3 s, a few words on screen at a time,
  11-16 px HUD text on phones (the glyph grid itself can be larger), every positional action where the finger touches.

- `npm test` and `npm run build` pass (TypeScript strict); `npm run bot` (arena) or the robot test (grid) shows
  standing still loses, careful play wins sometimes, and difficulty grows.
- `npx vite preview --port <port>` then `node tools/shots.mjs --url http://localhost:<port>/`: every screen fits
  at desktop, phone, tablet and landscape sizes, real taps, swipes, keys and clicks work, no console errors. Open
  the screenshots and look at them.
- If the game lives in a games repo, it builds into the site (multi-game-site) and gets an "All games" link.
- Report what was tested and what was not (real phones, actually listening to the music, long sessions), the API
  cost if the user tracks it (session-cost-report), and ask before pushing.

## Files in a game

| File | Job |
|---|---|
| `src/sim.ts` | rules only: no DOM, no clock, seeded random; the robot player |
| `src/draw.ts` | the painter: characters on a canvas, effects made of glyphs, the app icon; colours from the look |
| `src/main.ts` | screens, lesson and tips, controls, HUD, saving (`localStorage` key = folder name), test hook `window.__game` |
| `src/audio.ts` | sound effects for each event, on top of the shared synth |
| `src/look.ts`, `src/music.ts` | the swappable look and music pack |
| `src/paint.ts`, `src/synth.ts` | shared: colour helpers and `applyLook()`; the synth, drum kits, groove and ambient players |
| `src/style.css` | layout; colours are CSS variables from the look |
| `tools/shots.mjs`, `tools/icons.mjs` | browser check with screenshots; icons and cover (`COVER` words at the top) |
| `tools/bot.ts` (arena), `tools/tune.ts` (grid, `npm run tune`) | balance table from robot games (grid: careful to button-masher robots, win rate, depth, killers) |
