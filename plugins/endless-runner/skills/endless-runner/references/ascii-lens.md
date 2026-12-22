# The letter lens (`--lens ascii`)

`CONFIG.lens = 'ascii'` redraws the finished picture as monospace characters (`src/lens.ts`). Akshar Yatra is the worked
example (stylised style, lanes). With `'clear'` the normal one-pass lens runs unchanged, so the option costs nothing when off.

## How it draws

Two passes, so letters are always crisp:

1. **cells**: one fragment per character cell (a tiny target, e.g. 46×59 on a phone) works out the cell's colour and letter.
2. **letters**: at the screen's full pixel ratio (up to 2), each pixel reads its cell and a glyph atlas drawn at exactly one
   cell's size in device pixels, sampled nearest: letters map pixel for pixel like a terminal. The scene itself renders at
   `lens.sceneScale` (1.1 on phones, 1.3 on PC, lowered when frames are slow): the frame-rate guard never blurs the letters.

Inside the cells pass:

- The screen is cut into cells (`min(W, H) / cells` CSS pixels wide, at least 8.5 and at most 16, 1.7 times as tall;
  `cells` = 54 by default). Each cell reads the scene at its centre, from a mip level the size of the cell, so the cell gets
  the average colour of its area (not one noisy pixel).
- **Outlines first**: where the inverse depth bends between neighbouring cells (an object in front of what is behind
  it), the cell draws a line character along the edge (`| \ - /`). Flat ground has inverse depth changing linearly,
  so it never draws lines: this is what keeps the road clean.
- **Strong light edges** (a bright sign against the night) also draw line characters, but only above a high threshold.
- **Everything else draws by brightness** through the ramp (`' . : ; i o x % # @'`), with `pow(l, 1.8)` so dim cells
  stay blank and shapes stand out against darkness.
- Ink is the cell's own hue (or one `THEME.ascii.ink` colour), plus a faint wash of the cell's colour behind the glyph
  (`wash`, 0.14) so big shapes stay readable at a glance.

## THEME.ascii (all optional)

```ts
ascii: { ramp: [' ', '.', '-', '=', '+', '*', '#', '@'], font: "'Lucida Console', monospace", ink: '#3aff6a', wash: 0.1, cells: 46 },
```

- `ramp`: dark to light, starting with `' '`; keep line characters (`| \ - /`) out, they are added for edges.
- `ink`: one colour for every letter (a green or amber terminal); leave out to keep the scene's colours.
- `cells`: fewer cells = bigger letters, easier to read on phones but less detail. 46-60 works.

## Lessons from Akshar Yatra (each cost a round trip)

0. **Blurry letters** (the first release): the whole lens ran at the renderer's low pixel ratio (1.1 on phones, then the
   browser stretched it to 2-3×), the atlas was 40×64 per glyph squeezed into ~8 px cells with linear filtering, and depth
   of field, speed blur, lens drops and grain ran before the letters were chosen, so they smeared and flickered. Fixed by
   the two passes above, the exact-size atlas, none of those effects in letter mode, and cells of at least 8.5 CSS px.
   Check with `tools/frames.mjs` (device pixel ratio 2, each frame with a plain twin).

1. **Too many letters is noise.** The first version filled every cell; the road became a wall of characters. A ramp
   whose first steps are blank or `.`, and the `pow` curve, fixed it. Compare against a raw frame
   (`tools/peek.mjs --raw` in Akshar Yatra) to see what the letters hide.
2. **Shiny surfaces sparkle into noise.** A wet film with low roughness made every cell flicker between glyphs.
   Akshar Yatra raised the wet film's roughness to 0.16 and lowered its environment reflection to 0.55 (mode 1) in
   `materials.ts`. Do the same for any glossy surface under the letter lens.
3. **Flashes wash the whole screen into `@`.** Lightning is multiplied by the calm-camera setting (`this.calm`) so
   phones in calm mode do not get full-white frames.
4. **Things that matter need their own letters.** At letter resolution a pickup is one or two cells and gets lost.
   Akshar Yatra projects each pickup to the screen (`world.letters`) and draws a real, readable letter over it in
   a 2D overlay, sized by distance. Hazards must stay readable too: make them bright or outlined against the ground.
5. **Lane games need visible lanes.** Dashed lane dividers (an emissive line in the bed shader) gave the eye
   something to follow once textures turned into dots.
6. **Check on a phone-sized screenshot.** Letters that read at 1280×720 can be mush at 390×844; adjust `cells`.
