# Patterns and pitfalls

Contents: setup · fixed time step · pseudo-3D drawing · cameras · physics recipes · input · phones · menus · sound · performance

## Setup that works

- PixiJS 8, TypeScript in strict mode with `erasableSyntaxOnly` (no enums, no constructor parameter properties),
  imports with `.ts` extensions, Vite with `base: './'` so the built game runs from any sub-folder.
- Node runs `.ts` tests directly: `node --test test/*.test.ts`.
- `Application.init({ preference: 'webgl', resizeTo: window, autoDensity: true, resolution: min(devicePixelRatio, 1.5), autoStart: false })`
  and drive your own `requestAnimationFrame` loop. Lower `renderer.resolution` if frames take > 26 ms for a while.
- Fonts from `@fontsource/*` (bundled, works offline). Give each game its own display font.
- PWA: `public/manifest.webmanifest`, `public/sw.js` (network first, cache fallback), icons drawn by an `icon(n)` function.

## Fixed time step

```ts
acc += dt; while (acc >= DT) { acc -= DT; game.step(input); }
const ev = game.ev; game.ev = []; for (const e of ev) { stage.hear(e); sound.fx(e.k); }
```
Rules never read the clock or `Math.random()`; use the seeded `rng(seed)`. This is what lets robots and tests replay games.

## Pseudo-3D in a 2D engine

- **Oblique top-down** (toy town): screen x = x·S, screen y = (y·0.8 − z·0.7)·S. Paint each object once into a canvas
  texture with its top and front faces; sort sprites by the y of their front edge (`zIndex`).
- **Behind-the-player camera** (cricket batting, racing): project (x, y, z) with a yaw and a horizon line;
  `screenY = horizon + (camZ − z)·f / depth` keeps vertical lines vertical. Clip ground polygons at a near plane.
  Wrap scenery round the ground as a mesh ring with a panorama texture.
- **Things falling into a hole**: give each hole a container masked by the region above its front rim; move the
  falling sprite into it and sink it.

## Cameras

Follow with smoothing (`x += (target − x)·(1 − e^(−dt·k))`), look ahead in the direction of motion, and zoom out as the
player grows or speeds up. Portrait phones need a closer camera than landscape.

## Physics recipes that stayed stable

- **Car on hills:** chassis rigid body + two wheels on spring-dampers; ground as a height array; wheel–ground as a
  penalty spring; traction as an impulse that cancels slip, capped by grip × normal force. Sub-step at 1/240 s.
  Gaps in the road: return a very low height, *and* make the slope function safe at gap edges, or a fake wall appears.
- **Discs (carrom, pool):** friction as constant + speed-proportional deceleration, pair collisions with restitution,
  stop below a small speed, pockets as circles that swallow centres.
- **Grid stealth:** guards on paths with vision cones (angle + range + line of sight via ray steps); suspicion fills
  while seen and drains when hidden, so a brief glance is not instant failure.

## Input

- Pointer events for mouse, pen and touch; `setPointerCapture` on buttons; track several pointer ids for multi-touch.
- Keyboard: `keydown` with `e.repeat` ignored for one-shot actions; release everything on `blur`.
- Menus: arrow keys move focus to the nearest button in that direction; Enter clicks; Esc goes back.
- Test hook: in dev builds only, `window.__game = { get g() {...}, get state() {...}, saved, go, practice, app, icon }`.

## Phones

- `body.touch` class when a coarse pointer or a touch event is seen; show on-screen controls only then.
- Full screen + `navigator.wakeLock` on level start; release on menus; pause on `visibilitychange`.
- `navigator.vibrate` only on phones and only after user activation.
- Lay out for 360×640 up to tablets, upright and sideways; use `max-height: 520px` rules for sideways phones.
  Cards must scroll inside, never sideways. Long banners must wrap (`max-width: calc(100vw - 32px)`).

## Menus

Title (Play, sound toggles, how to play) → level map (worlds, practice button, levels with stars) → play
(HUD: goal, tools: info, restart, pause) → result card (stars, next, again, map). One screen at a time: when a
garage/shop opens, hide the map behind it. Wipe transitions between screens.

## Sound

One `AudioContext` created on the first tap or key. A scheduler (`setInterval` 60 ms) queues notes 0.25 s ahead.
Short effects from oscillators and filtered noise. Music and sound toggles saved. Duck the music on menus.

## Performance

Low-end PCs and phones: reuse sprites from a pool, cull off-screen objects, redraw `Graphics` only for what is
visible, cap the resolution at 1.5, and avoid per-frame allocations in hot loops.
