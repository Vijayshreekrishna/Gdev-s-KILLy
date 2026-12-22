---
name: browser-game-qa
description: Check a web game or interactive web app in a real (headless) browser on a desktop and six phone and tablet sizes, with real touch, keyboard and mouse input, and report what is broken - screens that don't fit, overlapping buttons, popups stacked on each other, Back buttons that go to the wrong place, controls that don't respond, console errors - with screenshots. Use this before saying a game is done, whenever someone asks "does it work on phones?", reports layout or overlap problems, or wants a game's icons and cover screenshot made, even if they only say "check it" or "test it on mobile".
---

# Checking a game on PC and phones

Unit tests prove the rules; they say nothing about whether a thumb can reach the jump button on a 360-pixel phone, or
whether a popup sits on top of the level list. This skill drives the game in Edge or Chrome (headless, via
playwright-core) the way a person would and reports problems in plain words, plus screenshots to look at.

## Quick check (games built with the pixi-game-builder template)

```bash
npm i -D playwright-core          # once, in the game folder
node ${CLAUDE_PLUGIN_ROOT}/skills/browser-game-qa/scripts/qa.mjs --dir . --out qa-shots [--icons] [--cover]
```

It starts the game's dev server, then on a 1280×720 desktop and on 360×640, 390×844, 667×375, 844×390, 932×430 and
820×1180 touch screens it:

- checks the title card and level list fit (no sideways scrolling, nothing off screen);
- opens the level list (Enter on desktop, tap on phones) and checks only one screen is visible;
- presses Back and checks the title comes back;
- starts the first level and checks the HUD items don't overlap;
- on touch sizes, flags buttons smaller than 36px and arrow pads that can still be pressed while a card is open;
- on touch sizes, checks what the player has to read: HUD text over 20px or any text under 11px, more than 30 words
  on screen during play (80 on the title). Numbers meant to be big (a score, a countdown) opt out with `data-qa-big`.
  Text drawn inside a canvas is not seen: look at the screenshots for that;
- opens pause and info and checks they fit and stand alone;
- records console errors and saves a screenshot of every step.

`--icons` saves `public/icon-192.png` and `icon-512.png` from the game's `icon()` function; `--cover` saves an
800×450 `public/cover.jpg` for the home page. The exit code is non-zero when anything failed.

It expects the template's conventions: screens `#title #map #pause #info #win`, buttons `#play #mapBack #bPause
#resume #bInfo #iClose`, levels as `.lvl` buttons, and a dev-only hook `window.__game` with `state`, `busy` and
`saved`. Games without a level list (endless games, as in `endless-runner`) are fine: when there is no `#map`,
Play must start the game directly and no menu may stay visible. WebGL and three.js games work in headless Edge. Pass `--hook` if the hook has another name. For other games, copy `qa.mjs` and change the selectors and
flow; the structure stays the same.

**Always look at the screenshots.** The script catches geometry, but not ugliness: half-drawn transitions, unreadable
text, a character hidden under a button, art cut off. Make a contact sheet to see many at once:

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/browser-game-qa/scripts/sheet.mjs sheet.jpg 3 600 qa-shots/*.jpg    # output, columns, column width, images
```

## Going further: play it for real

Layout checks are not enough for controls, and passing them does not mean the game feels right on a phone: play it
at a phone size and look. Write a short playwright script per game that plays with real input and
checks the game state through the hook. `references/recipes.md` has working snippets for:

- real keyboard and mouse input (hold keys, click, right click, drag) and checking the result through the hook;
- multi-touch through the Chrome DevTools protocol (`Input.dispatchTouchEvent`), for two-thumb controls and joysticks;
- an in-page "robot" that presses keys on time (for rhythm and timing games) to play a whole level;
- measuring frame times while a robot plays (median and 97th percentile);
- checking that a late key press doesn't skip a result card, that vibration is called, that full screen starts.

## Reading the results and fixing

| Report | Usual fix |
|---|---|
| content wider than its box / page scrolls sideways | long words or a wide font in a grid cell: smaller font at ≤ 420 px, `overflow-wrap: anywhere`, `minmax(0, 1fr)` columns |
| off screen vertically on a card | let the card scroll (`max-height: calc(100dvh - 24px); overflow: auto`) or use two columns when `max-height: 520px` |
| more than one screen visible | show one screen at a time; hide the list when a shop or garage opens |
| Back shows the level list | Back should rebuild the title and `show('title')` |
| Buttons too small to tap | give them at least 36-40px height on touch (`.touch .btn { min-height: 40px }`) |
| Pads pressable behind a card | hide the pads whenever the state is not `play` (for example a `.still` class on the HUD) |
| HUD items overlap | move items for `max-width: 700px` (portrait) and `max-height: 520px` (sideways) |
| HUD text over 20px | 11-16px on phones; set `html { text-size-adjust: 100%; -webkit-text-size-adjust: 100% }` so phones don't enlarge it; big score digits get `data-qa-big` |
| text under 11px | raise it to 11px or drop it; if it doesn't fit, it is too much text |
| too many words during play | replace sentences with icons, arrows, colour and 1-3 word labels; first tasks one short line at a time; rules go in the info card |
| banner runs off a phone | `width: max-content; max-width: calc(100vw - 32px)` instead of `white-space: nowrap` |

## Gotchas

- If the user already runs `npm run dev`, Vite refuses a second server for the same folder: the script passes
  `--bypass-lock`. Never kill the user's own server.
- Low-memory machines start several dev servers slowly: start them one at a time or wait longer.
- Screenshots taken right after a click can catch a screen-change animation: wait about 0.5 s.
- Headless browsers grant full screen and vibration silently; that proves the code path, not a real phone. Say so.

Report back in plain words: what was checked, on which sizes, what failed and was fixed, and what was not tested
(for example, a real phone's speed, sound and vibration).
