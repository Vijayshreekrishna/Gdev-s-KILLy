// Screenshots of My Journey sailed by its robot at real speed.
// Usage: node tools/shots.mjs --url http://localhost:5192/ --out dir [--size 1280x720] [--at 20,60] [--skip 950] [--gate fork]
//   --at    metres; with --gate, metres relative to the next gate of that kind (negative = before it)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf(n); return i >= 0 ? A[i + 1] : d; };
const debugCam = A.includes('--debugcam'), out = path.resolve(opt('--out', 'shots')), url = opt('--url', 'http://localhost:5192/'), [W, H] = opt('--size', '1280x720').split('x').map(Number), skip = Number(opt('--skip', '0')), gate = opt('--gate');
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } }), errs = [];
const shaderLines = (t) => t.split(String.fromCharCode(10)).filter((l) => l.includes('ERROR') || /^\s*(6\d|7\d|8\d):/.test(l)).join(' | ').slice(0, 2500);
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => { if (m.type() !== 'error' && m.type() !== 'warning') return; const t = m.text(); errs.push(m.type() + ': ' + (t.includes('ERROR') ? shaderLines(t) : t.slice(0, 200))); });
await p.goto(url); await p.waitForFunction('window.__game && window.__game.state === "title"', null, { timeout: 120000 }); await p.waitForTimeout(2500);
await p.screenshot({ path: path.join(out, `title-${W}x${H}.jpg`), quality: 82, type: 'jpeg' });
await p.evaluate(() => { const G = window.__game; G.saved.lesson = true; G.saved.tips = { fork: 1, chute: 1, curtain: 1 }; G.start(); });
await p.waitForFunction('window.__game.state === "play" && !window.__game.busy', null, { timeout: 10000 });
await p.evaluate(([x, dc]) => { const G = window.__game; const bot = G.robot(1, 3); G.driver = (g) => bot(g); if (x) { G.g.s = x; } G.world.debugCam = dc ? 1 : 0; }, [skip, debugCam]);
let gz = 0;
for (const spec of opt('--at', '15,45').split(',')) {
  let d = Number(spec);
  if (gate && !gz) { gz = await p.evaluate((k) => { const g = window.__game.g; g.track.fill(g.s + 600); return g.gates.find((q) => q.kind === k && q.s > g.s + 15)?.s ?? 0; }, gate); }
  if (gate) d = gz + Number(spec);
  await p.waitForFunction((x) => window.__game.g.s >= x || window.__game.g.done, d, { timeout: 180000 }).catch(() => {});
  const info = await p.evaluate(() => { const g = window.__game.g; return `at ${g.s.toFixed(1)} m, ${g.speed.toFixed(2)} m/s, soak ${g.soak.toFixed(0)}%, x ${g.x.toFixed(2)}`; });
  const file = path.join(out, `${gate ?? 'ride'}-${W}x${H}-${spec}.jpg`); await p.screenshot({ path: file, quality: 82, type: 'jpeg' }); console.log(path.basename(file), info);
}
console.log(`Console errors/warnings: ${errs.length ? '\n- ' + [...new Set(errs)].slice(0, 12).join('\n- ') : 'none'}`);
await b.close();
