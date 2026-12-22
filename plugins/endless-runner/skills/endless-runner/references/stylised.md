# The stylised style: everything made in code

`CONFIG.style = 'stylised'` keeps the whole engine (course, water, banks, props, gates, lens) and swaps only where
the assets come from: `loadAssets()` returns `makeAssets()` from `src/made.ts` instead of downloading. The result has
the same shape (`Assets`: six PBR texture sets, five model lists, a sky texture), so `world.ts`, `materials.ts` and
the theme need no changes, and a game can switch style by editing one line.

| What | How it is made | Matches |
|---|---|---|
| textures (bed, mud, ground, earth, stone, bark) | tileable value noise and pebble cells, painted with two or three colours and softened toward a few tone steps; normal map from the height by finite differences; roughness from height | the roles in `tools/fetch-assets.mjs` |
| bank rocks (6), obstacle rocks (7) | icosahedron with merged vertices, pushed out by 3D noise, flattened underneath; stone texture projected along each vertex's main axis; vertex colours for moss on top and darker undersides | the measured sizes of `rock_moss_set_01/02` (about 2-3 m and 1-2 m) |
| fern (4 parts) | 7 arched fronds per part, each a stem with pairs of narrow leaflets that shrink to the tip | `fern_02` parts, 0.9 m across, 0.4 m tall |
| log | a lumpy cylinder 3.05 m long along x (the barrier code scales it by 1 / 3.05) | `dead_tree_trunk` |
| stump | a flared trunk with five roots, bark texture | `tree_stump_01` |
| sky | 512 x 256 half-float equirect: the first look's sky light leaning a little blue, bright haze at the horizon, soft clouds, sun glow and a hot disk at `looks[0].sunDir` | an HDRI for the dome, light and reflections |

The lens is cleaner in this style (`STYL` in `world.ts`): depth of field x0.35, grain 0.012 instead of 0.03,
saturation x1.12, a touch more bloom. Phones get 256 px textures, PCs 512 px; building everything takes well under a
second.

Lessons from the first screenshots:

- A saturated blue sky turns every wet, glossy surface (mud by the water) purple. Keep the sky close to the theme's
  hemisphere colour and keep mud rough.
- Large round pebbles under transparent water read as polka dots. Use many small ones in two sizes, low contrast.
- Smooth grey blobs read as toys; the stone texture plus a little vertex-colour moss makes them rocks.
- A frond made as one wide strip reads as a paddle; leaflets make it a fern.

To restyle every stylised game at once, change the colours in `textures()`, `boulder()` and `fronds()`. To give one
game its own look, prefer the theme (tints, looks, props) and leave `made.ts` alone.
