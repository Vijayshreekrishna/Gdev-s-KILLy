#!/usr/bin/env node
// Measures a WebGL game in a real (headless) browser on a desktop and a phone-sized screen: download size, frame
// times, draw calls, triangles and texture memory per frame, pixel ratio, plus a screenshot of each. Works with any
// engine (three.js, Babylon, PlayCanvas, raw WebGL): it counts the WebGL calls themselves.
//
// Usage: node probe.mjs <url> [--start "<js to start play>"] [--ready "<js that is true when ready>"] [--wait 3000]
//                       [--frames 180] [--sizes 1280x720,390x844] [--out probe-shots] [--browser msedge|chrome]
// Example: node probe.mjs http://localhost:5173/ --start "window.__game.start()" --wait 2500
// Needs playwright-core (npm i -D playwright-core) and Edge or Chrome. Headless frame times on a PC are not a phone's:
// compare before and after, and read the counts (calls, triangles, textures) as the real budget.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const A = process.argv.slice(2), opt = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const url = A.find((a, i) => !a.startsWith('--') && !(A[i - 1] ?? '').startsWith('--'));
if (!url) { console.log('usage: probe.mjs <url> [--start js] [--ready js] [--wait ms] [--frames n] [--sizes WxH,...] [--out dir]'); process.exit(1); }
const frames = Number(opt('--frames', 180)), wait = Number(opt('--wait', 3000)), out = path.resolve(opt('--out', 'probe-shots'));
const sizes = opt('--sizes', '1280x720,390x844').split(',').map((s) => s.split('x').map(Number));
let pw; for (const base of [process.cwd(), path.dirname(fileURLToPath(import.meta.url))]) { try { const m = await import(pathToFileURL(createRequire(path.join(base, 'x.js')).resolve('playwright-core')).href); pw = m.chromium ? m : m.default; break; } catch { /* next */ } }
if (!pw) { console.error('playwright-core not found. Run: npm i -D playwright-core'); process.exit(1); }
mkdirSync(out, { recursive: true });

// counts draw calls, triangles and texture memory by wrapping the WebGL context's methods before the game starts
const HOOK = () => {
  const S = (window.__probe = { calls: 0, tris: 0, tex: 0 });
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue; const P = C.prototype;
    const wrap = (name, f) => { const o = P[name]; if (!o) return; P[name] = function (...a) { f(a); return o.apply(this, a); }; };
    const tri = (mode, n, inst = 1) => { if (mode === 4) S.tris += (n / 3) * inst; else if (mode === 5 || mode === 6) S.tris += Math.max(0, n - 2) * inst; };
    wrap('drawArrays', (a) => { S.calls++; tri(a[0], a[2]); });
    wrap('drawElements', (a) => { S.calls++; tri(a[0], a[1]); });
    wrap('drawArraysInstanced', (a) => { S.calls++; tri(a[0], a[2], a[3]); });
    wrap('drawElementsInstanced', (a) => { S.calls++; tri(a[0], a[1], a[4]); });
    wrap('drawArraysInstancedANGLE', (a) => { S.calls++; tri(a[0], a[2], a[3]); });
    wrap('drawElementsInstancedANGLE', (a) => { S.calls++; tri(a[0], a[1], a[4]); });
    // texture memory, roughly: 4 bytes a pixel, a third more with mipmaps (compressed textures are counted too high)
    wrap('texStorage2D', (a) => { S.tex += a[3] * a[4] * 4 * (a[1] > 1 ? 1.33 : 1); });
    wrap('texImage2D', (a) => { if (a[1] !== 0) return; let w = 0, h = 0; if (typeof a[3] === 'number' && typeof a[4] === 'number') { w = a[3]; h = a[4]; } else { const s = a[5]; w = s?.videoWidth || s?.naturalWidth || s?.width || 0; h = s?.videoHeight || s?.naturalHeight || s?.height || 0; } S.tex += w * h * 4; });
  }
};

