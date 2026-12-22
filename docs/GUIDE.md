# Guide: using the game-dev-skills plugins

This guide covers installing the skills, what each one is for, what to ask Claude, and how to keep them up to date.
You talk to Claude Code in plain words and it picks the right skill. You never have to run the scripts yourself,
but every command is listed here in case you want to.

## Quick start

Inside Claude Code, in any project:

```
/plugin marketplace add Vijayshreekrishna/Gdev-s-KILLy
/plugin install art-kit@game-dev-skills
/plugin install pixi-game-builder@game-dev-skills
```

Then ask for something, for example *"make this game look less flat"* or *"build me a 2D puzzle game about a tea
stall"*. Start a new session (or run `/reload-plugins`) if Claude doesn't see a skill you just installed.

## Before you start

| You need | Why |
|---|---|
| Claude Code | the skills run inside it |
| Node.js 20 or newer | every skill's scripts are Node scripts |
| Microsoft Edge or Google Chrome | the browser checks and the art kit drive a headless browser (Playwright's Chromium also works: `npx playwright install chromium`) |
| GitHub sign-in on this machine | the repository is private: run `gh auth login` and `gh auth setup-git` once |

## Install

Add the marketplace once per machine, then install the plugins you want. All ten:

```
/plugin marketplace add Vijayshreekrishna/Gdev-s-KILLy
/plugin install pixi-game-builder@game-dev-skills
/plugin install art-kit@game-dev-skills
/plugin install three-polish@game-dev-skills
/plugin install browser-game-qa@game-dev-skills
/plugin install game-balance-robots@game-dev-skills
/plugin install game-progression@game-dev-skills
/plugin install endless-runner@game-dev-skills
/plugin install ascii-game-builder@game-dev-skills
/plugin install multi-game-site@game-dev-skills
/plugin install session-cost-report@game-dev-skills
```

`/plugin` with nothing after it opens a menu to browse, turn on, turn off and remove plugins.

From a terminal instead of inside Claude Code:

```bash
claude plugin marketplace add Vijayshreekrishna/Gdev-s-KILLy
claude plugin install art-kit@game-dev-skills
```

**Where it applies.** By default a plugin is on for you in every project (user scope). Add `--scope project` to
turn it on for one project and everyone who works on it, through that project's `.claude/settings.json`, or
`--scope local` for one project on your machine only.

**Sharing with a team.** Commit this to the game project's `.claude/settings.json`. Teammates are asked to install the
marketplace and plugins when they open the project (they also need access to the private repository):

```json
{
  "extraKnownMarketplaces": {
    "game-dev-skills": { "source": { "source": "github", "repo": "Vijayshreekrishna/Gdev-s-KILLy" } }
  },
  "enabledPlugins": {
    "art-kit@game-dev-skills": true,
    "browser-game-qa@game-dev-skills": true
  }
}
```

## Using a skill

Ask for the result you want; the skill is picked from what you ask. To call one by name, type
`/<plugin>:<skill>`, for example `/art-kit:art-kit` or `/browser-game-qa:browser-game-qa`, optionally followed by
what you want.

A good order for a new game:

1. **pixi-game-builder** (2D), **endless-runner** (3D) or **ascii-game-builder** (text-mode) to build it.
2. **game-balance-robots** to prove every level can be won and set the difficulty.
3. **game-progression** to shape the difficulty curve and add reasons to come back.
4. **art-kit** (2D) or **three-polish** (3D) to make it look polished.
5. **browser-game-qa** to check it on phones and desktop before calling it done.
6. **multi-game-site** to publish it next to your other games.

**session-cost-report** works at any point to tell you what a piece of work cost.

---

## The skills

### pixi-game-builder: a complete 2D game

**For:** a new 2D browser game that plays well on phones and PC, from a one-line idea.
**Ask:** *"Build a 2D game where you guide a paper boat through monsoon gutters"*, *"make a level-based puzzle
like a sliding-block game but about trains"*, *"add a new game to my games repo"*.

What you get: a working project (PixiJS v8 + TypeScript + Vite) with a pure rules engine, a robot player, worlds and
levels, first-play tutorials, stars, "Today's run" (one level a day, the same for everyone, with a streak that
forgives a missed day), sound and music made in code, keyboard + mouse + touch controls, tests (including pace) and a
README. Every game is held to the feel rules in `references/game-feel.md`: action within 3 s, a few words on
screen at a time, 11-16 px text on phones, act where the finger touches. Ideas are made original: same kind of play as a game you name, never its name, characters, art or levels.

The starter script (Claude runs it):

```bash
node <plugin>/scripts/new-game.mjs <folder> "<Title>" --tagline "One line." --port 4190 --into <parent folder>
```

Also includes an optional kit for publishing to the Jumby games portal (`assets/jumby/`).

### art-kit: polished sprites for a 2D game

**For:** a 2D game that looks plain, flat or "like a prototype". Builds props, food, furniture, people (everyday
clothes and Indian outfits, with moods and poses), vehicles, animals and textured floors and walls in 3D, renders
them once with studio light and shadow, and saves transparent pictures the game draws. The game never runs 3D, so
it stays fast on phones.
**Ask:** *"make this game look less flat"*, *"give the shop real-looking props"*, *"replace the stick figures with
proper people"*.
**Not for:** pixel art, hand-painted styles, or 3D games.

The first time it sets itself up in the plugin's data folder (installs three.js, Vite and Playwright, downloads
about 110 MB of free CC0 textures and models from Poly Haven). That takes a minute or two; later runs take seconds.
Your recipes and pictures stay in your game's folder:

