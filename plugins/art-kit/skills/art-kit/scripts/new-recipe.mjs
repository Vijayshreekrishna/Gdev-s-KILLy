#!/usr/bin/env node
// Starts the art for a game in the current project: a recipe with one working example sprite, and a loader for the
// game (canvas 2D, or PixiJS with --pixi). Never overwrites a file that exists.
// Usage: node scripts/new-recipe.mjs <name> [--dir art-recipes] [--loader src/baked.ts] [--pixi] [--art ./art/]
//   --dir     where recipes live in the project (default art-recipes/)
//   --loader  where the game's loader goes (default src/baked.ts)
//   --art     the URL the game loads pictures from (default ./art/, i.e. public/art/ in a Vite project)
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const A = process.argv.slice(2), opt = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const name = A.find((a, i) => !a.startsWith('--') && !(A[i - 1] ?? '').match(/^--(dir|loader|art)$/));
const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!name || !/^[a-z0-9-]+$/.test(name)) { console.log('usage: new-recipe.mjs <name> [--dir art-recipes] [--loader src/baked.ts] [--pixi] [--art ./art/]'); process.exit(1); }
const recipe = path.resolve(opt('--dir', 'art-recipes'), `${name}.ts`), loader = path.resolve(opt('--loader', 'src/baked.ts')), artUrl = opt('--art', './art/');

if (existsSync(recipe)) console.log(`kept      ${path.relative('.', recipe)} (already there)`);
else {
  mkdirSync(path.dirname(recipe), { recursive: true });
  writeFileSync(recipe, `/**
 * ${name}: the game's baked sprites. Camera: say which view the game uses and keep every shot on it.
 * Sizes: one ppm per kind of thing (about 2x the largest on-screen pixels per metre).
 * Bake: node <art kit home>/engine/tools/bake.mjs ${path.relative('.', recipe).replace(/\\/g, '/')} --out public/art
 */
import * as THREE from 'three';
import type { Sprites, Made } from '@art-kit/main.ts';
import { M } from '@art-kit/lib/mat.ts';
import { mesh, group, lathe, rbox } from '@art-kit/lib/geo.ts';

const VIEW = { el: 20, az: 0 }, PROP = 220;

/** an example to replace: a clay pot on a wooden crate (origin = foot point) */
function potOnCrate() {
  const crate = mesh(rbox(0.5, 0.3, 0.4, 0.02), M.flat('#a8743a', 0.7), [0, 0.15, 0]);
  const pot = mesh(lathe([[0, 0], [0.12, 0], [0.18, 0.1], [0.16, 0.22], [0.1, 0.26], [0.11, 0.3]]), M.clay('#b8622e'), [0, 0.3, 0]);
  return group(crate, pot);
}

export const sprites: Sprites = {
  pot: () => [{ name: 'pot', obj: potOnCrate(), ppm: PROP, view: VIEW, shadow: 0.35, light: 'studio' as const, marks: { rim: new THREE.Vector3(0, 0.6, 0) } }] as Made[],
};
`);
  console.log(`created   ${path.relative('.', recipe)}`);
}
if (existsSync(loader)) console.log(`kept      ${path.relative('.', loader)} (already there)`);
else {
  mkdirSync(path.dirname(loader), { recursive: true });
  const s = readFileSync(path.join(skill, 'assets', A.includes('--pixi') ? 'baked-pixi.ts' : 'baked.ts'), 'utf8').replace("const ART_URL = './art/'", `const ART_URL = ${JSON.stringify(artUrl)}`);
  writeFileSync(loader, s); console.log(`created   ${path.relative('.', loader)}${A.includes('--pixi') ? ' (PixiJS)' : ''}`);
}
