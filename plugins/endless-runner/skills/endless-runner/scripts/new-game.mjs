#!/usr/bin/env node
// Copies the endless-game starter into a new folder, renames it, sets its style and controls, installs packages and,
// for the real style, downloads its free (CC0) assets from Poly Haven. The skill itself holds only code.
// Usage: node new-game.mjs <folder-name> "<Game Title>" [--style real|stylised] [--controls steer|lanes] [--lens clear|ascii]
//        [--tagline "One line about the game."] [--port 4190] [--into <parent dir>] [--no-install]
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const port = flag('--port') ?? '4199', tagline = flag('--tagline'), into = flag('--into') ?? process.cwd(), style = flag('--style') ?? 'real', controls = flag('--controls') ?? 'steer', lens = flag('--lens') ?? 'clear', noInstall = args.includes('--no-install');
const [slug, title] = args.filter((a) => !a.startsWith('--'));
const usage = 'Usage: node new-game.mjs <folder-name-in-kebab-case> "<Game Title>" [--style real|stylised] [--controls steer|lanes] [--lens clear|ascii] [--tagline "..."] [--port 4190] [--into <dir>] [--no-install]';
if (!slug || !title || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) { console.error(usage); process.exit(1); }
if (!['real', 'stylised'].includes(style) || !['steer', 'lanes'].includes(controls) || !['clear', 'ascii'].includes(lens)) { console.error(`--style must be real or stylised, --controls steer or lanes, --lens clear or ascii.\n${usage}`); process.exit(1); }
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'template'), dest = path.resolve(into, slug);
if (existsSync(dest)) { console.error(`${dest} already exists. Pick another name.`); process.exit(1); }
cpSync(src, dest, { recursive: true, filter: (p) => !/node_modules|[\\/]dist([\\/]|$)|[\\/]public[\\/]assets[\\/]./.test(p) });
const words = title.split(' '), head = words.length > 1 ? `${words.slice(0, -1).join(' ')} <em>${words[words.length - 1]}</em>` : `<em>${title}</em>`;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(dest)) {
  if (!/\.(ts|html|css|json|webmanifest|js|mjs|md)$/.test(f)) continue;
  const t = readFileSync(f, 'utf8');
  let n = t.replaceAll('My <em>Journey</em>', head).replaceAll('my-journey', slug).replaceAll('My Journey', title).replaceAll('4199', port);
  if (tagline) n = n.replaceAll('One line that sells the game.', tagline);
  if (n !== t) writeFileSync(f, n);
}
// the two choices
const cfg = path.join(dest, 'src', 'config.ts');
writeFileSync(cfg, readFileSync(cfg, 'utf8').replace(/= \{ style: '\w+', controls: '\w+', lens: '\w+' \}/, `= { style: '${style}', controls: '${controls}', lens: '${lens}' }`));
const real = style === 'real';
const look = real ? 'in a realistic, cinematic style. Photo textures, models and the sky are free CC0 assets from Poly Haven (see public/assets/CREDITS.md); the hero, rain, music and sound are made in code.' : 'in a stylised, painterly style. Everything (textures, models, sky, hero, music and sound) is made in code, so there is nothing to download and it works offline.';
const play = controls === 'lanes' ? 'Three lanes: swipe left or right on a phone, or press ← → on a keyboard, to change lane; swipe up, tap or Space to hop.' : 'Free steering: drag left or right on a phone, or hold ← → on a keyboard; swipe up, tap or Space to hop.';
writeFileSync(path.join(dest, 'README.md'), `# ${title}\n\nAn original endless 3D game made with three.js and TypeScript ${look}\n\n${play}\n\n    npm install\n${real ? '    npm run assets     # once: downloads the free photo textures, models and sky\n' : ''}    npm run dev\n\n- \`npm test\` checks the course is always fair (in both control modes), the difficulty curve and every illusion\n- \`npm run robot\` prints how far robot players of four skill levels get\n- \`node tools/shots.mjs --out shots\` and \`node tools/fps.mjs <url>\` take screenshots and measure frame times (need \`npm run dev\`)\n\nStyle and controls are set in \`src/config.ts\`.\n`);
if (!noInstall) { execSync('npm install --no-audit --no-fund', { cwd: dest, stdio: 'inherit' }); if (real) execSync('node tools/fetch-assets.mjs', { cwd: dest, stdio: 'inherit' }); }
console.log(`\nCreated ${dest} (style ${style}, controls ${controls}, lens ${lens})\nNext: cd ${slug} && npm test && npm run dev`);
if (!tagline) console.log('Remember: replace "One line that sells the game." in index.html and public/manifest.webmanifest (or pass --tagline).');
