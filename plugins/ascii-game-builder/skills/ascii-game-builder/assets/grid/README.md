# Akshar Gufa

A turn-based roguelike drawn entirely in letters. You are `@`, carrying a diya down an old stepwell, ten floors deep,
to the Jal Kalash (`*`) at the bottom. Walls are `#`, water is `~`, the stairs down are `>`, and the bhoots are
letters. Every run is a new stepwell. Fall, and you start again from the top.

- **Turn-based:** nothing moves until you do. Walk into a bhoot to fight it.
- **The diya:** it burns one drop of oil per turn and lights less as it runs low. Oil jars (`o`) refill it. When it
  goes out, the dark hurts you.
- **Bhoots, from floor 1 down:**
  - chooha `c` and chamgadar `b` (fast, flits about);
  - saanp `s` (poison bite);
  - pret `p` (slow, drifts through walls);
  - chudail `C` (fast);
  - vetaal `V` (appears beside you);
  - rakshas `R` (strong, slow);
  - the Naag Raja `N`, guarding the Kalash.
  They sleep until your light finds them.
- **Things to find:**
  - sherbet `!` (heals, cures poison) and amrit `!` (heals fully, raises your health);
  - four mantras `?`: Prakash shows the floor, Raksha shields you, Bhagao makes bhoots run, Uchhal jumps you away;
  - weapons `)` and armour `[` on fixed floors;
  - coins `$` for score.
- **Levels:** banishing bhoots gives experience. Each level adds health and hitting power.
- **Daily stepwell:** the same stepwell for everyone each day. One try counts toward your day streak; after that you
  can practise it.
- **Saved as you play:** close the tab and continue the run later.

## Controls

- **Phone:**
  - tap where you want to go (you walk there and stop the moment anything happens);
  - swipe for a single step in any of eight directions;
  - tap a bhoot next to you to fight it;
  - tap yourself to wait (or to go down when standing on `>`);
  - tap things in your bag to use them.
- **PC:**
  - arrows or WASD move, Q E Z C move diagonally (numpad and `hjklyubn` work too);
  - click to walk somewhere; hover anything to see what it is;
  - Space waits, Enter goes down, 1 to 7 use what is in your bag;
  - `/` shows what is what, P or Esc pauses, F full screen.

## Run, test, build

```bash
npm install
npm run dev            # http://localhost:4205
npm test               # floors always connected; rules; items; saving; a careful bot wins some runs but not most
npm run build          # type-check and build to dist/
node tools/shots.mjs   # browser check at four sizes (serve dist on :4205 first: npx vite preview --port 4205)
node tools/icons.mjs   # app icons and cover picture
```

## How floors are made and balanced

Each floor comes from the run seed and the floor number only, so a seed always makes the same stepwell, however you
play it (that is what makes the daily stepwell fair). Each floor gets:

- rooms that don't overlap, joined by corridors, with a couple of extra loops;
- from floor 3 down, pools of stepwell water that corridors cross as bridges;
- the stairs in the room farthest from where you arrive.

A floor is remade if any room, item or bhoot cannot be reached.

Difficulty comes from a bot (`botAct` in `src/sim.ts`). It heals when low, refills its diya, fights what is next to
it, explores, and goes down once the floor is explored. Over 100 runs it wins about a quarter of them and usually dies
on floors 5 to 9. A test keeps that win rate between 8% and 50%.

## Files

| File | What it does |
|---|---|
| `src/sim.ts` | The rules: floor maker, light and sight, bhoots and how they move, fighting, items, mantras, oil, levels, the daily seed, and the bot |
| `src/draw.ts` | Draws everything as letters: the lit and remembered stepwell, bhoots, effects made of characters, the floor-change scramble, the app icon |
| `src/audio.ts` | Web Audio drone and a slow flute in raag Malkauns; effects for every event |
| `src/main.ts` | Screens, tap-to-walk, swipes, keys, the bag, tips, saving and continuing, the daily streak, the bot run behind the menus |
| `test/game.test.ts` | Tests for floors, rules, saving and difficulty |
| `tools/` | Browser check, icon and cover maker |
