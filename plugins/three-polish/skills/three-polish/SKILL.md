---
name: three-polish
description: Make a 3D browser game look real and run smoothly on phones - for three.js above all, and any WebGL engine for the measuring part. Diagnoses why a scene looks flat, plastic, toy-like, washed out, too dark or "cheap", then fixes it in the order that matters - renderer and colour (sRGB, ACES tone mapping, exposure), light from a CC0 sky photo plus one shadowed key light, PBR materials with free CC0 Poly Haven textures and models at real-world scale, small details, and a light post pass (bloom, vignette) - while holding a phone budget for draw calls, triangles, texture memory, pixel ratio and download size. Includes a probe that measures any WebGL page on desktop and phone sizes (frame times, draw calls, triangles, textures, download) with screenshots, a Poly Haven downloader that names assets by role, and a texture shrinker. Use this whenever someone says a 3D or three.js game looks bad, basic, unrealistic, low quality or "like a demo", wants it to look more real or cinematic, wants better materials, lighting or textures, or says a 3D game is slow, laggy, hot or heavy on phones, even if they never say "PBR" or "draw calls". For 2D games use art-kit instead.
---

# Polishing a 3D browser game

A three.js scene looks cheap for a handful of reasons, almost always the same ones, and they have to be fixed in
order: colour handling first (nothing else looks right until it is), then light, then materials, then details, then
post effects. Every change is checked twice: **with screenshots** (does it look better?) and **with the probe**
(is it still fast enough for a phone?).

Paths: this skill's scripts are in `${CLAUDE_PLUGIN_ROOT}/skills/three-polish/scripts/`. They need Node 20+ and
`playwright-core` (probe) or `sharp` (shrinker) in the game's project: `npm i -D playwright-core sharp`.

## 1. Measure and look before changing anything

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/three-polish/scripts/probe.mjs" http://localhost:5173/ --out probe-before \
  [--ready "window.__game?.state === 'title'"] [--start "window.__game.start()"] [--wait 3000]
```

It opens the game in headless Edge or Chrome with the GPU on, on a desktop and a phone-sized screen, and prints per
size: download, median and 97th-percentile frame time, draw calls, triangles and texture memory per frame, pixel
ratio, plus a screenshot of each. It counts the WebGL calls themselves, so it works for any engine. Use `--start` to
get past the title into play (the busiest scene is the one to measure). Measure download on the **built** game
(`npm run build && npx vite preview`): the dev server sends unbundled files. Frame times on a PC are not a phone's:
compare runs, and treat the counts as the real budget.

Then **look at the screenshots** and name what is wrong, using the table in `references/look-recipes.md`
("Why it looks cheap"). Write a short list before touching code: for example "no environment light, everything lit
by one point light; textures stretched 10x; pure black shadows; 40 draw calls of the same rock".

## 2. Fix in this order

1. **Colour and renderer.** `outputColorSpace = SRGBColorSpace`; colour maps `SRGBColorSpace`, data maps (normal,
   roughness, AO) linear; `ACESFilmicToneMapping` (or AgX) with exposure about 0.85-1.0. Without these every colour
   is washed out or burnt and no other fix works.
2. **Light.** Image-based light from a CC0 sky photo (`scene.environment` from PMREM) does most of the work; add one
   key light (sun or lamp) that casts shadows over the play area only, and keep the sky photo dim in the background
   if it doesn't fit. Fog in the sky's colour joins near and far. Night scenes still need the player's targets lit.
3. **Materials.** Real photo textures (colour + normal + roughness at 1k) at real-world scale (a plank texture covers
   about 2 m, not the whole floor), roughness that varies, no pure black or white, metalness only on metal. Clearcoat
   for lacquer and car paint, sheen for cloth, emissive for lamps and screens.
4. **Detail that sells it.** Bevels on edges (a 1-2 cm bevel catches light), contact shadows where things touch,
   small props and clutter instanced with random rotation, scale and tint, wear and dirt where hands and feet go.
5. **Post effects, lightly.** Bloom only on things brighter than white (lamps, sparks, the sun), at half
   resolution; a soft vignette; maybe grain. Skip depth of field and SSAO on phones unless the look depends on them.

`references/look-recipes.md` has the code for each step: a renderer baseline, light setups for day, night and
indoors, a material table (wood, metal, clay, cloth, stone, glass, water, skin, plastic), post settings and the
mistakes that cost a round of screenshots before.

## 3. Free assets (CC0)

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/three-polish/scripts/fetch-polyhaven.mjs" --search "planks"          # find ids
node "${CLAUDE_PLUGIN_ROOT}/skills/three-polish/scripts/fetch-polyhaven.mjs" \
  --tex wood=weathered_planks,ground=dirt_floor --hdri qwantani_night_puresky --model crate=wooden_crate_01
```

Files are saved by **role** (`tex/wood_diff.jpg`, `tex/wood_nor.jpg`, `tex/wood_rough.jpg`, `sky.hdr`,
`models/crate/`), so the game's code says "wood", and changing the look is one line in the fetch command. It writes
`CREDITS.md`; mention CC0 in the README. Use 1k textures for games. Models from Poly Haven are often 50-150k
triangles: simplify heavy ones (`npx gltf-transform simplify in.gltf out.glb --ratio 0.25 --error 0.002`) and check
each model's size in metres before scaling it.

Then shrink the textures for download (about 3x smaller with no visible change at game distance):

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/three-polish/scripts/shrink-tex.mjs" public/assets [--max 1024] [--dry]
```

## 4. Hold the phone budget

`references/phone-budget.md` has the numbers and the fixes. In short, on a phone: pixel ratio capped at 1.5, no
MSAA (antialias off), one 1024 shadow map over the play area, draw calls under ~150 (instance or merge repeated
things), triangles under ~400k a frame, textures 1k, download under ~15 MB, post effects at half resolution, and an
automatic resolution drop when frames run slow. The probe marks anything over budget with `!`.

## 5. Check and report

- Run the probe again (`--out probe-after`) and put before/after screenshots side by side.
- Run the game's own tests and the browser-game-qa skill: polish must not break layout or controls.
- Report what changed and why it looks better, the before/after numbers (frame time, draw calls, download), and what
  was not tested (a real phone's speed and heat, long sessions).

Keep the game original: polish its own look; don't copy another game's art, characters or scenes.
