# Matching the look of a reference

When someone shows a video or post and says "make it look like this", the first build is usually too far off,
because a description in words loses what makes the picture work. Look at the actual frames first.

## 1. Get real frames

- For an X post, `https://api.fxtwitter.com/<user>/status/<id>` returns JSON with the video URLs; download the mp4
  with `curl -L -o ref.mp4 <url>` (run each download in its own folder).
- `node ${CLAUDE_PLUGIN_ROOT}/skills/endless-runner/scripts/frames.mjs ref.mp4 --out frames --n 8 --dir <a game folder>` saves evenly spaced stills
  with headless Edge (no ffmpeg needed; `--dir` points at a folder with `playwright-core` installed).
- Lay them out with timestamps on one page and look at all of them, then put your own screenshot
  (`node tools/shots.mjs`) next to a reference frame and list the differences, biggest first.

## 2. What closed the gap before

**Stylised (a sunny ride over hills):**

| Gap | Fix |
|---|---|
| empty flat ground | banks that rise into slopes and walls far out, props in depth |
| no texture near the camera | hundreds of instanced grass tufts per chunk with wind, ferns and rocks by the edge |
| everything at one depth | haze that glows toward the sun, mist that pools low, tall trunks fading into fog |
| flat light | real shadows from one sun, hemisphere fill, environment reflections |
| "CG" clean image | bloom, a gentle fisheye dolly zoom with speed, slight grain, lifted shadows |
| loud UI | a quiet film title: small caps eyebrow, large light title, pill buttons |

**Real (a monsoon stream):** photo textures and a sky photo, water that flows and reflects the dark banks rather than
the bright sky, depth of field focused on the small hero (the macro look), raindrops on the lens. See `realism.md`.

## 3. Mistakes that each cost a screenshot round

- **Haze too thick**: fog plus mist turned the horizon into a white wall. Keep haze light near the ground.
- **Cloud billboards in the middle of the sky** look like cotton balls. Use them low, as mist.
- **Night too dark to play**: obstacles must stay readable. Raise moon and fill light, exposure, add lamps.
- **A prop that reads as something else**: check every new prop from the game camera, not only up close.
- **Shadows missing**: the shadow camera box was set but its projection never updated.

## 4. Keep it ours

Match the qualities (light, depth, motion, mood), never the content: invent the setting, the hero, the names, the
landmarks, the music and the UI wording.
