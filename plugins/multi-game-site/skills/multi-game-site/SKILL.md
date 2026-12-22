---
name: multi-game-site
description: Host many separate web games (or small web apps) from one repository as one website with a home page, so every game has its own folder and URL and new games appear automatically. Use this when someone deploys a repo with several games to Netlify (or any static host) and links break, asks how to put all their games on one site, wants a games home page or portal, or adds a new game folder and wants it live, even if they don't say "monorepo".
---

# Many games, one website

Each game is its own project (own `package.json`, own Vite build). The root of the repo has a small build script that
finds every game folder, builds it, copies its `dist/` into `site/<folder>/`, and writes a home page with a card per
game. Deploying the repo root then serves `https://site/` (home) and `https://site/<folder>/` (each game).

Why this layout: one deploy, independent games (a broken game doesn't block the others), no shared bundler config,
and a new game needs zero changes to the build.

## Set it up

Copy these from `assets/` to the repo root (adjust the title and colours in `hub/index.html`):

| File | What it does |
|---|---|
| `build.mjs` | Finds folders with both `package.json` and `index.html`, runs `npm ci` if needed, `npm run build`, copies `dist` to `site/<folder>/`, adds an "All games" link to the game's title screen (`<main id="title">` or `id="menu"`), builds the home page cards |
| `hub/index.html` | Home page template: `<!-- games -->` and `<!-- count -->` are replaced |
| `netlify.toml` | Build command `npm run build`, publish `site`, Node version, redirects for renamed games |
| `package.json` | Root package with `"build": "node build.mjs"` |

Add `site` and `dist` to `.gitignore`.

## Each game must

- build into its own `dist/` with `npm run build`;
- use relative paths: `base: './'` in `vite.config.ts` (absolute `/assets/...` paths are what break when games share a site);
- have `public/manifest.webmanifest` (`name`, `description`, `theme_color` feed the home card) and `public/cover.jpg`
  (800×450 screenshot) or `public/icon-512.png` for the card picture;
- link the manifest and icons relatively in `index.html` (Vite rewrites `/manifest.webmanifest` correctly with `base: './'`).

## Deploy

- **Netlify:** connect the repo; it reads `netlify.toml`. Every push rebuilds everything.
- **Other hosts:** run `npm run build` and upload `site/`.
- Check locally before pushing: `npm run build`, then serve `site/` with any static server and open the home page and
  each game, including the URL without a trailing slash. Look for 404s in the network log.

## Adding or renaming a game

- New game: create the folder (the pixi-game-builder skill makes one from a template), push. Nothing else changes.
- Renamed folder: add a redirect in `netlify.toml` from the old path to the new one so shared links keep working, and
  keep reading the old save key in the game if its storage key changed.

## Troubleshooting

| Symptom | Cause |
|---|---|
| Game loads a blank page under `/<folder>/` | Absolute asset paths: set `base: './'` |
| Build fails on the host but not locally | Missing `devDependencies` install: the build runs `npm ci --include=dev`; also check `NODE_VERSION` |
| Game missing from the home page | Folder lacks `package.json` or `index.html`, or starts with a dot |
| "All games" link missing | The title screen element isn't `<main id="title">`/`<main id="menu">` |
