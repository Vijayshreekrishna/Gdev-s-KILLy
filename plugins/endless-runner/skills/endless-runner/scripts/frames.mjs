#!/usr/bin/env node
// Grab evenly spaced still frames from reference videos (mp4/webm), using a headless browser instead of ffmpeg,
// so you can look at what a reference really looks like before matching it.
// Usage: node frames.mjs <video files...> [--out frames] [--n 8] [--size 960x540] [--dir <folder with playwright-core>]
// Download a post's video first (for X posts, api.fxtwitter.com/<user>/status/<id> lists the mp4 URLs; fetch with curl).
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, statSync, createReadStream } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf(n); return i >= 0 ? A.splice(i, 2)[1] : d; };
const out = path.resolve(opt('--out', 'frames')), n = Number(opt('--n', '8')), [W, H] = opt('--size', '960x540').split('x').map(Number), dir = opt('--dir');
const videos = A.filter((a) => !a.startsWith('--')).map((v) => path.resolve(v));
if (!videos.length) { console.error('Usage: node frames.mjs <video files...> [--out frames] [--n 8] [--size 960x540]'); process.exit(1); }
let pw; for (const base of [process.cwd(), dir && path.resolve(dir)].filter(Boolean)) { try { const m = await import(pathToFileURL(createRequire(path.join(base, 'x.js')).resolve('playwright-core')).href); pw = m.chromium ? m : m.default; break; } catch { /* next */ } }
if (!pw) { console.error('playwright-core not found. Run: npm i -D playwright-core (or pass --dir <a game folder>)'); process.exit(1); }
mkdirSync(out, { recursive: true });
// a tiny server with range requests, so the browser can seek
const server = http.createServer((q, r) => {
  const f = videos[Number(q.url.slice(1))]; if (!f || !existsSync(f)) { r.writeHead(404); return r.end(); }
  const size = statSync(f).size, range = q.headers.range, type = f.endsWith('.webm') ? 'video/webm' : 'video/mp4';
  if (range) { const [a, b] = range.replace('bytes=', '').split('-'), s = Number(a), e = b ? Number(b) : size - 1; r.writeHead(206, { 'Content-Range': `bytes ${s}-${e}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1, 'Content-Type': type }); createReadStream(f, { start: s, end: e }).pipe(r); }
  else { r.writeHead(200, { 'Content-Length': size, 'Content-Type': type }); createReadStream(f).pipe(r); }
}).listen(0);
const port = server.address().port;
let b; for (const channel of ['msedge', 'chrome']) { try { b = await pw.chromium.launch({ channel, headless: true }); break; } catch { /* next */ } }
if (!b) b = await pw.chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: W, height: H } });
for (let v = 0; v < videos.length; v++) {
  const name = path.basename(videos[v]).replace(/\.\w+$/, '');
  await p.setContent(`<body style="margin:0;background:#000"><video id=v src="http://localhost:${port}/${v}" muted style="width:${W}px;height:${H}px;object-fit:contain"></video></body>`);
  const dur = await p.evaluate(() => new Promise((ok, no) => { const el = document.getElementById('v'); if (el.readyState >= 1) return ok(el.duration); el.onloadedmetadata = () => ok(el.duration); el.onerror = () => no(new Error('cannot play this video (codec?)')); setTimeout(() => no(new Error('timeout')), 30000); }));
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => new Promise((ok) => { const el = document.getElementById('v'); el.onseeked = () => ok(); el.currentTime = t; }), (dur * (i + 0.5)) / n);
    await p.waitForTimeout(120); await p.screenshot({ path: path.join(out, `${name}-${i}.jpg`), type: 'jpeg', quality: 82 });
  }
  console.log(`${name}: ${dur.toFixed(1)} s, ${n} frames`);
}
await b.close(); server.close();
console.log(`Frames in ${out}. Make a contact sheet: node <browser-game-qa>/scripts/sheet.mjs sheet.jpg 4 480 ${path.join(out, '*.jpg')}`);
