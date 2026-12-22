---
name: art-kit
description: Make a 2D game look polished and "fully furnished" by baking 3D models into lit, shaded sprites - free CC0 Poly Haven models and photo textures, plus props, people (everyday clothes and Indian outfits such as kurta, saree, lungi, uniforms, with moods and poses), vehicles (car, bus, scooter, auto rickshaw), animals and shop rows modelled in code - rendered once in a studio (soft light, key shadow, rim light) to transparent .webp or .png files with a foot point, marks and pixels-per-metre in art.json. Works in any project; the pictures load in canvas 2D, PixiJS, Phaser, Godot, Unity or anything that draws images. Use this whenever someone says a 2D game looks plain, flat, cheap, unfinished or "like a prototype", wants it to look like a polished store game, wants real-looking props, characters, food, furniture, vehicles or textures, asks for a visual upgrade or new art for a game, or builds a 2D game that needs good-looking pictures without an AI image service, even if they never say "sprite" or "bake". Not for pixel art or hand-painted styles, and not a replacement for real models in a 3D game.
---

# Art kit: baked 3D sprites for 2D games

Pre-rendered pictures look lit and solid like a polished casual game but cost a phone nothing: the game draws
images, it never runs 3D. Each sprite is rendered once from a model built in code (or a downloaded CC0 model),
cropped, and saved with where its base sits, so the game can stand it on a spot at the right size.

Fits: 2D games whose look is smooth and cartoon-real (props, food, people, vehicles, floors and walls). Does not fit:
pixel art, hand-painted or anime styles (the renders clash), or a 3D game (use the three-polish skill there).

Paths below: `${CLAUDE_PLUGIN_ROOT}/skills/art-kit` is this skill (scripts, examples, references) and
`${CLAUDE_PLUGIN_DATA}` is the kit's home, where the engine runs and the downloads live (kept across updates). Outside
Claude Code's plugins, use any folder as the home (default `~/.art-kit`).

## 1. Set up (once per machine; quick to run again)

If the project already has its own copy of the kit (an `art-kit/` folder with `tools/bake.mjs` and recipes in
`art-kit/src/games/`), use that copy instead: its README has the commands (`node art-kit/tools/bake.mjs <game>`)
and its recipes import with relative paths. Everything else here (planning, modelling rules, checks, loaders) applies.

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/art-kit/scripts/setup.mjs" --home "${CLAUDE_PLUGIN_DATA}"
```

It copies the engine into the home, installs three.js, Vite and playwright-core there, and downloads the Poly Haven
textures and models (~110 MB) into `<home>/public/assets/`. If another copy of the kit already has the downloads, add
`--assets-from <its assets folder>` to copy them instead. Baking drives a headless Microsoft Edge or Google Chrome
(or Playwright's Chromium: `npx playwright install chromium` in `<home>/engine`). More Poly Haven ids can go in
`<home>/assets.json` (`{ "textures": [...], "models": [...] }`); run setup again to download them. Only CC0 assets.

## 2. Plan the pictures before modelling

Look at the game first: its camera, its sizes, and how it draws things now. Write a short list: every thing that
should become a sprite, how big it is in metres, and **the camera the game uses**. Sprites must be shot from that same
view or they look pasted on:

| Game view | `view` | Notes |
|---|---|---|
| Side view (platformer, fishing, street) | `{ el: 0 }` to `{ el: 10 }` | small elevation shows a top edge |
| Toy town from a little above | `{ el: 30..45, az: 0 }` | match the game's own tilt |
| Straight down (board games, top-down) | `{ el: 90 }` | lower `exposure` (about 0.55), `shadow: 0` |
| Three-quarter isometric | `{ el: 30, az: 45 }` | keep every sprite on the same az |

Choose **one `ppm` (pixels per metre) per kind of thing** so sizes stay true to each other: about twice the largest
on-screen size, since phones have 2x screens (a 1.7 m person drawn 220 px tall: ppm about 260). Larger only wastes
download. Keep gameplay overlays (meters, rings, arrows, highlights, text) drawn in code; bake the world.

Upgrade **one screen first**, show before and after screenshots, then do the rest.

## 3. Start the recipe and the game's loader

From the game's folder:

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/art-kit/scripts/new-recipe.mjs" <name> [--pixi] [--dir art-recipes] [--loader src/baked.ts] [--art ./art/]
```

