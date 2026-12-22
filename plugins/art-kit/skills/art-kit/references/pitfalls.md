# Mistakes already made once

| Problem | Cause | Fix |
|---|---|---|
| A thing looks pasted on | shot from a different angle than the game's camera | match `view.el`/`az` to the game's projection; same az for everything |
| Sizes jump between sprites | different `ppm` for things shown together | one ppm per kind of thing; scale in the game by `pixelsPerMetre / ppm` |
| Blurry on phones | ppm too low for the drawn size | ppm about 2x the largest on-screen pixels per metre |
| Slow first load | ppm far too high, or hundreds of big files | check-art.mjs; aim for under 2 MB per game; webp quality 0.88-0.9 |
| Top view upside down or rotated | the camera's up vector straight down | studio uses "picture up = away from the viewer" at el 90; rotate the object, not the camera |
| Top views washed out | key light straight on | `exposure` about 0.55, `shadow: 0` |
| Seams where tiles meet | cropping changed the size, or a shadow spilled over | `frame` with a world box exactly one tile wide, `shadow: 0`, texture repeats that divide the tile |
| Layers (a pan and its front rim) do not line up | each was cropped on its own | give both the same `frame` |
| "empty sprite" warning | object outside the camera or invisible (scale 0, all transparent) | check `fit()` and the origin; look at the contact sheet |
| Photo textures look grey and dull small | real-world albedo is darker than cartoon colour | tint with `color`, or use `texSet(..., { color: false })` for bumps only over your own colour |
| A face or label unreadable | detail below about 4 px | bigger shapes, stronger colour contrast, a cartoon `outline()` |
| The game breaks offline or before the art loads | the game assumed sprites exist | keep the old drawing as a fallback for every key |
| Old pictures still show after a deploy | a service worker or CDN cache | bump the cache name, or add a version to the art URL |
| Bake fails on a new machine | Poly Haven files not downloaded, or no Edge/Chrome | run setup.mjs; install Edge or Chrome, or `npx playwright install chromium` in the engine |
| "The recipe did not load" | a wrong import (`../lib/...` instead of `@art-kit/lib/...`), or a TypeScript error in the recipe | fix the import; the error text names the line |
| PC slows down (low RAM) | the bake browser plus dev servers | bake one game at a time; stop dev servers you started |

The game draws pictures and never runs 3D, so a phone pays only for decoding the images once. Keep it that way: no
three.js in a 2D game just for looks.


The bake lists page errors at the end and exits with code 1 if any matter (a missing model, texture or recipe
error). Fix them before using the sprites.
