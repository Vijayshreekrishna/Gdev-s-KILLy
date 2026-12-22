#!/usr/bin/env node
// Sets up the art kit's home: copies the engine there (again when the skill changes), installs its packages and
// downloads the Poly Haven textures and models (~110 MB, once). Safe to run again; quick when nothing changed.
// Usage: node scripts/setup.mjs --home <folder> [--assets-from <folder with tex/ and models/>] [--no-fetch]
// With Claude Code the home is the plugin's data folder (kept across updates); otherwise ART_KIT_HOME or ~/.art-kit.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const A = process.argv.slice(2), opt = (k) => (A.includes(k) ? A[A.indexOf(k) + 1] : undefined);
const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(skill, 'engine');
const raw = opt('--home') ?? process.env.ART_KIT_HOME ?? path.join(os.homedir(), '.art-kit');
const home = path.resolve(raw.includes('${') || !raw.trim() ? path.join(os.homedir(), '.art-kit') : raw), dst = path.join(home, 'engine');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const stamp = createHash('sha1').update(walk(src).sort().map((f) => path.relative(src, f) + readFileSync(f)).join()).digest('hex').slice(0, 12);
const stampFile = path.join(dst, '.stamp'), old = existsSync(stampFile) ? readFileSync(stampFile, 'utf8') : '';
mkdirSync(home, { recursive: true });
if (old !== stamp) {
  console.log(`copying the engine to ${dst}`); cpSync(src, dst, { recursive: true });
  const pkgChanged = !existsSync(path.join(dst, 'node_modules', 'three')) || !old;
  if (pkgChanged || A.includes('--install')) { console.log('installing packages (three, vite, playwright-core)...'); execSync('npm install --no-audit --no-fund --loglevel=error', { cwd: dst, stdio: 'inherit' }); }
  writeFileSync(stampFile, stamp);
} else console.log(`engine up to date in ${dst}`);
const assets = path.join(home, 'public', 'assets'), from = opt('--assets-from');
if (from) { console.log(`copying downloads from ${from}`); mkdirSync(assets, { recursive: true }); for (const d of ['tex', 'models']) if (existsSync(path.join(from, d))) cpSync(path.join(from, d), path.join(assets, d), { recursive: true, force: false, errorOnExist: false }); }
if (!A.includes('--no-fetch')) execSync(`node "${path.join(dst, 'tools', 'fetch.mjs')}"`, { stdio: 'inherit' });
console.log(`\nready. bake with:\n  node "${path.join(dst, 'tools', 'bake.mjs')}" <recipe.ts> --out <folder>`);
