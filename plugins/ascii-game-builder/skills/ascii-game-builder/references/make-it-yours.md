# Make it yours: where each starter keeps its words and its theme

A new game copies a finished game, so its words still belong to that game. Go through this list and rewrite every
item for the new theme. Search afterwards for the old words (`stepwell|diya|bhoot|kalash|mantra` for grid,
`storm|toofan|dash|kaanta|haathi` for arena) to catch what is left.

## grid (from Akshar Gufa: a roguelike down a stepwell)

| What | Where |
|---|---|
| Title screen: eyebrow, lede, button names ("New run", "Daily stepwell", "What is what") | `index.html` |
| Game-over heading ("The dark takes you") and other card text | `index.html` |
| Cast: letter, name, colour role, stats, behaviour flags (`erratic`, `poison`, `phase`, `blink`, `boss`) | `MT` in `src/sim.ts` |
| Items: glyph, colour role, name, what it does | `INFO` (and `ItemKind`) in `src/sim.ts`; effects in the use function below it |
| The light/fuel resource (diya oil) and its numbers | `OILMAX`, `OILJAR`, `lightOf` in `src/sim.ts`; the HUD chip in `src/main.ts` |
| Floors, map size, the goal at the bottom | `W`, `H`, `MAXD` and the floor maker in `src/sim.ts` |
| Log messages (22 of them) | every `say(r, ...)` in `src/sim.ts` |
| Weapon and armour names (lathi, talwar, kurta ...) | `WPN`, `ARM` in `src/sim.ts` |
| Key hints, best line, daily line, continue line | `toggles()` in `src/main.ts` |
| First-run tips (move, monsters, items, oil, stairs, bottom) | the `tip('...')` calls in `src/main.ts` |
| Legend headings and descriptions ("the stepwell", "bhoots") | `legend()` in `src/main.ts` |
| Tombstone lines on the result card | `finish()` in `src/main.ts` (`oTomb`) |
| Tile glyphs: wall `#`, floor `.`, way down `>`, water `~`, moss `"` | `TILE` in `src/draw.ts` and the legend |
| Floating words ("LEVEL UP", "dodge", "poison") | `events()` in `src/draw.ts` |
| App icon picture | `paintIcon` in `src/draw.ts` |
| Cover words | `COVER` at the top of `tools/icons.mjs` (the script fills it; adjust the small line) |
| Checks that name things | `test/game.test.ts`, `tools/shots.mjs` |

## arena (from Akshar Toofan: dash through a storm of letters)

| What | Where |
|---|---|
| Title screen: eyebrow, lede, buttons ("Play", "Daily storm", "How to play") | `index.html` |
| Cast: name, description, points, size | `INFO` (and the `FK` letters) in `src/sim.ts`; behaviour in the foe update in `step()` |
| Cast colours (by role) | `COLOR` in `src/draw.ts` |
| Word snakes (TOOFAN, AANDHI ...) every fifth wave | `BOSS` in `src/sim.ts` |
| Daily twists (fast storm, one heart, bomb season, two dashes, swarm) | `MODS` and `dailyMod` in `src/sim.ts` |
| Waves: size, speed-up, which letters join when | the wave maker in `src/sim.ts` |
| The hero's move (dash length, charges, refills) | `DASH_LEN`, charges and refunds in `src/sim.ts` |
| First-game lesson steps (touch and keyboard text) | `LESSON` in `src/main.ts` |
| Tips the first time each letter appears | `FIRST` in `src/main.ts` |
| How-to text and the legend | the `#how` and legend builders in `src/main.ts` |
| Banners ("WAVE n", "the storm begins", "CLEAR", "TRIPLE!") | `hear()` in `src/draw.ts` |
| Background storm glyphs and break bits | `JUNK`, `BITS` in `src/draw.ts` |
| App icon picture | `paintIcon` in `src/draw.ts` |
| Cover words | `COVER` at the top of `tools/icons.mjs` |
| Checks that name things | `test/game.test.ts`, `tools/shots.mjs`, `tools/bot.ts` |

## Both

- The comment at the top of each source file says what the game is: rewrite it.
- `README.md` is written fresh by the script: fill in the controls and what each new rule does.
- `public/manifest.webmanifest`: name and description (the script sets them from the title and tagline).
- Saving uses `localStorage` under `<folder>-v1`; bump the version if the saved shape changes.
