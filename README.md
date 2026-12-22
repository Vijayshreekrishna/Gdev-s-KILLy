# game-dev-skills

Claude Code skills for making browser games: build them, make them look good, test them on phones, balance the
levels, keep players coming back, and put many games on one website. Each skill is its own plugin, so you install
only the ones you want.

## Quick start

Inside Claude Code, in any project:

```
/plugin marketplace add Vijayshreekrishna/Gdev-s-KILLy
/plugin install art-kit@game-dev-skills
/plugin install pixi-game-builder@game-dev-skills
```

Then ask in plain words, for example *"make this game look less flat"* or *"check it on phones"*.
The repository is private, so sign in to GitHub on the machine first (`gh auth login`, then `gh auth setup-git`).

**[Read the full guide](docs/GUIDE.md)**: requirements, installing all ten, sharing with a team, what to ask each
skill, every command, updating, troubleshooting and how to change the skills.

| Plugin | What it does |
|---|---|
| `pixi-game-builder` | A complete original 2D game in PixiJS + TypeScript from a one-line idea: rules engine, robot player, worlds and levels, first-task tutorials, stars, sound made in code, phone and PC controls. Includes a starter template. |
| `art-kit` | Makes a plain 2D game look polished: builds props, people, vehicles, food and floors in 3D (with free CC0 Poly Haven textures and models), renders them once into lit, shaded sprites with a foot point and scale, and gives the game a loader. Works in any 2D engine. |
| `three-polish` | Makes a 3D (three.js or any WebGL) game look real and run on phones: fixes colour, light, materials and post effects in the right order with free CC0 Poly Haven assets, and measures frame time, draw calls, triangles, textures and download on desktop and phone sizes. |
| `browser-game-qa` | Plays the game in a headless browser at desktop and six phone/tablet sizes with real touch, keys and mouse; reports overlaps, stuck controls, console errors, with screenshots. Also makes icons and a cover picture. |
| `game-balance-robots` | Robot players with adjustable skill, and a planner for puzzles, that prove every level can be won and set difficulty from measured win rates. |
| `game-progression` | Plans the difficulty curve and the hooks (daily challenge, streaks, unlocks), then checks the measured curve level by level. |
| `endless-runner` | An endless 3D game in three.js (run, ride, drive, glide) for phones and PC, in a photo-real or stylised look, with steering or lanes. |
| `ascii-game-builder` | A game drawn in characters, turn-based grid or real-time arena, with 7 looks and 7 music packs that can be swapped in one line. |
| `multi-game-site` | Hosts many games from one repository as one website with a home page, one folder and URL per game. |
| `session-cost-report` | Counts the API requests, tokens and dollars a piece of Claude Code work used. |

## Install

This repository is a Claude Code plugin marketplace. It is private, so Claude Code uses your own git sign-in to read
it. Sign in to GitHub once on each machine:

```bash
gh auth login
gh auth setup-git
```

Then, inside Claude Code:

```
/plugin marketplace add Vijayshreekrishna/Gdev-s-KILLy
/plugin install art-kit@game-dev-skills
/plugin install pixi-game-builder@game-dev-skills
```

Or from a terminal: `claude plugin marketplace add Vijayshreekrishna/Gdev-s-KILLy` and
`claude plugin install <plugin>@game-dev-skills` (add `--scope project` to share it with a project through its
`.claude/settings.json`). `/plugin` with no arguments lists everything and lets you turn plugins on and off.

Get updates with `/plugin marketplace update game-dev-skills`. Each push to this repository is a new version.

Use a skill by asking for what it does ("make this game look less flat", "check it on phones") or by name:
`/art-kit:art-kit`.

## Art kit: first run

The art kit needs Node 20+ and Microsoft Edge or Google Chrome (or Playwright's Chromium). The first time, it sets
itself up in the plugin's data folder: it installs three.js, Vite and playwright-core there and downloads about
110 MB of CC0 textures and models from Poly Haven. Later runs take a few seconds. Recipes and baked pictures stay in
your own game's folder.

## Working on the skills

```
.claude-plugin/marketplace.json     the list of plugins
plugins/<name>/.claude-plugin/plugin.json
plugins/<name>/skills/<name>/SKILL.md   the instructions Claude reads
plugins/<name>/skills/<name>/...        scripts, templates, references
```

To try a change before pushing, add this folder as a local marketplace:
`claude plugin marketplace add ./ --scope local`, then install from it. Check the files with
`claude plugin validate .` (and on each plugin folder). Leave `version` out of `plugin.json` so every commit counts
as a new version.
