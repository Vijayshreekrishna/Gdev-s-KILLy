# Realism: assets, materials, light and lens

## Free assets (CC0, Poly Haven)

- API: `https://api.polyhaven.com/assets?t=textures|models|hdris` lists ids with tags and categories;
  `https://api.polyhaven.com/files/<id>` gives URLs per resolution. Use **1k** for games.
- Textures: download `Diffuse`, `nor_gl`, `Rough` jpgs. Pick by place: `ganges_river_pebbles` (stream bed),
  `mud_forest`, `leafy_grass`, `red_laterite_soil_stones` (Western Ghats red earth), `mossy_rock`, `bark_brown_02`.
  Many more: cobblestone, asphalt, sand, snow, cliff and rock walls.
- Models come as glTF with 1k textures but often 50-150k triangles. Simplify on download:
  `npx gltf-transform simplify in.gltf out.glb --ratio 0.25 --error 0.002` (rocks 0.25, ferns 0.22, trunks 0.06).
  Skip assets that stay heavy (a 156k-triangle shrub) or tiny-but-costly (moss cards with a 900 kB texture).
- HDRI: a misty forest sky (`misty_pines`) at 1k (1.8 MB) lights and reflects everything.
- Write `public/assets/CREDITS.md` and say CC0 in the README. The starter totals about 27 MB.
- On load, apply each mesh's world matrix to a cloned geometry and move it so its bottom sits at y = 0 and it is
  centred; keep a radius to scale by.

## Materials (three's PBR, patched with `onBeforeCompile`)

All world materials go through `worldMaterial()` (shared air uniforms). Patterns that worked:

| Surface | Recipe |
|---|---|
| water | `MeshStandardMaterial` transparent, roughness 0.035, its own envMap (a tiny PMREM "gorge": dark forest up to ~25°, misty sky above) so it reflects dark banks, not bright sky; normals from a flowing height field (3 fbm samples) plus raindrop rings, applied with a derivative TBN (`dFdx` of view position and flow uv); foam from a vertex weight (banks, rocks, falls) broken up by noise; alpha 0.74 looking down, 0.97 at a glance; a `still` weight stops the flow and drops roughness to 0 for a mirror puddle |
| stream bed | pebble textures, wet colour, moving caustics added to emissive |
| banks | five photo layers blended by per-vertex weights (mud by the water, leafy ground, mossy rock where steep, laterite on the red stretch, carved stone on steps); replace `map_fragment`, `roughnessmap_fragment` and the `mapN` line; sample only layers with weight > 0.02 |
| falls and curtains | a vertical sheet: noise stretched along the fall, scrolling fast, foam at the foot, soft edges |
| paper hero | newspaper canvas texture; from the waterline up, darker and glossier as it soaks (uniform) |
| props | glb materials wrapped by `worldMaterial`; fern leaves sway in `begin_vertex` using the instance position |

## Light and air

- `scene.environment` = PMREM of the HDRI; `environmentIntensity`, exposure, sun and hemisphere colours per stretch.
- One `DirectionalLight` with a 1024 shadow map over ±4 x ±6 m around the hero; rocks, twigs and the hero cast.
- Sky dome: the HDRI sampled by direction, fading into the fog colour below ~25°; draw it after opaque objects.
- Air (fog chunks replaced): exponential haze with a glow toward the light, plus mist that pools below `uMistY`.
  Thin haze near the ground (density ~0.03 here, because the view is short and low).
- Rain: thousands of instanced thin quads in a box that follows the camera, stretched along the fall.
- Lightning: a short flicker on the sky and sun, thunder 0.4-1.6 s later.

## Lens (one post pass)

- Render into a HalfFloat target with mipmaps and a `DepthTexture`; no MSAA.
- Depth of field: linearise depth, `coc = |z - focus| / z * 1.5 - 0.08`, sample the colour mip at `coc * 3.5` plus four taps.
  Focus on the hero: this is what makes a small hero read as small and real (macro look).
- Raindrops on the lens: hashed cells with a drop that refracts (offset by the local vector), lives, then slides;
  a big fall or crash briefly adds more drops. Never wash the whole screen: a full-screen splash read as a brown
  smear passing over the hero.
- Bloom from mips 3-6 above a threshold of 1.1 (only lamps, the sun, glowing pickups), saturation, cool lifted
  shadows, vignette, grain after tone mapping, a gentle fisheye dolly zoom with speed.

## Debugging looks

- Paint a surface red in its shader. If it does not turn red, it is not drawn (winding, culling, compile error).
- Show normals as colour to see whether ripples exist at all (they were 5° and invisible at first).
- Print shader compile errors in full from the screenshot tool; read the line numbers around the error.
- Use the overhead debug camera to tell "floating" from "on a slope seen from low".
- Measure frame times with `tools/fps.mjs` after every big visual change.
