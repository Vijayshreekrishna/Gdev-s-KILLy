#!/usr/bin/env node
// Checks a folder of baked art: art.json against the files, total size, the biggest pictures, oversized ones, ppm that
// differs inside a family of names (wall0, wall1 ...), and the credits file. Exit code 1 if something is wrong.
// Usage: node scripts/check-art.mjs <art folder> [--budget 2] [--max-side 2048]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const A = process.argv.slice(2), opt = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const arg = A.find((a, i) => !a.startsWith('--') && !(A[i - 1] ?? '').startsWith('--'));
if (!arg) { console.log('usage: check-art.mjs <art folder> [--budget MB] [--max-side px]'); process.exit(1); }
const dir = path.resolve(arg), budget = Number(opt('--budget', 2)), maxSide = Number(opt('--max-side', 2048));
if (!existsSync(path.join(dir, 'art.json'))) { console.log(`No art.json in ${dir}: bake first.`); process.exit(1); }
const meta = JSON.parse(readFileSync(path.join(dir, 'art.json'), 'utf8')), files = readdirSync(dir).filter((f) => /\.(webp|png)$/.test(f));
const bad = [], warn = [], size = (f) => statSync(path.join(dir, f)).size, fileOf = (k) => `${k}.${meta[k].ext ?? 'webp'}`;
for (const k of Object.keys(meta)) if (!files.includes(fileOf(k))) bad.push(`${k} is in art.json but has no file`);
const known = new Set(Object.keys(meta).map(fileOf)); for (const f of files) if (!known.has(f)) warn.push(`${f} is not in art.json (an old bake? the game will not load it)`);
for (const [k, m] of Object.entries(meta)) { if (Math.max(m.w, m.h) > maxSide) warn.push(`${k} is ${m.w}x${m.h}: larger than ${maxSide} px, lower its ppm`); if (m.w <= 4 || m.h <= 4) bad.push(`${k} is ${m.w}x${m.h}: empty?`); }
const fam = {}; for (const [k, m] of Object.entries(meta)) { const f = k.replace(/(_[0-9a-f]{6}|_?\d+)+$/i, ''); (fam[f] ??= new Set()).add(m.ppm); }
for (const [f, s] of Object.entries(fam)) if (s.size > 1) warn.push(`${f}*: ppm differs (${[...s].join(', ')}), sizes will not match`);
if (!existsSync(path.join(dir, 'CREDITS.md'))) warn.push('no CREDITS.md next to the art (the bake copies it once the downloads exist)');
const used = files.filter((f) => known.has(f)), total = used.reduce((a, f) => a + size(f), 0) / 1e6, top = used.map((f) => [f, size(f)]).sort((a, b) => b[1] - a[1]).slice(0, 5);
if (total > budget) warn.push(`total ${total.toFixed(2)} MB is over the ${budget} MB budget`);
console.log(`${path.basename(dir)}: ${Object.keys(meta).length} sprites, ${total.toFixed(2)} MB`);
console.log('largest: ' + top.map(([f, b]) => `${f} ${(b / 1024).toFixed(0)} KB`).join(', '));
for (const w of warn) console.log('warning: ' + w); for (const b of bad) console.log('PROBLEM: ' + b);
if (!warn.length && !bad.length) console.log('ok');
process.exit(bad.length ? 1 : 0);
