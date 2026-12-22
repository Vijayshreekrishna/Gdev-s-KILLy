# Writing a look or a music pack

## A look (`assets/looks/<name>.ts`)

Copy the closest look and change the values. Every field is a `'#rrggbb'` string except `name`, `mood` and `font`.
The first comment line is what `--list` shows, so make it say the place and the colours.

| Fields | Used for |
|---|---|
| `font` | canvas letters and the page. System monospace fonts only (Cascadia Mono/Code, Consolas, Lucida Console, DejaVu Sans Mono, Menlo, Courier New) so the game stays offline; the order picks which one wins on Windows, Mac, Linux, Android |
| `bg` | page and canvas; also the darkness around the light in grid, and the fade behind cards |
| `panel` | cards, chips, buttons (a little lighter than `bg`) |
| `ink`, `soft`, `mute` | main text, secondary text, faded text (old log lines, hints) |
| `glow` | the signature colour: title, frames, the hero's halo, main buttons, lamp tint on lit tiles |
| `pop` | the second colour: the logo's second word, mode buttons, word snakes |
| `hint` | tips, the eyebrow, focus rings, "good news" banners |
| `hero` | the `@` |
| `warn` | hurt flash, health bar, low-health pulse |
| `red orange gold lime mint ice blue violet pink tan pale white` | the cast, by role (danger, fire, treasure, poison, magic, cold/ghost, shield, ...) |
| `wall floor water plant exit memory grid` | grid tiles (lit, then remembered = mixed toward `bg`); `grid` is the arena's dot grid and storm letters |

Rules that keep a look readable:

1. **Dark backgrounds only.** The painters fade things toward `bg` (darkness, remembered tiles, the dim overlay
   behind cards); a light `bg` turns those into bright fog. For a "paper" feel use a warm near-black and cream ink.
2. **Cast colours differ in brightness, not only hue.** Letters are small; two letters of the same brightness in
   different hues blur together on a phone in sunlight. Check the play screenshots at phone size.
3. **`glow`, `pop` and `hint` should be three clearly different hues**, or the title, modes and tips run together.
4. **`floor` well below `wall`**, so rooms read as rooms; `memory` dark but visible.
5. A one-colour look (phosphor) still needs `pop` and a few cast colours that break the colour, or nothing stands out.

Try it in seconds on any game: `node <skill>/scripts/new-game.mjs --restyle <game> --look <name>`, then refresh.

## A music pack (`assets/music/<name>.ts`)

| Field | Meaning |
|---|---|
| `feel` | `'groove'`: 16 steps a bar: drums, a bass on the beats, a lead phrase every fourth bar; busier as `heat` rises. `'ambient'`: a drone and a slow phrase with long gaps |
| `scale` | semitones above the key note, e.g. major pentatonic `[0,2,4,7,9]`, natural minor `[0,2,3,5,7,8,10]`, dorian `[0,2,3,5,7,9,10]`, Bhairav `[0,1,4,5,7,8,11]`, Malkauns `[0,3,5,8,10]`, Yaman `[0,2,4,6,7,9,11]`, Kafi `[0,2,3,5,7,9,10]`, whole tone `[0,2,4,6,8,10]`, Japanese in-scale `[0,1,5,7,8]` |
| `root` | the key note in Hz (A3 220, C4 261.6, G3 196). The bass plays two octaves down, the groove lead one up |
| `bpm` | tempo; ambient uses one beat between phrase notes and five beats between phrases |
| `lead`, `bass`, `pad` | oscillator types: `sine` (flute, soft), `triangle` (round, pluck), `square` (chip, reedy), `sawtooth` (bright, synth). `pad: null` for no drone |
| `drums` | `dhol`, `electro`, `chip`, `soft`, `taiko` or `none`; patterns in `PATTERN` in `synth.ts` |
| `space` | echo, 0 (dry room) to 1 (a hall or a cave) |
| `bassLine` | eight scale steps, one per half bar (step 0 = key note) |
| `phrases` | lead phrases in scale steps; up to 8 notes each in groove; 3-4 notes in ambient. Negative steps go below the key |
| `level` | music volume under the effects, about 0.25-0.32 |

Tips:

- Pick the feel from the game's pace: turn-based or puzzle → ambient or a slow groove (lofi); arcade → groove.
- Set `sound.heat` from difficulty (arena: wave / 14; grid: floor / last floor) so a groove builds tension.
- Effects in `audio.ts` use `this.hz(step, R * k)`: they follow the pack's key, so any pack sounds right.
  New effects should do the same; fixed frequencies are fine for noises (hits, steps, booms).
- A new drum kit: add its name to `Kit`, a pattern to `PATTERN` and its three sounds in `drum()` in `synth.ts`,
  then copy that `synth.ts` into every game that should have it (games keep their own copy).
- Nobody can judge music from code. Say in the report that the music was not listened to, and ask the user to try it.
