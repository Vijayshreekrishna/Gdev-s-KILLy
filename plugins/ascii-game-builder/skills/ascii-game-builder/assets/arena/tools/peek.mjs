// Quick look: the title, the lesson's first tip, then a robot game at a few moments.
// Usage: node tools/peek.mjs [--size 1280x720] [--touch] [--out shots/peek]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const A = process.argv.slice(2), arg = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const url = arg('--url', 'http://localhost:4207/'), [w, h] = arg('--size', '1280x720').split('x').map(Number), touch = A.includes('--touch'), out = arg('--out', 'shots/peek');
mkdirSync(out.replace(/\/[^/]*$/, ''), { recursive: true });
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
const p = await ctx.newPage(), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(url); await p.waitForFunction('window.__game && window.__game.state === "title"'); await p.waitForTimeout(3000);
await p.screenshot({ path: `${out}-title.png` });
await p.evaluate(() => { const G = window.__game; G.saved.lesson = true; G.saved.seen = ['x', '%', 'y', 'S', 'H', 'boss']; G.begin('run'); G.driver = G.bot(0.8, 3); });
for (const t of [6, 20]) { await p.waitForTimeout(t === 6 ? 6000 : 14000); await p.screenshot({ path: `${out}-play${t}.png` }); }
console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors', await p.evaluate(() => { const r = window.__game.r; return [r.wave, r.score, r.p.hp, r.foes.length]; }));
await b.close();
