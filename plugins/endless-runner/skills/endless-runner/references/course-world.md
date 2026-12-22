# The course world: path, chunks, props, camera

## Rules on a straight measure, picture on a curve

The sim knows only station `s` (metres along the course), offset `x` (positive right), `curv(s)` (1/m, positive turns
right) and `width(s)`. Both are smooth functions of s built from seeded sines; gates straighten and widen the course
around them so they are readable. The picture integrates them:

```ts
th(s + ds) = th(s) + curv(s + ds/2) * ds;  x += sin(mid) * ds;  z -= cos(mid) * ds;   // forward = (sin th, 0, -cos th)
y(s + ds) = y(s) - SLOPE * ds - falls in [s, s + ds];                                 // right = (cos th, 0, sin th)
```

`Path.extend` stops 50 m short of `track.end`, because gates generated later change `curv` and `width` near them.
The world calls `track.fill(s + VIEW + 120)` every frame. Generation is deterministic, so filling ahead never
changes the rules.

## Floating origin

World coordinates grow with the ride. Each frame the origin is the path frame at the hero's station; the root
group sits at minus the origin. Chunk meshes keep their own local coordinates, which is precise; instanced props use
absolute coordinates (float32 is fine for rides of a few km).

## Chunks

Every 6 m chunk (25 rows at 25 cm) is built when it enters the view (80 m ahead), at most two per frame, and dropped
behind. It contains:

- water strip: 15 columns across `width + 0.12`, attributes `aFlow` (x, s), `aFoam`, `aStill`;
- bed: 9 columns, deeper in the middle, pebble uv at 1.3 per m;
- banks: 17 columns per side at distances from the edge `[-0.15, 0, 0.1, ... 46]`, height `bankY(e, side, s)`:
  lip, mud slope, rise, forest slope, gorge wall; per stretch: cut banks (laterite), ghat steps on alternating sides.
  Per-vertex weights pick the photo layers.
- props: rocks, ferns, trunks, stumps, grass tufts, lamps on steps, as world positions.

Winding: the water and bed strips need the flipped order, and one bank side the other. A wrong one is invisible.

## Props in ring slots

One `InstancedMesh` per prop part with `RING * cap` slots. Chunk i owns slot `i % RING`: on build, zero its slots,
then write matrices. Caps per chunk that looked lush yet ran at 60 fps: grass 260 (9 blades each), ferns 6,
trunks 10 (42 m tall, so they vanish into the fog instead of ending in view), rocks 2, stump 1, lamps 4.
Scale bank rocks to the hero: small by the water, bigger further out.

## Things on the course

Pools of meshes re-used every frame: obstacle rocks (sunk to 30% of their radius), twigs (a trunk model scaled
across), whirlpool swirl discs, a folded paper scrap; pickups as one InstancedMesh. Falls get a model when generated
(sheet plus mist puffs). Gates get a model when 75 m away.

## Camera

On the path, not on a straight line: `path.at(s - back)` plus a fraction of the hero's offset, `high` above the
higher of the two water levels, looking at `path.at(s + 3.2)`. Landscape back 1.05 m and up 0.5 m; portrait back
1.45 m and up 0.75 m. Smooth with `lerp(dt * 5)`. A gentle dolly zoom with speed. Focus distance = camera to hero.

## Weather per stretch

`LOOKS` holds fog, mist, sun direction and colour, hemisphere, environment intensity, sky gain, rain, exposure, lamp
glow, saturation and shadow tint; blend over the last 70 m of a stretch. Announce the stretch with a big title.
