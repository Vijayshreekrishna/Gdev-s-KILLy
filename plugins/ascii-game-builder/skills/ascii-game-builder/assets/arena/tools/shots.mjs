// Browser check of Akshar Toofan at four sizes with real clicks, keys, taps and swipes, and screenshots.
// Checks: the title fits; the lesson runs step by step from real input; keys and swipes dash the right way; the HUD
// and the arena do not overlap; pause, help and game over open one at a time; the daily storm counts one try; no
// console errors.
// Usage: node tools/shots.mjs [--url http://localhost:4207/] [--out shots]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf(n); return i >= 0 ? A[i + 1] : d; };
const url = opt('--url', 'http://localhost:4207/'), out = path.resolve(opt('--out', 'shots'));
mkdirSync(out, { recursive: true });
const SIZES = [{ w: 1280, h: 720, touch: false }, { w: 390, h: 844, touch: true }, { w: 844, h: 390, touch: true }, { w: 768, h: 1024, touch: true }];
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio'] });
let fails = 0; const bad = (m) => { fails++; console.log('  FAIL ' + m); }, ok = (m) => console.log('  ok   ' + m);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

for (const sz of SIZES) {
  const tag = `${sz.w}x${sz.h}`; console.log(`\n${tag}${sz.touch ? ' touch' : ''}`);
  const ctx = await b.newContext({ viewport: { width: sz.w, height: sz.h }, hasTouch: sz.touch, isMobile: sz.touch, deviceScaleFactor: sz.touch ? 2 : 1 });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  const cdp = sz.touch ? await ctx.newCDPSession(p) : null;
  const touch = async (pts) => { for (const [type, x, y] of pts) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }); await wait(16); } };
  const swipe = async (x0, y0, x1, y1, n = 6) => { const pts = [['touchStart', x0, y0]]; for (let i = 1; i <= n; i++) pts.push(['touchMove', x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]); pts.push(['touchEnd', x1, y1]); await touch(pts); };
  const G = (f, a) => p.evaluate(f, a);
  /** screen position of a world point */
  const scr = (x, y) => G(([x, y]) => { const P = window.__game.painter; return [P.sx(x), P.sy(y)]; }, [x, y]);
  /** dash toward a world point with a real click or tap */
  const dashAt = async (x, y) => { const [sx, sy] = await scr(x, y); if (sz.touch) await touch([['touchStart', sx, sy], ['touchEnd', sx, sy]]); else await p.mouse.click(sx, sy); };
  const press = async (sel) => { await p.locator(sel).scrollIntoViewIfNeeded(); const box = await p.locator(sel).boundingBox(); if (!box) throw new Error('no ' + sel); const x = box.x + box.width / 2, y = box.y + box.height / 2; if (sz.touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
  const visible = () => G(() => ['title', 'help', 'pause', 'over'].filter((id) => !document.getElementById(id).hidden));
  const fits = (sel) => G((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }, sel);

  await p.goto(url); await p.waitForFunction('window.__game && window.__game.state === "title"'); await wait(1500);
  await p.screenshot({ path: path.join(out, `title-${tag}.png`) });
  (await fits('#title .card')) ? ok('title card fits') : bad('title card does not fit');
  (await G(() => { const h = document.getElementById('logo'); return h.scrollWidth <= h.clientWidth + 1; })) ? ok('title text fits its card') : bad('title text overflows');
  (await visible()).join() === 'title' ? ok('only the title shows') : bad('screens: ' + (await visible()));

  // the lesson, by real input
  await press('#bPlay'); await wait(200);
  const L = () => G(() => window.__game.r.lesson);
  (await G(() => window.__game.r.phase === 'lesson' && !document.getElementById('tip').hidden)) ? ok('lesson starts with a tip') : bad('no lesson tip');
  await p.screenshot({ path: path.join(out, `lesson-${tag}.png`) });
  const x0 = await G(() => window.__game.r.p.x);
  if (sz.touch) { const [sx, sy] = await scr(15, 15); await swipe(sx, sy, sx + 80, sy); } else await p.keyboard.press('ArrowRight');
  await wait(400); const x1 = await G(() => window.__game.r.p.x);
  x1 > x0 + 5 ? ok(`${sz.touch ? 'swipe' : 'arrow key'} dashes right (${x0.toFixed(1)} -> ${x1.toFixed(1)})`) : bad(`no dash right (${x0} -> ${x1})`);
  (await L()) === 1 ? ok('lesson step 2: one o to break') : bad('lesson did not move on after the first dash');
  await wait(800); let o = await G(() => window.__game.r.foes.find((f) => f.born <= 0)); if (o) await dashAt(o.x, o.y); await wait(500);
  (await L()) === 2 ? ok('lesson step 3: three in a row') : bad('breaking the o did not move the lesson on');
  await wait(900);
  for (let i = 0; i < 6 && (await L()) === 2; i++) { // aim at the far end of the row so one dash takes all three
    const t = await G(() => { const r = window.__game.r, fs = r.foes.filter((f) => f.born <= 0 && f.k !== 'p'); if (!fs.length) return null; fs.sort((a, b) => Math.hypot(b.x - r.p.x, b.y - r.p.y) - Math.hypot(a.x - r.p.x, a.y - r.p.y)); return fs[0]; });
    if (t) await dashAt(t.x, t.y); await wait(700);
  }
  (await L()) === 3 ? ok('lesson step 4: moving letters') : bad('row of three not broken');
  await G(() => { const g = window.__game; g.driver = g.bot(1, 2); }); await p.waitForFunction('window.__game.r.lesson === 4', null, { timeout: 20000 }).catch(() => {});
  (await G(() => window.__game.saved.lesson)) ? ok('lesson done and saved') : bad('lesson not finished');
  await p.waitForFunction('window.__game.r.wave >= 1', null, { timeout: 5000 }).catch(() => {}); await G(() => { window.__game.driver = null; });
  await wait(300); (await G(() => window.__game.r.wave)) >= 1 ? ok('the storm begins: wave 1') : bad('no wave after the lesson');

  // keys: two together make a diagonal (PC); tap dashes toward the spot (touch)
  await wait(1300);
  if (!sz.touch) {
    await G(() => { const r = window.__game.r; r.p.x = 15; r.p.y = 15; r.p.inv = 9; });
    await p.keyboard.down('ArrowUp'); await p.keyboard.down('ArrowLeft'); await wait(30); await p.keyboard.up('ArrowUp'); await p.keyboard.up('ArrowLeft'); await wait(350);
    const q = await G(() => [window.__game.r.p.x, window.__game.r.p.y]); q[0] < 13 && q[1] < 13 ? ok(`up + left dashes diagonally (${q.map((v) => v.toFixed(1))})`) : bad(`diagonal failed: ${q}`);
    await p.mouse.move(...(await scr(25, 15))); await wait(80); await G(() => { const r = window.__game.r; r.p.x = 15; r.p.y = 15; r.p.charges = r.p.max; });
    await p.keyboard.press('Space'); await wait(350); const sp = await G(() => window.__game.r.p.x); sp > 20 ? ok('Space dashes toward the cursor') : bad('Space did not dash to the cursor: ' + sp);
  } else {
    await G(() => { const r = window.__game.r; r.p.x = 15; r.p.y = 15; r.p.inv = 9; r.p.charges = r.p.max; });
    await dashAt(15, 25); await wait(350); const q = await G(() => window.__game.r.p.y); q > 20 ? ok('tap dashes toward the spot') : bad('tap did not dash: ' + q);
  }

  // let a robot play a while, then look at the layout
  await G(() => { const g = window.__game; g.driver = g.bot(0.85, 5); });
  await p.waitForFunction('window.__game.r.wave >= 3 || window.__game.r.over', null, { timeout: 60000 }).catch(() => {});
  await p.screenshot({ path: path.join(out, `play-${tag}.png`) });
  const lay = await G(() => {
    const P = window.__game.painter, ar = { left: P.ox - P.u * 0.4, top: P.oy - P.u * 0.6, right: P.ox + P.u * 30.4, bottom: P.oy + P.u * 30.6 };
    const els = [...document.querySelectorAll('#top > *'), document.getElementById('tip'), document.getElementById('keys')].filter((e) => !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
    const R = els.map((e) => [e.id || e.className, e.getBoundingClientRect()]);
    const outs = R.filter(([, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([n]) => n);
    const onArena = R.filter(([n, r]) => n !== 'tip' && r.left < ar.right && ar.left < r.right && r.top < ar.bottom && ar.top < r.bottom && r.width > 0).map(([n]) => n);
    const over = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const [a, x] = R[i], [c, y] = R[j]; if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) over.push(a + '/' + c); }
    const fit = ar.left >= -1 && ar.top >= -1 && ar.right <= innerWidth + 1 && ar.bottom <= innerHeight + 1;
    return { outs, onArena, over, fit, unit: P.u };
  });
  lay.outs.length ? bad('HUD off screen: ' + lay.outs) : ok('HUD on screen');
  lay.over.length ? bad('HUD overlaps: ' + lay.over) : ok('HUD pieces do not overlap');
  lay.onArena.length ? bad('HUD over the arena: ' + lay.onArena) : ok(`arena clear of the HUD (unit ${lay.unit.toFixed(1)} px)`);
  lay.fit ? ok('arena fits the screen') : bad('arena does not fit');

  // pause, help (from pause), resume
  await press('#bPause'); await wait(150); let v = await visible(); v.join() === 'pause' ? ok('pause alone') : bad('pause screens: ' + v);
  const t0 = await G(() => window.__game.r.t); await wait(400); (await G(() => window.__game.r.t)) === t0 ? ok('paused game stands still') : bad('game runs while paused');
  await press('#pHelp'); await wait(150); v = await visible(); v.join() === 'help' ? ok('help alone') : bad('help screens: ' + v);
  (await fits('#help .card')) ? ok('help card fits (scrolls inside if long)') : bad('help card too big');
  await p.screenshot({ path: path.join(out, `help-${tag}.png`) });
  await press('#hBack'); await wait(150); v = await visible(); v.join() === 'pause' ? ok('Back from help returns to pause') : bad('Back went to: ' + v);
  await p.screenshot({ path: path.join(out, `pause-${tag}.png`) });
  await press('#pResume'); await wait(150); (await G(() => window.__game.state)) === 'play' ? ok('resume') : bad('resume failed');
  if (!sz.touch) { await p.keyboard.press('KeyP'); await wait(100); const a = await G(() => window.__game.state); await p.keyboard.press('KeyP'); await wait(100); const c = await G(() => window.__game.state); a === 'pause' && c === 'play' ? ok('P pauses and resumes') : bad(`P key: ${a}/${c}`); }

  // game over by touching a letter on the last heart
  await G(() => { const g = window.__game, r = g.r; g.driver = null; r.p.hp = 1; r.p.inv = 0; r.p.dash = null; r.foes.push({ id: 9999, k: 'o', x: r.p.x + 0.3, y: r.p.y, vx: 0, vy: 0, r: 0.5, hp: 1, st: 0, t: 0, born: 0, ch: 'o', still: true, ax: 0, ay: 0 }); });
  await p.waitForFunction('window.__game.state === "over"', null, { timeout: 5000 }).catch(() => {}); await wait(400);
  v = await visible(); v.join() === 'over' ? ok('game over alone') : bad('over screens: ' + v);
  (await fits('#over .card')) ? ok('result card fits') : bad('result card does not fit');
  await p.screenshot({ path: path.join(out, `over-${tag}.png`) });
  await press('#oAgain'); await wait(200); const ag = await G(() => [window.__game.state, window.__game.r.phase, window.__game.r.t < 1]);
  ag[0] === 'play' && ag[1] !== 'lesson' && ag[2] ? ok('again starts a fresh run, no lesson') : bad('again: ' + ag);
  await press('#bPause'); await wait(120); await press('#pMenu'); await wait(200);
  (await G(() => window.__game.state)) === 'title' ? ok('menu from pause') : bad('menu failed');
  const bl = await G(() => document.getElementById('bestLine').textContent); /best/.test(bl) ? ok('title shows ' + bl) : bad('best not shown: ' + bl);

  // the daily storm: one counted try, then practice
  await press('#bDaily'); await wait(250);
  const d = await G(() => [window.__game.r.mode, window.__game.r.mod, !document.getElementById('tip').hidden]);
  d[0] === 'daily' && d[1] && d[2] ? ok(`daily storm starts with its twist (${d[1]})`) : bad('daily: ' + d);
  await G(() => { const r = window.__game.r; r.p.hp = 0; r.over = true; }); await p.waitForFunction('window.__game.state === "over"', null, { timeout: 5000 }).catch(() => {});
  const ot = await G(() => document.getElementById('oText').textContent); /streak/.test(ot) ? ok('daily result shows the streak') : bad('daily text: ' + ot);
  await press('#oMenu'); await wait(200); const dl = await G(() => document.getElementById('dLine').textContent); /done/.test(dl) ? ok('daily marked done: ' + dl) : bad('daily line: ' + dl);
  await press('#bDaily'); await wait(250); (await G(() => document.getElementById('tip').textContent)).includes('practice') ? ok('second daily try is practice') : bad('second daily try not marked practice');

  errs.length ? bad('console errors:\n    ' + [...new Set(errs)].slice(0, 8).join('\n    ')) : ok('no console errors');
  await ctx.close();
}
await b.close();
console.log(fails ? `\n${fails} problem(s)` : '\nall checks passed');
process.exit(fails ? 1 : 0);
