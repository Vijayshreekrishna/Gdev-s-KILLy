// Browser check at four sizes: real taps (walk to a spot), swipes and bag taps on phones, keys, clicks and hover on PC;
// a run played to its end, the run saved and continued after a reload, the daily stepwell and its streak, every
// screen shown alone, the HUD and panel kept off the map, letters big enough to read, and no console errors.
// Usage: node tools/shots.mjs [--url http://localhost:4205/]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const A = process.argv.slice(2), url = A.includes('--url') ? A[A.indexOf('--url') + 1] : 'http://localhost:4205/';
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio'] });
const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
const sizes = [{ n: 'desk', w: 1280, h: 720, touch: false }, { n: 'phone', w: 390, h: 844, touch: true }, { n: 'small', w: 360, h: 640, touch: true }, { n: 'land', w: 844, h: 390, touch: true }];
for (const S of sizes) {
  const ctx = await b.newContext({ viewport: { width: S.w, height: S.h }, hasTouch: S.touch, isMobile: S.touch, deviceScaleFactor: S.touch ? 2 : 1 });
  const p = await ctx.newPage(), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(url); await p.waitForFunction('window.__game && window.__game.state === "title"'); await p.waitForTimeout(1500);
  const G = (f, a) => p.evaluate(f, a);
  const screens = () => G(() => ['title', 'help', 'pause', 'over'].filter((id) => !document.getElementById(id).hidden));
  const tap = async (sel) => { if (S.touch) await p.tap(sel); else await p.click(sel); };
  const cdp = S.touch ? await ctx.newCDPSession(p) : null;
  const touchAt = async (x, y, x2 = x, y2 = y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let k = 1; k <= 4; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + ((x2 - x) * k) / 4, y: y + ((y2 - y) * k) / 4 }] }); await p.waitForTimeout(10); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const tapCell = async (x, y) => { const [cx, cy] = await G(([a, c]) => window.__game.cell(a, c), [x, y]); if (S.touch) await touchAt(cx, cy); else await p.mouse.click(cx, cy); };
  const playOut = () => G(() => { const g = window.__game; for (let k = 0; k < 9000 && !g.r.over; k++) { if (!g.act(g.bot())) g.act({ k: 'wait' }); } });

  ok((await screens()).join() === 'title', `${S.n}: title alone`); await p.screenshot({ path: `shots/${S.n}-1-title.png` });
  await tap('#bGuide'); await p.waitForTimeout(250); ok((await screens()).join() === 'help', `${S.n}: help alone`); await p.screenshot({ path: `shots/${S.n}-2-help.png` });
  await tap('#hBack'); await p.waitForTimeout(250); ok((await screens()).join() === 'title', `${S.n}: help back to title`);
  await tap('#bNew'); await p.waitForTimeout(500); ok((await G(() => window.__game.state)) === 'play', `${S.n}: run starts`);
  ok(!(await G(() => document.getElementById('tip').hidden)), `${S.n}: first tip shows`);
  // layout: the HUD and panel on screen, apart, and the player's cell clear of both
  const lay = await G(() => { const R = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }; const g = window.__game; return { top: R('top'), panel: R('panel'), me: g.cell(g.r.px, g.r.py), fs: g.fs(), cw: g.cw() }; });
  for (const [nm, e] of [['top', lay.top], ['panel', lay.panel]]) ok(e[0] >= -0.5 && e[2] <= S.w + 0.5 && e[1] >= -0.5 && e[3] <= S.h + 0.5, `${S.n}: ${nm} on screen ${e.map(Math.round)}`);
  const inside = (pt, e) => pt[0] >= e[0] && pt[0] <= e[2] && pt[1] >= e[1] && pt[1] <= e[3];
  ok(!inside(lay.me, lay.top) && !inside(lay.me, lay.panel), `${S.n}: player not under the HUD ${lay.me.map(Math.round)}`);
  ok(lay.fs >= (S.touch ? 17 : 15), `${S.n}: letters big enough (${lay.fs})`);
  await p.screenshot({ path: `shots/${S.n}-3-start.png` });
  // walk: tap the farthest seen floor tile and let the walk play out
  const goal = await G(() => { const r = window.__game.r; let best = null, bd = 0; for (let i = 0; i < r.map.length; i++) if (r.seen[i] && r.vis[i] && (r.map[i] === 1 || r.map[i] === 4)) { const x = i % 40, y = (i / 40) | 0, d = Math.max(Math.abs(x - r.px), Math.abs(y - r.py)); if (d > bd && d <= 6) { bd = d; best = [x, y]; } } return best; });
  const t0 = await G(() => window.__game.r.turn);
  if (goal) { await tapCell(goal[0], goal[1]); await p.waitForTimeout(1600); ok((await G(() => window.__game.r.turn)) > t0 + 1, `${S.n}: tap walks several steps`); }
  // one step: swipe on phones, a key on PC
  const t1 = await G(() => window.__game.r.turn), pos1 = await G(() => [window.__game.r.px, window.__game.r.py]);
  const open = await G(() => { const r = window.__game.r; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const t = r.map[(r.py + dy) * 40 + r.px + dx]; if ((t === 1 || t === 4 || t === 2) && !r.mons.some((m) => m.x === r.px + dx && m.y === r.py + dy)) return [dx, dy]; } return null; });
  if (open) {
    if (S.touch) { const [cx, cy] = await G(() => { const g = window.__game; return g.cell(g.r.px, g.r.py); }); await touchAt(cx, cy, cx + open[0] * 60, cy + open[1] * 60); }
    else { const key = { '1,0': 'ArrowRight', '-1,0': 'ArrowLeft', '0,1': 'ArrowDown', '0,-1': 'ArrowUp', '1,1': 'KeyC', '-1,-1': 'KeyQ', '1,-1': 'KeyE', '-1,1': 'KeyZ' }[open.join()]; await p.keyboard.press(key); }
    await p.waitForTimeout(150); const pos2 = await G(() => [window.__game.r.px, window.__game.r.py]);
    ok((await G(() => window.__game.r.turn)) === t1 + 1 && pos2[0] === pos1[0] + open[0] && pos2[1] === pos1[1] + open[1], `${S.n}: ${S.touch ? 'swipe' : 'key'} takes one step`);
  }
  if (!S.touch) { const [cx, cy] = await G(() => { const g = window.__game; return g.cell(g.r.px, g.r.py); }); await p.mouse.move(cx, cy); await p.waitForTimeout(200); await p.screenshot({ path: `shots/${S.n}-4-hover.png` }); await p.keyboard.press('Space'); await p.waitForTimeout(80); ok((await G(() => window.__game.r.turn)) === t1 + 2, `${S.n}: Space waits a turn`); }
  // the bag: drink the starting sherbet
  await G(() => { window.__game.r.hp = 6; window.__game.act({ k: 'wait' }); });
  const hp0 = await G(() => window.__game.r.hp);
  if (await p.$('#inv .it')) { await tap('#inv .it'); await p.waitForTimeout(150); ok((await G(() => window.__game.r.hp)) > hp0, `${S.n}: sherbet from the bag heals`); } else ok(false, `${S.n}: bag shows the sherbet`);
  await p.screenshot({ path: `shots/${S.n}-5-play.png` });
  // saved and continued after a reload
  const before = await G(() => [window.__game.r.turn, window.__game.r.depth, window.__game.r.px, window.__game.r.py]);
  await p.reload(); await p.waitForFunction('window.__game && window.__game.state === "title"'); await p.waitForTimeout(400);
  ok(!(await G(() => document.getElementById('bContinue').hidden)), `${S.n}: continue offered after reload`);
  await tap('#bContinue'); await p.waitForTimeout(300);
  ok(JSON.stringify(await G(() => [window.__game.r.turn, window.__game.r.depth, window.__game.r.px, window.__game.r.py])) === JSON.stringify(before), `${S.n}: continued run is the same`);
  // pause, leave, back
  await tap('#bPause'); await p.waitForTimeout(250); ok((await screens()).join() === 'pause', `${S.n}: pause alone`);
  await tap('#pHelp'); await p.waitForTimeout(250); ok((await screens()).join() === 'help', `${S.n}: help from pause alone`);
  await tap('#hBack'); await p.waitForTimeout(250); ok((await screens()).join() === 'pause', `${S.n}: help back to pause`);
  await tap('#pResume'); await p.waitForTimeout(200); ok((await G(() => window.__game.state)) === 'play', `${S.n}: resume`);
  // play on to the end
  await playOut(); await p.waitForFunction('window.__game.state === "over"', null, { timeout: 12000 }).catch(() => {});
  ok((await G(() => window.__game.state)) === 'over', `${S.n}: run ends`); await p.waitForTimeout(700);
  ok((await screens()).join() === 'over', `${S.n}: end card alone`); ok((await G(() => window.__game.saved.runs)) === 1 && (await G(() => window.__game.saved.best)) > 0, `${S.n}: best saved`);
  ok((await G(() => window.__game.saved.cur)) === null, `${S.n}: finished run cleared`);
  await p.screenshot({ path: `shots/${S.n}-6-over.png` });
  await tap('#oMenu'); await p.waitForTimeout(250); ok((await screens()).join() === 'title', `${S.n}: end card to title`);
  ok(await G(() => document.getElementById('bContinue').hidden), `${S.n}: no continue after the run ended`);
  // the daily stepwell
  await tap('#bDaily'); await p.waitForTimeout(400); ok((await G(() => window.__game.mode)) === 'daily' && !(await G(() => window.__game.practice)), `${S.n}: daily starts`);
  const seed = await G(() => window.__game.r.seed);
  await playOut(); await p.waitForFunction('window.__game.state === "over"', null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(700);
  ok((await G(() => window.__game.saved.daily.streak)) === 1, `${S.n}: streak started`); await p.screenshot({ path: `shots/${S.n}-7-daily.png` });
  await tap('#oMenu'); await p.waitForTimeout(250); ok((await G(() => document.getElementById('dLine').textContent)).includes('done'), `${S.n}: daily marked done`);
  await tap('#bDaily'); await p.waitForTimeout(300); ok((await G(() => window.__game.practice)) && (await G(() => window.__game.r.seed)) === seed, `${S.n}: second daily is practice on the same stepwell`);
  ok(errs.length === 0, `${S.n}: console errors: ${errs.join(' | ')}`);
  await ctx.close();
}
await b.close();
console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'all checks passed');
