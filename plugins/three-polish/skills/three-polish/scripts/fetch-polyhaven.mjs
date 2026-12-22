#!/usr/bin/env node
// Downloads free CC0 assets from Poly Haven (polyhaven.com) for a game, saved under the ROLE each one plays so the
// game's code says "wood" or "ground", not an asset id; swapping a look is then one line here. Writes CREDITS.md.
// Skips files it already has, so it is safe to run again.
//
// Usage: node fetch-polyhaven.mjs [--tex wood=weathered_planks,ground=dirt_floor] [--maps diff,nor,rough]
//                                 [--hdri qwantani_night_puresky] [--model barrel=wine_barrel_01] [--res 1k] [--out public/assets]
//        node fetch-polyhaven.mjs --search "brick" [--type textures|hdris|models]     lists matching ids
// Textures go to <out>/tex/<role>_<map>.jpg, the sky photo to <out>/sky.hdr, models to <out>/models/<role>/.
// Maps: diff (colour, sRGB), nor (OpenGL normal), rough, ao, arm (AO/roughness/metal packed), disp.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

const A = process.argv.slice(2), opt = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const pairs = (s) => (s ? s.split(',').map((x) => x.split('=')).map(([r, id]) => [r.trim(), (id ?? r).trim()]) : []);
const out = path.resolve(opt('--out', 'public/assets')), res = opt('--res', '1k'), H = { 'User-Agent': 'game-dev-skills-fetch' };
const KEY = { diff: 'Diffuse', nor: 'nor_gl', rough: 'Rough', ao: 'AO', arm: 'arm', disp: 'Displacement' };
const get = async (u) => { const r = await fetch(u, { headers: H }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
const save = async (u, f) => { if (existsSync(f)) return 0; mkdirSync(path.dirname(f), { recursive: true }); const b = Buffer.from(await (await get(u)).arrayBuffer()); writeFileSync(f, b); process.stdout.write('.'); return b.length; };

if (A.includes('--search')) {
  const q = opt('--search').toLowerCase(), type = opt('--type', 'textures'), all = await (await get(`https://api.polyhaven.com/assets?t=${type}`)).json();
  const hits = Object.entries(all).filter(([id, a]) => (id + ' ' + a.name + ' ' + (a.tags ?? []).join(' ') + ' ' + (a.categories ?? []).join(' ')).toLowerCase().includes(q));
  for (const [id, a] of hits.slice(0, 40)) console.log(`${id.padEnd(34)} ${a.name}  [${(a.categories ?? []).join(', ')}]`);
  console.log(`${hits.length} match${hits.length === 1 ? '' : 'es'}${hits.length > 40 ? ' (first 40 shown)' : ''}. Preview: https://polyhaven.com/a/<id>`);
  process.exit(0);
}
const tex = pairs(opt('--tex')), models = pairs(opt('--model')), hdri = opt('--hdri'), maps = opt('--maps', 'diff,nor,rough').split(',');
if (!tex.length && !models.length && !hdri) { console.log('nothing to fetch: pass --tex, --hdri or --model (or --search to find ids)'); process.exit(1); }
let total = 0; const used = new Set();
for (const [role, id] of tex) {
  const f = await (await get(`https://api.polyhaven.com/files/${id}`)).json();
  for (const m of maps) { const e = f[KEY[m]]?.[res]?.jpg; if (!e) { console.log(`\n${id}: no ${m} map at ${res}`); continue; } total += await save(e.url, path.join(out, 'tex', `${role}_${m}.jpg`)); }
  used.add(id);
}
if (hdri) { const f = await (await get(`https://api.polyhaven.com/files/${hdri}`)).json(), e = f.hdri?.[res]?.hdr; if (!e) throw new Error(`${hdri}: no ${res} hdr`); total += await save(e.url, path.join(out, 'sky.hdr')); used.add(hdri); }
for (const [role, id] of models) {
  const f = await (await get(`https://api.polyhaven.com/files/${id}`)).json(), g = f.gltf?.[res]?.gltf; if (!g) { console.log(`\n${id}: no glTF at ${res}`); continue; }
  const dir = path.join(out, 'models', role); total += await save(g.url, path.join(dir, `${role}.gltf`));
  for (const [rel, inc] of Object.entries(g.include ?? {})) total += await save(inc.url, path.join(dir, rel));
  used.add(id);
}
const cf = path.join(out, 'CREDITS.md'), old = existsSync(cf) ? readFileSync(cf, 'utf8') : '# Asset credits\n\nFrom [Poly Haven](https://polyhaven.com), released under CC0 (public domain). Thank you, Poly Haven and its artists.\n\n';
const add = [...used].filter((id) => !old.includes(`/a/${id}`)).map((id) => `- ${id}: https://polyhaven.com/a/${id}\n`).join('');
mkdirSync(out, { recursive: true }); writeFileSync(cf, old + add);
console.log(`\nDownloaded ${(total / 1e6).toFixed(1)} MB into ${out} (credits in CREDITS.md)`);
