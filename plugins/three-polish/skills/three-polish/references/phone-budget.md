# Phone budget for 3D browser games

A mid-range phone is about 5-10x slower than a desktop GPU, has a high-density screen that multiplies the pixels to
fill, and gets hot after a few minutes. Budget for it from the start; it is much harder to win back later.

| Item | Phone budget | Desktop |
|---|---|---|
| Pixel ratio | ≤ 1.5 (a 3x screen at full ratio fills 4x the pixels) | ≤ 1.75-2 |
| Antialiasing | off (`antialias: false`); FXAA/SMAA pass only if edges really hurt | on |
| Draw calls per frame | ≤ 150 | ≤ 500 |
| Triangles per frame | ≤ 400k | ≤ 2M |
| Shadow maps | one, 1024, over the play area only | one or two, 2048 |
| Texture size | 1k (2k only for the hero or the ground right under the camera) | 1-2k |
| Texture memory | ≤ 150 MB | ≤ 500 MB |
| Download | ≤ 15 MB before play (load more in the background) | ≤ 40 MB |
| Post effects | half-resolution bloom; no SSAO, SSR or depth of field | as the look needs |
| Frame time | 16.7 ms median, 97th percentile ≤ 34 ms | same |

`probe.mjs` prints all of these for a desktop and a phone-sized screen and marks phone values over budget with `!`.

## Fixes, cheapest first

| Problem | Fix |
|---|---|
| Too many draw calls | `InstancedMesh` for anything repeated (pots, cans, trees, rocks, bulbs); merge static scenery that shares a material (`BufferGeometryUtils.mergeGeometries`); share materials instead of cloning them |
| Too many triangles | simplify models (`gltf-transform simplify`); lower segment counts on code-made shapes (a 64-sided cylinder far away is waste); hide what is behind the camera or far away (LOD, distance culling) |
| Slow on high-density screens | cap the pixel ratio; add an automatic resolution drop (below) |
| Shadows expensive | one shadow-casting light; small shadow box; only big things cast; `shadowMap.autoUpdate = false` for static scenes, update when something moves |
| Glass, water, reflections slow | no `transmission` or real-time reflections on phones; use the environment map and opacity |
| Download too big | 1k textures shrunk with `shrink-tex.mjs`; drop maps you can't see (AO, displacement); simplify and compress models (`gltf-transform optimize in.glb out.glb --compress draco --texture-compress webp`); load extra worlds later |
| Phone gets hot / battery | render only when something changes on menus; cap to 30 fps on menus; pause when the tab is hidden |

## Automatic resolution drop

Lowers the pixel ratio when frames are slow and raises it back when there is room. Call `tick(dt)` once a frame
with the frame time in milliseconds:

```ts
const maxRatio = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75);
let ratio = maxRatio, slow = 0, fast = 0;
function tick(dtMs: number) {
  if (dtMs > 22) { slow++; fast = 0; } else if (dtMs < 13) { fast++; slow = 0; } else { slow = fast = 0; }
  if (slow > 45 && ratio > 0.75) { ratio = Math.max(0.75, ratio - 0.25); slow = 0; apply(); }        // ~0.75 s of slow frames
  if (fast > 300 && ratio < maxRatio) { ratio = Math.min(maxRatio, ratio + 0.25); fast = 0; apply(); } // ~5 s of easy frames
}
function apply() { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight); }
```

## Checking on a real phone

The probe runs on a PC's GPU, so its frame times are optimistic. On a real phone: open the game over the local
network (`vite --host`), play two minutes, and watch for stutter and heat. Chrome's remote debugging
(`chrome://inspect` with the phone on USB) shows the real frame times. Say in the report when this was not done.