let browser; for (const channel of [opt('--browser'), 'msedge', 'chrome'].filter(Boolean)) { try { browser = await pw.chromium.launch({ channel, headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* next */ } }
if (!browser) browser = await pw.chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const rows = [], errs = [];
for (const [W, H] of sizes) {
  const touch = W < H || W < 700, c = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1 });
  const p = await c.newPage(), cdp = await c.newCDPSession(p); let bytes = 0;
  await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  p.on('pageerror', (e) => errs.push(`${W}x${H}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && errs.push(`${W}x${H}: ${m.text().slice(0, 160)}`));
  await p.addInitScript(HOOK); await p.goto(url, { waitUntil: 'load' });
  if (opt('--ready')) await p.waitForFunction(opt('--ready'), null, { timeout: 120000 }); else await p.waitForSelector('canvas', { timeout: 60000 });
  await p.waitForTimeout(800); if (opt('--start')) await p.evaluate(opt('--start')); await p.waitForTimeout(wait);
  const m = await p.evaluate((n) => new Promise((ok) => {
    const S = window.__probe, dt = [], calls = [], tris = []; let last = performance.now(), c0 = S.calls, t0 = S.tris, skip = 2;
    const f = (now) => { if (skip-- <= 0) { dt.push(now - last); calls.push(S.calls - c0); tris.push(S.tris - t0); } last = now; c0 = S.calls; t0 = S.tris; if (dt.length < n) requestAnimationFrame(f); else done(); };
    const q = (a, k) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * k))]; };
    const done = () => { const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; ok({ med: q(dt, 0.5), p97: q(dt, 0.97), calls: q(calls, 0.5), tris: q(tris, 0.5), tex: S.tex / 1e6, pr: cv ? cv.width / Math.max(1, cv.clientWidth) : 0, px: cv ? `${cv.width}x${cv.height}` : '-' }); };
    requestAnimationFrame(f);
  }), frames);
  await p.screenshot({ path: path.join(out, `probe-${W}x${H}.jpg`), type: 'jpeg', quality: 80 });
  rows.push({ size: `${W}x${H}${touch ? ' touch' : ''}`, mb: bytes / 1e6, ...m }); await c.close();
}
await browser.close();

const phone = { calls: 150, tris: 400e3, tex: 150, mb: 15, pr: 2, p97: 34 }, flag = (r, k) => (r.size.includes('touch') && r[k] > phone[k] ? ' !' : '');
console.log('size             download  frame median / 97th   draw calls  triangles  textures   pixel ratio  canvas');
for (const r of rows) console.log(`${r.size.padEnd(16)} ${(r.mb.toFixed(1) + ' MB' + flag(r, 'mb')).padStart(10)}  ${(r.med.toFixed(1) + ' / ' + r.p97.toFixed(1) + ' ms' + flag(r, 'p97')).padStart(20)}  ${(String(r.calls) + flag(r, 'calls')).padStart(10)}  ${((r.tris / 1e3).toFixed(0) + 'k' + flag(r, 'tris')).padStart(9)}  ${(r.tex.toFixed(0) + ' MB' + flag(r, 'tex')).padStart(8)}  ${(r.pr.toFixed(2) + flag(r, 'pr')).padStart(11)}  ${r.px}`);
console.log(`\nPhone budget (marked !): download ≤ ${phone.mb} MB, draw calls ≤ ${phone.calls}, triangles ≤ ${phone.tris / 1e3}k a frame, textures ≤ ${phone.tex} MB, pixel ratio ≤ ${phone.pr}, 97th-percentile frame ≤ ${phone.p97} ms.`);
console.log('Frame times here come from this PC\'s GPU, not a phone: compare runs; the counts are what matter on a phone.');
console.log(`Console errors: ${errs.length ? '\n- ' + [...new Set(errs)].slice(0, 8).join('\n- ') : 'none'}`);
console.log(`Screenshots: ${out}`);