This creates `art-recipes/<name>.ts` (a working example sprite to replace) and `src/baked.ts`, a loader for the game:
canvas 2D helpers by default, PixiJS textures with the right anchor with `--pixi`. It never overwrites files. For other
engines skip the loader: the output is plain pictures plus `art.json` (see step 5).

A recipe exports `sprites: Record<key, () => Shot | Shot[] | { name, canvas }>` and imports the kit as `@art-kit/...`
and three.js as `three`. A shot: `{ name, obj, ppm, view, shadow, light: 'studio'|'street'|'night', exposure, marks,
frame, pad }`. `references/library.md` lists every helper with its options: shapes (`lathe`, `vessel`, `limb`, `rbox`,
`extrude`, `tube`, `fit`), materials (`M.steel`, `M.clay`, `M.cloth`, `M.skin`, `M.liquid`, `M.food`, `M.glass`,
`texSet`, `paint`), Poly Haven `model()`, `person()` with outfits, moods and poses, vehicles, `cow()`, `shopRow()`
and `outline()` for a cartoon edge. Worked recipes are in `${CLAUDE_PLUGIN_ROOT}/skills/art-kit/examples/`:
`lattu.ts` (top views, lacquer, photo floor tiles), `tapri-cast.ts` (twelve people in three moods),
`laal-mitti.ts` (posed wrestlers with outlines).

Modelling rules that worked:
- Build from smooth parts (lathes, capsules, rounded boxes); small bevels and a touch of clearcoat or sheen read well
  when small. Detail below about 4 px is invisible: spend it on silhouette and colour instead.
- Origin = the object's foot point (where it stands); the game places sprites by it.
- `marks` report world points in sprite pixels (a pan's liquid level, a stove's seat, a hand) so the game can put live
  drawing exactly there.
- `frame` (a world box) turns off cropping for sprites that must tile or line up (wall strips, a pan and its front).
- Variants (moods, colours, worlds, damage) are loops in one key: `[0,1,2].map((w) => ({ name: \`wall\${w}\`, ... }))`.

## 4. Bake and look

```bash
node "${CLAUDE_PLUGIN_DATA}/engine/tools/bake.mjs" art-recipes/<name>.ts --out public/art [--only "chair|stool"] [--png]
```

`--only` bakes keys matching a regex (fast iteration); `--png` writes PNG instead of webp. Each bake prints the path of
a contact sheet of every sprite on a checker with its size: **open it and look** before wiring anything in (wrong
colours, empty sprites, cut-off parts, inconsistent sizes, dull light are obvious there). Then:

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/art-kit/scripts/check-art.mjs" public/art [--budget 2]
```

It reports the total size, the largest files, sprites missing from `art.json` or from disk, oversized pictures,
mixed `ppm` within a family of names, and a missing `CREDITS.md`. Aim for under 2 MB per game.

## 5. Draw them in the game

`art.json` maps each sprite name to `{ w, h, ax, ay, ppm, marks?, ext? }`: size in pixels, the foot point, pixels per
metre, named points, and `ext: "png"` when baked as PNG.

- Load once at start and **keep the old drawing as the fallback** when a sprite is missing.
- Canvas 2D (`baked.ts`): `spr(ctx, key, x, y, s)` puts the foot point at (x, y); `s = scaleFor(key, pxPerMetre)`.
  `mark()` gives where a mark lands; `pattern()` tiles a sprite.
- PixiJS (`baked.ts` from `--pixi`): `sprite(key, pxPerMetre)` returns a Sprite standing on its foot point;
  `tex()`, `anchorOf()` and `mark()` for the rest.
- Phaser, Godot, Unity and others: load the pictures as images; anchor/pivot = `(ax / w, ay / h)`; scale =
  `pxPerMetre / ppm` (Unity: Pixels Per Unit = ppm for 1 unit = 1 metre).
- Sort by foot y for depth when things overlap. Tint at runtime for night or damage instead of baking every variant.

## 6. Finish

- If the game has a service worker or other cache, bump its cache name so players get the new pictures.
- Ship `CREDITS.md` with the art, and say in the game's README how the art is made and the bake command.
- Check the game in a real browser at phone and desktop sizes (the browser-game-qa skill does this): sprites at the
  right size and spot, nothing blurry, load time on a slow phone acceptable.

`references/pitfalls.md` lists the mistakes already made once and how to avoid them.
