# Akshar Toofan

An arcade game in a storm of letters. You are the `@` in a square arena, and you move **only by dashing**. A dash is
a short, fast line in any direction. Every letter it passes through breaks, and each break gives the dash charge back,
so one good line chains into the next. While dashing you are safe; touching a letter when you are not costs a heart.

- **Three dashes** (`»`) that refill over time; breaking letters refills them at once.
- **Chain:** breaks in a row grow a chain. Every 4 adds to the multiplier (up to x8). Three or more in one dash is a
  bonus. The chain ends if you are hit or wait too long.
- **Letters, by wave:**
  - `o` bulbula drifts after you;
  - `x` kaanta stops, shows a dotted line, then charges along it;
  - `%` patakha is a bomb: break it and it blows up the letters around it (big chains);
  - `y` guleil keeps away and shoots pellets `•` (a dash breaks them);
  - `S` saanp splits into two quick `s`;
  - `H` haathi is armoured: the first hit stops your dash and dazes it, the second breaks it.
- **Word snakes:** every fifth wave a word (TOOFAN, AANDHI, BIJLI ...) comes as a snake of letters. Break every letter
  for a big bonus. Later words shoot back.
- **Pickups:** a heart `♥` after even waves when you are hurt; coins `$` now and then.
- **First game is a lesson:** dash, break one, break a row in one go, then moving letters, then the storm. Each new
  letter gets a one-line tip the first time it comes.
- **Daily storm:** the same storm for everyone each day, with a twist (fast storm, one heart for double points, bomb
  season, two dashes, or a swarm). One try counts toward your day streak; after that it is practice.

## Controls

- **Phone:** swipe in any direction to dash, or tap a spot to dash toward it. Zigzag without lifting your finger to
  dash again the new way.
- **PC:** click where to dash (a dotted line shows where you would land), or press arrows / WASD (two together for
  diagonals). Space dashes toward the cursor again. P or Esc pauses, ? shows how to play, F is full screen.

## Run, test, build

```bash
npm install
npm run dev            # http://localhost:4207
npm test               # dash, breaks and refunds, hearts, combo, every letter's rule, waves, word snake, lesson, daily
npm run build          # type-check and build to dist/
npm run bot            # balance table: how far robots of each skill get, and how fast standing still loses
node tools/shots.mjs   # browser check at four sizes (serve dist first: npx vite preview --port 4207)
node tools/icons.mjs   # app icons and cover picture
node tools/peek.mjs    # quick screenshots of the title and a robot game
```

## Balance

`npm run bot` plays robot games. The robot looks at 24 directions and dashes along the line that breaks the most and
lands somewhere safe; its skill sets how often it looks again and how well it aims. Measured with 12 games each (15
minute cap):

- standing still loses in about 9 seconds on wave 1;
- slow robots (they look again every 0.12 to 0.15 s and aim loosely, the closest to a person) reach a median of wave
  17 in about three and a half minutes;
- the fastest robots (looking again every 0.05 s, which no person can do) last the whole 15 minutes.

Letters speed up with each wave (up to almost double), waves grow by about 1.6 letters each, and new kinds join on
waves 2, 3, 4, 6 and 8.

## Files

| File | What it does |
|---|---|
| `src/sim.ts` | The rules, with no drawing: the arena, dashes, letters and their behaviour, waves, word snakes, lesson, scoring, daily storm, the robot |
| `src/draw.ts` | Everything drawn as characters: the frame, dot grid and storm, letters, dash trail, shattering, banners, the app icon |
| `src/main.ts` | Screens, the lesson and tips, controls (click, keys, swipes, taps), the HUD, saving, the robot behind the menus |
| `src/audio.ts` | A dhol-and-bass loop in raag Bhairav that gets busier with the waves, and a pluck per break that climbs with the chain |
| `src/style.css` | Monospace, amber and magenta glow, frames drawn as dashed lines |
| `test/game.test.ts` | Rule tests and robot checks |
| `tools/` | Balance table, browser check, icons and cover, quick screenshots |

Everything is made in code: no pictures or sound files, so it works offline once loaded.
