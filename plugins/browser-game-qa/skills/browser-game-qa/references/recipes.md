# Playwright recipes for games

All snippets assume `import { chromium } from 'playwright-core'` and a dev hook `window.__game` (`H` below).

## Start a dev server and a browser

```js
const s = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', '5399', '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { cwd: gameDir, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 6000));
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--mute-audio', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message));
await p.goto('http://127.0.0.1:5399/'); await p.waitForFunction('window.__game');
// ... finally { s.kill(); }
```

## Real keyboard and mouse

```js
await p.keyboard.down('ArrowUp'); await p.keyboard.press('ArrowRight'); await p.keyboard.up('ArrowUp');   // hold a modifier
await p.mouse.move(300, 400, { steps: 4 }); await p.mouse.click(300, 400, { button: 'right' });             // aim + right click
await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 8 }); await p.mouse.up(); // drag / pull back
const r = await p.evaluate('({ side: __game.g.swung.side, loft: __game.g.swung.loft })');                  // check through the hook
```
Time a press to the game: read how long until the event (`(ball.T - t) * 1000`), `waitForTimeout(left - 20)`, then press.

## Multi-touch

```js
const cdp = await c.newCDPSession(p), T = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
await T('touchStart', [{ x: 60, y: 780, id: 1 }]);                       // hold left thumb
await T('touchStart', [{ x: 60, y: 780, id: 1 }, { x: 330, y: 780, id: 2 }]); // add right thumb
await p.waitForTimeout(300); await T('touchEnd', []);
await T('touchStart', [{ x: 200, y: 500, id: 1 }]); await T('touchMove', [{ x: 270, y: 500, id: 1 }]); // joystick drag
```
`p.tap(selector)` is enough for single taps on buttons.

## In-page robot (rhythm and timing games)

```js
await p.evaluate(() => { const K = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'], held = new Map();
  window.__auto = setInterval(() => { const g = __game.g; if (!g) return;
    for (const i of g.front()) { const n = g.notes[i]; if (!n.done && n.t - g.beat < 0.03 && !held.has(n.lane)) { dispatchEvent(new KeyboardEvent('keydown', { code: K[n.lane] })); held.set(n.lane, n.t + n.len + 0.05); } }
    for (const [l, u] of held) if (g.beat >= u) { dispatchEvent(new KeyboardEvent('keyup', { code: K[l] })); held.delete(l); } }, 4); });
await p.waitForFunction('__game.state === "win"', null, { timeout: 120000 });
```
Clear the interval and its state between levels, or stale "held" keys from the last level look like a game bug.

## Frame times

```js
await p.evaluate(() => { window.__ft = []; let t0 = performance.now(); const f = (t) => { __ft.push(t - t0); t0 = t; if (__ft.length < 3000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
await p.waitForTimeout(15000);
const [med, p97] = await p.evaluate(() => { const a = __ft.slice(30).sort((x, y) => x - y); return [a[a.length >> 1], a[Math.floor(a.length * 0.97)]]; });
```

## Small checks worth automating

- vibration: `await p.addInitScript(() => { navigator.vibrate = () => { window.__v = (window.__v || 0) + 1; return true; }; })`, then read `__v`;
- full screen started after the first tap: `!!document.fullscreenElement`;
- a late key press must not skip the result card: force the result state, press Space at once, check the state is unchanged, wait 0.5 s, press again;
- arrow keys move focus in menus: read `document.activeElement.getAttribute('aria-label')` after each press.
