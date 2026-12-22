# Jumby edition kit

Puts one of our PixiJS games on jumby.games with Jumby's official SDK (v1). Used by Kaanta Rush, Gulel and Gatka.

| File | Copy to | What it does |
|---|---|---|
| `jumby.ts` | `src/jumby.ts` | the bridge: connect, cloud save sync, ready / start / pause / resume / over in the order the SDK allows, the shell's pause / resume / mute, leaderboards. Does nothing outside Jumby |
| `vite-jumby.ts` | project root | Vite plugin for the Jumby build: adds the hosted SDK script, `jumby-game-id.js` and `jumby-link.js` (the SDK start-up and lifecycle calls, kept unminified because Jumby's server check looks for `jumby.initialize(` and `jumby.ready(` by name; the CLI's own validate does not catch this) |

Steps for a game:

1. `vite.config.ts`: `defineConfig(({ mode }) => mode === 'jumby' ? { base: './', plugins: [jumbyBuild()], build: { outDir: 'dist-jumby', emptyOutDir: true } } : { base: './' })`
   and a script `"build:jumby": "tsc --noEmit && vite build --mode jumby"`.
2. In `main.ts`, after the screens and `pause()` exist:
   `if (await jumby.connect({ pause, resume, mute })) await jumby.sync('<save key>', S);` then `jumby.ready()` once the
   title shows; `jumby.start()` whenever play begins; `jumby.pause()` / `jumby.resume()` in the game's pause;
   `jumby.over()` when a run ends or the player leaves to a menu. Use `save = () => S.save()` (sync replaces S.save).
3. Skip the service worker when `import.meta.env.MODE === 'jumby'`; don't focus buttons before the first tap inside an
   iframe; `awake()` in kit.ts already skips the wake lock in an iframe.
4. `jumby.config.json` with `"build": { "command": null, "output": "dist-jumby" }` (we build ourselves; the SDK isn't on
   npm yet), `"entry": "dist-jumby/index.html"`, a square cover in `assets.cover`, and any leaderboards.
5. `npm run build:jumby && jumby validate --strict`, then `jumby dev` (Jumby's playtest stage on :4173) and
   `node tools/jumby-check.mjs`, then `jumby publish`.

The Jumby CLI is not on npm: `git clone https://github.com/Jumby-Games/jumby-cli && cd jumby-cli && npm ci && npm run build && npm link`.
Notes from testing: the SDK passes the game's own pause / resume reports back to its listeners (the bridge ignores
those echoes), and the local playtest stage keeps cloud saves in memory only, so they vanish on a page reload.

Private test links (14 days) come only from Jumby's MCP server: a small MCP client script (tools `validate_game`, then `playtest_game`) uploads a
finished build from disk after one sign-in in the browser. Phone checks of the live link with a simulated 2x phone need
`--disable-site-isolation-trials --disable-features=IsolateOrigins,site-per-process,IsolateSandboxedIframes`, or the game sees
a half-size frame.
