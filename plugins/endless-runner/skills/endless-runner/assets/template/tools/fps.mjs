// Frame times while the robot sails, on a desktop and a phone-sized screen: node tools/fps.mjs http://localhost:5192/
import { createRequire } from 'node:module'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const req = createRequire(path.join(process.cwd(), 'x.js')); const m = await import(pathToFileURL(req.resolve('playwright-core')).href), pw = m.chromium ? m : m.default;
const b = await pw.chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const [w, h, touch] of [[1280, 720, false], [390, 844, true]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2.5 : 1 });
  const p = await c.newPage(); await p.goto(process.argv[2]); await p.waitForFunction('window.__game && window.__game.state === "title"'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const G = window.__game; G.saved.lesson = true; G.saved.tips = { fork: 1, chute: 1, curtain: 1 }; G.start(); });
  await p.waitForFunction('window.__game.state === "play" && !window.__game.busy'); await p.waitForTimeout(1500);
  for (const at of [0, 1000, 1900]) {
    if (at) await p.evaluate((x) => { window.__game.g.s = x; }, at); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => new Promise((ok) => { const t = []; let last = performance.now(); const f = (n) => { t.push(n - last); last = n; if (t.length < 120) requestAnimationFrame(f); else { t.sort((a, b) => a - b); ok([t[60], t[116]]); } }; requestAnimationFrame(f); }));
    const pr = await p.evaluate(() => window.__game.world.renderer.getPixelRatio());
    console.log(`${w}x${h}${touch ? ' touch' : ''} land at ${at} m: median ${r[0].toFixed(1)} ms, 97th ${r[1].toFixed(1)} ms, pixel ratio ${pr}`);
  }
  await c.close();
}
await b.close();
