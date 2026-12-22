#!/usr/bin/env node
// Re-saves photo textures smaller with no visible change at game viewing distance: JPEG quality 80 for colour and
// other maps, 88 with full colour detail (4:4:4) for normal maps, optionally capped to a size. Keeps a file when the
// new one would not be at least 10% smaller. Needs sharp in the project (npm i -D sharp).
// Usage: node shrink-tex.mjs <folder> [--q 80] [--nq 88] [--max 1024] [--dry]
// Normal maps and packed maps (AO/roughness/metal in separate channels) are recognised by "_nor", "normal", "nor_gl",
// "_arm" or "_orm" in the name: they keep full colour detail, since squeezing colour would mix their channels.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';

const A = process.argv.slice(2), opt = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const dir = A.find((a, i) => !a.startsWith('--') && !(A[i - 1] ?? '').startsWith('--'));
if (!dir) { console.log('usage: shrink-tex.mjs <folder> [--q 80] [--nq 88] [--max 1024] [--dry]'); process.exit(1); }
let sharp; try { sharp = createRequire(path.join(process.cwd(), 'x.js'))('sharp'); } catch { console.error('sharp not found. Run: npm i -D sharp'); process.exit(1); }
const q = Number(opt('--q', 80)), nq = Number(opt('--nq', 88)), max = Number(opt('--max', 0)), dry = A.includes('--dry');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
let before = 0, after = 0;
for (const f of walk(path.resolve(dir)).filter((f) => /\.(jpe?g|png)$/i.test(f))) {
  const src = readFileSync(f), nor = /_nor|normal|nor_gl|_arm|_orm/i.test(path.basename(f)), png = /\.png$/i.test(f);
  let img = sharp(src); if (max) img = img.resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true });
  const buf = await (png ? img.png({ compressionLevel: 9 }) : img.jpeg({ quality: nor ? nq : q, mozjpeg: true, chromaSubsampling: nor ? '4:4:4' : '4:2:0' })).toBuffer();
  before += src.length; const keep = buf.length > src.length * 0.9; after += keep ? src.length : buf.length;
  if (!keep && !dry) writeFileSync(f, buf);
  console.log(`${path.relative(process.cwd(), f).padEnd(48)} ${(src.length / 1024).toFixed(0).padStart(6)} KB -> ${keep ? 'kept' : (buf.length / 1024).toFixed(0) + ' KB'}`);
}
console.log(`\n${(before / 1e6).toFixed(2)} MB -> ${(after / 1e6).toFixed(2)} MB${dry ? ' (dry run, nothing written)' : ''}`);
