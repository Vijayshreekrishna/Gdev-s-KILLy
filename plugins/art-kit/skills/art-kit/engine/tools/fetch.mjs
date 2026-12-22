#!/usr/bin/env node
// Downloads the free CC0 textures and models from Poly Haven that recipes build with, into <home>/public/assets/
// (served to the studio as /assets/...). The list is engine/assets.json plus any extra ids in <home>/assets.json:
// { textures: [...ids], models: [...ids] }. Safe to run again: it skips what it has. Writes CREDITS.md.
// Usage: node <home>/engine/tools/fetch.mjs [--res 1k]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const engine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), home = path.resolve(engine, '..');
const res = process.argv.includes('--res') ? process.argv[process.argv.indexOf('--res') + 1] : '1k';
const OUT = path.join(home, 'public', 'assets'), lists = [path.join(engine, 'assets.json'), path.join(home, 'assets.json')].filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const list = { textures: [...new Set(lists.flatMap((l) => l.textures ?? []))], models: [...new Set(lists.flatMap((l) => l.models ?? []))] };
const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': 'art-kit-fetch' } }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
async function save(url, file) { if (existsSync(file)) return 0; mkdirSync(path.dirname(file), { recursive: true }); const b = Buffer.from(await (await get(url)).arrayBuffer()); writeFileSync(file, b); return b.length; }
let total = 0;
for (const id of list.textures) {
  if (['diff', 'nor', 'rough'].every((k) => existsSync(path.join(OUT, 'tex', id, `${k}.jpg`)))) { process.stdout.write('·'); continue; }
  const f = await (await get(`https://api.polyhaven.com/files/${id}`)).json();
  for (const [k, short] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']]) if (f[k]) total += await save(f[k][res].jpg.url, path.join(OUT, 'tex', id, `${short}.jpg`));
  process.stdout.write('.');
}
for (const id of list.models) {
  const dir = path.join(OUT, 'models', id); if (existsSync(path.join(dir, `${id}.gltf`))) { process.stdout.write('·'); continue; }
  const g = (await (await get(`https://api.polyhaven.com/files/${id}`)).json()).gltf[res].gltf;
  total += await save(g.url, path.join(dir, `${id}.gltf`));
  for (const [rel, inc] of Object.entries(g.include)) total += await save(inc.url, path.join(dir, rel));
  process.stdout.write('+');
}
const all = [...list.textures, ...list.models];
mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, 'CREDITS.md'), `# Asset credits\n\nTextures and models from [Poly Haven](https://polyhaven.com), released under CC0 (public domain).\n\n${all.map((c) => `- ${c}: https://polyhaven.com/a/${c}`).join('\n')}\n`);
console.log(`\nDownloaded ${(total / 1e6).toFixed(1)} MB into ${OUT}`);
