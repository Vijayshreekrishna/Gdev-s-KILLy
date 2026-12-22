// Letter-lens frames at set distances on a phone-sized touch screen (device pixel ratio 2), each with a plain twin.
// Usage: node tools/frames.mjs [--url http://localhost:4199/] [--at 30,70,140] [--out shots/f] [--size 390x844] [--dpr 2]
import { chromium } from 'playwright-core';
const A = process.argv.slice(2), arg = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const url = arg('--url', 'http://localhost:4199/'), out = arg('--out', 'shots/f'), [w, h] = arg('--size', '390x844').split('x').map(Number), dpr = Number(arg('--dpr', '2'));
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: dpr > 1, isMobile: dpr > 1, deviceScaleFactor: dpr });
const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(url); await p.waitForFunction('window.__game && window.__game.state === "title"'); await p.waitForTimeout(1500);
await p.evaluate(() => { const G = window.__game; G.saved.lesson = true; G.saved.tips = { fork: 1, chute: 1, curtain: 1 }; G.driver = G.robot(1, 3); G.start(); });
for (const at of arg('--at', '30,70,140').split(',').map(Number)) {
  await p.waitForFunction((x) => window.__game.g.s >= x || window.__game.g.done, at, { timeout: 120000 }).catch(() => {});
  await p.screenshot({ path: `${out}-${at}.png` });
  await p.evaluate(() => { window.__game.world.lens.raw = true; }); await p.waitForTimeout(50); await p.screenshot({ path: `${out}-${at}-raw.png` }); await p.evaluate(() => { window.__game.world.lens.raw = false; });
}
console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors', await p.evaluate(() => window.__game.g.s.toFixed(0)));
await b.close();