```
your-game/
  art-recipes/<name>.ts   what to build and from which camera view
  public/art/             the baked pictures + art.json (size, foot point, scale)
  src/baked.ts            the loader the game uses (canvas 2D or PixiJS)
```

Commands (Claude runs them; `<plugin>` is the installed skill folder, `<data>` the plugin's data folder):

```bash
node <plugin>/scripts/setup.mjs --home <data>                      # once; quick if already done
node <plugin>/scripts/new-recipe.mjs <name> [--pixi]                # starts the recipe and the loader
node <data>/engine/tools/bake.mjs art-recipes/<name>.ts --out public/art [--only "chair|stool"] [--png]
node <plugin>/scripts/check-art.mjs public/art [--budget 2]         # size, missing files, mixed scales
```

Every bake also makes a contact sheet of all sprites; Claude looks at it before using them. Works with Phaser,
Godot, Unity and others too: load the pictures, set the pivot to `(ax / w, ay / h)` from `art.json` and scale by
`pixels per metre / ppm`.

### three-polish: a 3D game that looks real and runs on phones

**For:** a three.js (or other WebGL) game that looks flat, plastic, toy-like, washed out or too dark, or that is
slow, laggy or hot on phones.
**Ask:** *"my three.js game looks like a demo, make it look real"*, *"the lighting is flat"*, *"it lags on my
phone"*, *"better textures for the floor and walls"*.

It measures first, then fixes in order: colour and tone mapping, light from a CC0 sky photo plus one shadowed key
light, photo materials at real-world scale, small details, and light post effects, while keeping a phone budget
(pixel ratio, draw calls, triangles, texture memory, download).

```bash
node <plugin>/scripts/probe.mjs http://localhost:5173/ [--start "window.__game.start()"] --out probe-before   # any WebGL page
node <plugin>/scripts/fetch-polyhaven.mjs --search planks                                                    # find CC0 ids
node <plugin>/scripts/fetch-polyhaven.mjs --tex wood=weathered_planks --hdri qwantani_night_puresky --model crate=wooden_crate_01
node <plugin>/scripts/shrink-tex.mjs public/assets [--max 1024]                                               # about 3x smaller
```

The probe counts WebGL calls directly, so it works for Babylon, PlayCanvas and raw WebGL too. Its frame times come
from your PC's GPU; the counts are the real phone budget. Needs `npm i -D playwright-core sharp` in the game.

### browser-game-qa: does it work on phones?

**For:** checking a web game in a real headless browser on a desktop and six phone and tablet sizes, with real
touch, keys and mouse. Finds screens that don't fit, overlapping buttons, stacked popups, wrong Back buttons, dead
controls and console errors, with screenshots. It also checks what a player has to read on a phone: HUD text over
20 px or under 11 px, and more than about 30 words on screen during play. Also makes app icons and a cover picture.
**Ask:** *"check it on mobile"*, *"does this work on phones?"*, *"the buttons overlap on my phone"*, *"make icons
and a cover for the game"*.

```bash
node <plugin>/scripts/qa.mjs --dir . --out qa-shots [--icons] [--cover]
node <plugin>/scripts/sheet.mjs sheet.jpg 3 600 qa-shots/*.jpg        # screenshots side by side
```

### game-balance-robots: is every level winnable, and how hard?

**For:** level-based games of any kind. Robot players with a skill setting (reaction time, aim error), and a planner
that searches for a solution in puzzle and stealth games, prove each level can be won, show that doing nothing
loses, and measure win rates for a learner, a normal player and an expert.
**Ask:** *"level 7 feels impossible"*, *"are all my levels beatable?"*, *"set the star thresholds"*, *"the levels
all feel the same"*.

`scripts/win-table.ts` prints a win-rate table for any game that exports `play(level, seed, skill)`; with `--pace`
it also checks the time to the first action (≤ 3 s), the first reward (≤ 8 s) and the longest wait (≤ 2 s).

### game-progression: difficulty curve and reasons to come back

**For:** shaping how levels get harder (one new idea per level; teach, practise, twist, test; easier start to each
world; a breather before each finale), setting moves, lives or time from measured play, and adding hooks: good
feel second to second, "one more try" minute to minute, and daily challenges, streaks and unlocks day to day.
**Ask:** *"it gets too hard too fast"*, *"players stop after a few levels"*, *"add a daily challenge"*, *"how do I
keep players coming back?"*.

```bash
node <plugin>/scripts/curve.mjs results.json [--start 0.95] [--end 0.5] [--md curve.md]   # plots measured vs target
node <plugin>/scripts/hook-audit.mjs <game folder> [--why]                                # which hooks exist
```

### endless-runner: an endless 3D game

**For:** an endless game in three.js (run, ride, drive, glide, surf) along a curving river, road, valley, coast or
city, that runs well on phones.
**Ask:** *"make an endless game about a boat on a monsoon river"*, *"a three-lane runner through a city at night"*.

Choices made at the start: `--style real` (CC0 photo textures and sky from Poly Haven, depth of field, rain on the
lens) or `--style stylised` (all in code, works offline); `--controls steer` (free steering) or `--controls lanes`
(swipe between three lanes); optional `--lens ascii` to draw the 3D scene in letters.

```bash
node <plugin>/scripts/new-game.mjs <folder> "<Title>" --style real|stylised --controls steer|lanes [--lens ascii] --tagline "..."
```

### ascii-game-builder: a game made of characters

**For:** a text-mode or terminal-look game: a turn-based **grid** (roguelike, dungeon, puzzle, tactics) or a
real-time **arena** (arcade, survival, bullet dodge). Tiny download, works offline.
**Ask:** *"make a roguelike in ASCII"*, *"a terminal-style arcade game"*, *"same game but a frosty theme and lo-fi
music"*.

Looks: `diya`, `frost`, `holi`, `jungle`, `neon`, `phosphor`, `toofan`. Music: `bhairav-dhol`, `cave-hush`,
`chiptune`, `lofi`, `malkauns-drone`, `synthwave`, `taiko`.

```bash
node <plugin>/scripts/new-game.mjs --list
node <plugin>/scripts/new-game.mjs <folder> "<Title>" --kind grid|arena --look neon --music synthwave
node <plugin>/scripts/new-game.mjs --restyle <game folder> --look frost --music lofi     # re-theme in one line
```

### multi-game-site: many games, one website

**For:** one repository with a folder per game, published as one site with a home page and a URL per game. New
game folders appear on the home page by themselves. Set up for Netlify; works on any static host.
**Ask:** *"put all my games on one site"*, *"my links break after deploying to Netlify"*, *"add this game to the
site"*.

Includes the site builder (`assets/build.mjs`), the home page (`assets/hub/`), `netlify.toml` and `package.json`.

### session-cost-report: what did that cost?

**For:** counting the API requests, tokens and dollars a piece of work used, read from the session's own record.
**Ask:** *"how much did that cost?"*, *"tell me the cost after each job"*.

```bash
node <plugin>/scripts/cost.mjs --since "words from the request" [--until "words from a later request"] [--prices 4,5,8,0.2,20]
```

Prices are dollars per million tokens (input, 5-minute cache write, 1-hour cache write, cache read, output). On a
subscription plan the figure is what the same use would cost at list prices.

---

## Updating

Every push to the repository is a new version. To get it:

```
/plugin marketplace update game-dev-skills
```

The art kit notices a new version of its engine on the next run and copies it again; the downloaded textures and
models are kept.

## Removing

```
/plugin uninstall art-kit@game-dev-skills
/plugin marketplace remove game-dev-skills
```

## When something goes wrong

| Problem | Fix |
|---|---|
| "Repository not found" or a sign-in prompt when adding the marketplace | the repository is private: `gh auth login`, then `gh auth setup-git`, then try again |
| Claude doesn't use a skill you installed | start a new session or run `/reload-plugins`; check `/plugin` shows it turned on; or call it by name, `/art-kit:art-kit` |
| The art kit's bake says no browser was found | install Microsoft Edge or Google Chrome, or run `npx playwright install chromium` in the art kit's `engine` folder |
| "The recipe did not load" | an import is wrong: the kit is `@art-kit/...`, three.js is `three`; the error names the line |
| Missing textures or models after a bake | run the art kit setup again; it downloads only what is missing |
| The browser check times out on the title screen | the game's test hook is only on the dev server: run the check against `npm run dev`, not a built copy |

## Changing the skills

```
.claude-plugin/marketplace.json            the list of plugins
plugins/<name>/.claude-plugin/plugin.json  name, description, keywords (leave out "version")
plugins/<name>/skills/<name>/SKILL.md      what Claude reads: when to use the skill and how
plugins/<name>/skills/<name>/...           scripts, templates, references, examples
```

1. Edit the files. Inside a `SKILL.md`, refer to the skill's own files as `${CLAUDE_PLUGIN_ROOT}/skills/<name>/...`
   and to the persistent data folder as `${CLAUDE_PLUGIN_DATA}`.
2. Check: `claude plugin validate .` and `claude plugin validate plugins/<name>`. A "no version" warning is
   expected: without a version, every commit counts as an update.
3. Try it before pushing: in a scratch folder, `claude plugin marketplace add <path to this repo> --scope local`,
   then `claude plugin install <name>@game-dev-skills --scope local`. Remove both afterwards.
4. Keep the repository free of personal details (names, emails, local paths, private links).
5. Commit and push; users get it with `/plugin marketplace update game-dev-skills`.

Adding a new skill: make `plugins/<new>/.claude-plugin/plugin.json` and `plugins/<new>/skills/<new>/SKILL.md`, then
add an entry to `.claude-plugin/marketplace.json`.
