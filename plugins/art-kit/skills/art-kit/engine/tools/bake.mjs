#!/usr/bin/env node
// Renders a recipe's sprites in the studio into a folder: one picture per sprite (.webp, or .png with --png), art.json
// (size, foot point, pixels per metre and marks of each) and CREDITS.md; plus a contact sheet to look at.
// Usage: node <home>/engine/tools/bake.mjs <recipe.ts> --out <folder> [--only <regex>] [--png] [--sheet <file.png>]
//        [--browser msedge|chrome|chromium]
// <home> is the art kit's home (made by setup.mjs): engine/ with node_modules, and public/assets/ with the downloads.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const A = process.argv.slice(2), opt = (k) => (A.includes(k) ? A[A.indexOf(k) + 1] : undefined);
const recipe = A.find((a, i) => !a.startsWith('--') && !(A[i - 1] ?? '').match(/^--(out|only|sheet|browser)$/));
const engine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), home = path.resolve(engine, '..');
if (!recipe || !opt('--out')) { console.log('usage: bake.mjs <recipe.ts> --out <folder> [--only <regex>] [--png] [--sheet <file.png>] [--browser msedge|chrome|chromium]'); process.exit(1); }
const file = path.resolve(recipe), out = path.resolve(opt('--out')), png = A.includes('--png'), ext = png ? 'png' : 'webp', re = opt('--only') ? new RegExp(opt('--only')) : null;
if (!existsSync(file)) { console.log(`No recipe at ${file}`); process.exit(1); }
const name = path.basename(file).replace(/\.ts$/, ''), sheetFile = path.resolve(opt('--sheet') ?? path.join(home, 'peek', `${name}${re ? '-' + opt('--only').replace(/[^a-z0-9]/gi, '') : ''}.png`));
mkdirSync(out, { recursive: true }); mkdirSync(path.dirname(sheetFile), { recursive: true });
const pub = path.join(home, 'public'); if (!existsSync(path.join(pub, 'assets'))) console.log('note: no downloads yet (run setup.mjs); recipes that use Poly Haven models or textures will fail');
// recipes live anywhere: they import the kit as '@art-kit/...' and three from the kit's own copy
const nm = path.join(engine, 'node_modules');
const server = await createServer({
  root: engine, configFile: false, publicDir: pub, logLevel: 'error', server: { port: 4290, strictPort: false, fs: { strict: true, allow: [engine, home, path.dirname(file)] } },
  resolve: { alias: [{ find: /^@art-kit\/(.*)$/, replacement: path.join(engine, 'src', '$1').replace(/\\/g, '/') }, { find: /^three\/(examples\/jsm|addons)\/(.*)$/, replacement: path.join(nm, 'three', 'examples', 'jsm', '$2').replace(/\\/g, '/') }, { find: /^three$/, replacement: path.join(nm, 'three', 'build', 'three.module.js').replace(/\\/g, '/') }] },
});
await server.listen();
const url = `http://localhost:${server.config.server.port}/studio.html?recipe=${encodeURIComponent(file)}${png ? '&format=png' : ''}`;
const args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'].filter((a) => process.platform === 'win32' || !a.includes('d3d11'));
let b = null; for (const channel of opt('--browser') ? [opt('--browser')] : ['msedge', 'chrome', 'chromium']) { try { b = await chromium.launch({ channel: channel === 'chromium' ? undefined : channel, headless: true, args }); break; } catch { /* try the next */ } }
if (!b) { console.log('No browser found: install Microsoft Edge or Google Chrome, or run "npx playwright install chromium" in ' + engine); await server.close(); process.exit(1); }
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && !r.url().endsWith('favicon.ico') && errs.push(`${r.status()} ${r.url()}`));
let keys; try { await p.goto(url); keys = await p.evaluate(() => window.ready); } catch (e) { console.log('The recipe did not load:', e.message.split('\n')[0]); if (errs.length) console.log(errs.join('\n')); await b.close(); await server.close(); process.exit(1); }
const metaFile = path.join(out, 'art.json'), meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {}, done = [], t0 = Date.now();
for (const k of keys) {
  if (re && !re.test(k)) continue;
  const list = await p.evaluate((k) => window.bake(k), k);
  for (const s of list) { writeFileSync(path.join(out, `${s.name}.${ext}`), Buffer.from(s.url.split(',')[1], 'base64')); const { url: u, name: n, ...m } = s; meta[n] = png ? { ...m, ext } : m; done.push({ name: n, url: u }); }
  process.stdout.write('.');
}
writeFileSync(metaFile, JSON.stringify(meta, null, 0).replace(/},"/g, '},\n"'));
if (existsSync(path.join(pub, 'assets', 'CREDITS.md'))) copyFileSync(path.join(pub, 'assets', 'CREDITS.md'), path.join(out, 'CREDITS.md'));
if (done.length) writeFileSync(sheetFile, Buffer.from((await p.evaluate((d) => window.sheet(d), done)).split(',')[1], 'base64'));
console.log(`\n${done.length} sprites in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out}\ncontact sheet: ${sheetFile}`);
if (errs.length) console.log('page errors:\n' + [...new Set(errs)].join('\n'));
await b.close(); await server.close(); process.exit(errs.some((e) => !/^404 /.test(e)) ? 1 : 0);
