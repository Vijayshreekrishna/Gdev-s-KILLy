#!/usr/bin/env node
// Downloads the free (CC0) textures, models and sky photo this game uses from Poly Haven into public/assets, at 1k,
// saved under the ROLE each one plays in the code (bed, mud, ground, earth, stone, bark; bankRock, obstacle, plant,
// log, stump), so a new game only changes this table. Models are simplified with gltf-transform into one .glb each.
// Writes public/assets/CREDITS.md. Safe to run again (skips files it has). Usage: node tools/fetch-assets.mjs [--res 1k]
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const res = process.argv.includes('--res') ? process.argv[process.argv.indexOf('--res') + 1] : '1k';
const OUT = path.resolve('public/assets');
/* ROLES-START */
const TEXTURES = { bed: 'ganges_river_pebbles', mud: 'mud_forest', ground: 'leafy_grass', earth: 'red_laterite_soil_stones', stone: 'mossy_rock', bark: 'bark_brown_02' };
// role: [Poly Haven model, share of triangles to keep]
const MODELS = { bankRock: ['rock_moss_set_01', 0.25], obstacle: ['rock_moss_set_02', 0.3], plant: ['fern_02', 0.22], log: ['dead_tree_trunk', 0.06], stump: ['tree_stump_01', 0.12] };
const HDRI = 'misty_pines';
/* ROLES-END */
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
async function save(url, file) { if (existsSync(file)) return 0; mkdirSync(path.dirname(file), { recursive: true }); const b = Buffer.from(await (await get(url)).arrayBuffer()); writeFileSync(file, b); return b.length; }
let total = 0; const credits = new Set();
for (const [role, id] of Object.entries(TEXTURES)) {
  const f = await (await get(`https://api.polyhaven.com/files/${id}`)).json();
  for (const [k, short] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']]) total += await save(f[k][res].jpg.url, path.join(OUT, 'tex', `${role}_${short}.jpg`));
  credits.add(id);
}
for (const [role, [id, keep]] of Object.entries(MODELS)) {
  const glb = path.join(OUT, 'glb', `${role}.glb`); credits.add(id); if (existsSync(glb)) continue;
  const g = (await (await get(`https://api.polyhaven.com/files/${id}`)).json()).gltf[res].gltf, raw = path.join(OUT, 'raw', id);
  total += await save(g.url, path.join(raw, `${id}.gltf`));
  for (const [rel, inc] of Object.entries(g.include)) total += await save(inc.url, path.join(raw, rel));
  mkdirSync(path.dirname(glb), { recursive: true });
  execSync(`npx gltf-transform simplify "${path.join(raw, id + '.gltf')}" "${glb}" --ratio ${keep} --error 0.01`, { stdio: 'ignore' });
}
rmSync(path.join(OUT, 'raw'), { recursive: true, force: true });
{ const h = (await (await get(`https://api.polyhaven.com/files/${HDRI}`)).json()).hdri[res].hdr; total += await save(h.url, path.join(OUT, 'sky.hdr')); credits.add(HDRI); }
writeFileSync(path.join(OUT, 'CREDITS.md'), `# Asset credits\n\nAll from [Poly Haven](https://polyhaven.com), released under CC0 (public domain). Thank you, Poly Haven and its artists.\n\n${[...credits].map((c) => `- ${c}: https://polyhaven.com/a/${c}`).join('\n')}\n`);
console.log(`Downloaded ${(total / 1e6).toFixed(1)} MB into ${OUT}`);
