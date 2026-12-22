# What the kit gives you

The kit's code is in the skill's `engine/src/`. A recipe anywhere imports it as `@art-kit/...`:
`import { M, texSet, paint, model } from '@art-kit/lib/mat.ts'`, and three.js as `three`. All sizes are metres.

## The shot (`@art-kit/studio.ts`)

```ts
interface Shot {
  name: string;               // file name: public/art/<name>.webp and the key in art.json
  obj: THREE.Object3D;        // origin = foot point
  ppm: number;                // output pixels per metre: one value per kind of thing in a game
  view?: { el?: number; az?: number };  // degrees; el 90 = straight down (picture up = away from the viewer)
  shadow?: number;            // soft floor shadow strength (0 = none), default 0.3
  light?: 'studio' | 'street' | 'night';
  marks?: Record<string, THREE.Vector3>; // world points, reported in sprite pixels
  frame?: THREE.Box3;         // fixed world box, no cropping (tiles, layers that must line up)
  pad?: number;               // extra margin past the object's box (shadows, outlines), default 0.12
  bg?: string;                // a background colour instead of transparent
  exposure?: number;          // tone mapping, default 1; about 0.55 for top views lit straight on
}
```
A recipe may also return `{ name, canvas, quality? }` for a picture painted on a 2D canvas (labels, signs, tiles
built from photos); it is saved as is with the foot point at 0,0.

`art.json` entries: `{ w, h, ax, ay, ppm, marks? }` (ax, ay = foot point in sprite pixels).

`outline(root, width = 0.008, color)` adds a cartoon edge (a dark shell). Mark a mesh `userData.noOutline` or
`userData.noShadow` to skip it.

## Shapes (`@art-kit/lib/geo.ts`)

| Helper | Makes |
|---|---|
| `mesh(geo, mat, pos?, rot?, scale?)`, `group(...kids)`, `V(x,y,z)` | building blocks |
| `limb(a, b, r, mat, r2?)` | a capsule between two points (arms, legs, poles, handles), tapered with r2 |
| `lathe([[r, y], ...], seg?, smooth?)` | turned shapes: pots, glasses, tops, bottles, knobs |
| `vessel(profile, wall, seg?)` | an open container with a real wall and lip (pans, cups, bowls) |
| `rbox(w, h, d, r)` | rounded box (furniture, crates, phones, bricks) |
| `sph`, `cyl(rt, rb, h)`, `tor(R, r, arc)` | spheres, cylinders and cones, rings |
| `tube(points, r)` | a bent pipe or wire along points |
| `extrude([[x, y], ...], depth, bevel)` | a flat outline made solid (signs, leaves, blades, cut-outs) |
| `fit(obj, size, axis)` | scale a downloaded model to a size in metres and stand it on the ground, centred |
| `rng(seed)` | seeded random for scattered detail |

## Materials (`@art-kit/lib/mat.ts`)

`M.steel(rough, col)`, `M.alu`, `M.brass`, `M.darkMetal`, `M.paintMetal(col)`, `M.glass(tint, opacity)`,
`M.clay(col)`, `M.plastic(col)`, `M.rubber`, `M.cloth(col, polyHavenTex?, repeat)`, `M.skin(col)`, `M.hair(col)`,
`M.eye`, `M.iris`, `M.liquid(col)`, `M.food(col)`, `M.tex(id, repeat, tint)`, `M.flat(col)`, `M.glow(col)`,
`M.canvas(canvas, extra)`.

- `texSet(id, repeat, { color, normal, rough })`: a Poly Haven texture set (colour, normal, roughness) to spread into
  any `MeshPhysicalMaterial`. Use `{ color: false }` to keep your own colour with the photo's bumps.
- `paint(w, h, ctx => ...)`: a canvas to paint a texture by hand (labels, patterns, faces, painted bands).
- `model(id, keepRegex?)`: a Poly Haven glTF from the home's `public/assets/models/<id>/`, cloned; `keepRegex` keeps only matching
  meshes. Follow with `fit()`.
- Downloaded ids are in the skill's `engine/assets.json` (33 textures: plasters, shutters, asphalt, concrete, wood, planks,
  corrugated iron, fabrics, clay, bricks, grass, sand, gravel, roof tiles, sandstone, marble; 17 models: monobloc
  chair, crates, gas cylinder, bin, wicker basket, enamel pot, metal jug, bulb, cassette player, stool, street lamp,
  utility box, potted plants, fire hydrant, bench). Add more ids to `<home>/assets.json` and run setup again.

## People (`@art-kit/lib/people.ts`)

```ts
person(p: Person, mood: 'calm' | 'happy' | 'cross' = 'calm', pose: Pose = { kind: 'stand' })
interface Person {
  skin, hair: string; style: 'short'|'side'|'bald'|'bun'|'long'|'pony'|'curly'|'none';
  top: 'shirt'|'tshirt'|'kurta'|'uniform'|'vest'|'blouse'|'coat'|'kurti'|'bare'; topCol, topCol2?; sleeves?: 'short'|'long';
  bottom: 'trousers'|'jeans'|'saree'|'lungi'|'pyjama'|'salwar'|'langot'|'shorts'; botCol; border?;
  shoes?; sandals?; extras?: Extra[]; extraCol?;
  w?, belly?, h?, old?, female?, muscle?;
}
Extra: glasses moustache bigMoustache stubble bindi tie backpack gamcha gamchaHead policeCap cap stethoscope bangles
       pen watch bag phone tilak earrings sweaterVest helmet belt
Pose: { kind: 'stand'|'ride'|'sit', lim?: { la, ra, ll, rl: [upper, lower] degrees from hanging down; lean? }, noArms? }
```
Faces are painted, so moods read even when small. See `examples/tapri-cast.ts` for twelve worked looks (student, auto
driver, office babu, labourer, havaldar, aunty in a saree, regulars) and `examples/laal-mitti.ts` for posed fighters. Everyday clothes: `top: 'shirt'|'tshirt'|'coat'`, `bottom: 'jeans'|'trousers'|'shorts'`.

## Vehicles, animals, streets

- `@art-kit/lib/vehicles.ts`: `autoRickshaw(body, canopy)`, `scooter(rider | null, col)`, `bus(body, top, route)`,
  `hatchback(col)`, `tempo(body, canopy)`, `wheel(r, w, hub)`.
- `@art-kit/lib/animals.ts`: `cow(seed, col, spot)`.
- `@art-kit/lib/street.ts`: `shopRow(P, seed, night)` a seamlessly tiling row of shophouses (shops with English and Hindi boards,
  balconies, a tree, a pole and wires), framed with `ROW_FRAME(P)`; `SHOPS` lists the shop boards.
