#!/usr/bin/env node
// Copies the starter game into a new folder and renames it.
// Usage: node new-game.mjs <folder-name> "<Game Title>" [--tagline "One line about the game."] [--port 4190] [--into <parent dir>] [--no-install]
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const port = flag('--port') ?? '4199', tagline = flag('--tagline'), into = flag('--into') ?? process.cwd(), noInstall = args.includes('--no-install');
const [slug, title] = args.filter((a) => !a.startsWith('--'));
if (!slug || !title || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) { console.error('Usage: node new-game.mjs <folder-name-in-kebab-case> "<Game Title>" [--port 4190] [--into <dir>] [--no-install]'); process.exit(1); }
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'template'), dest = path.resolve(into, slug);
if (existsSync(dest)) { console.error(`${dest} already exists. Pick another name.`); process.exit(1); }
cpSync(src, dest, { recursive: true, filter: (p) => !/node_modules|[\\/]dist([\\/]|$)/.test(p) });
const words = title.split(' '), half = Math.ceil(words.length / 2), twoLines = words.length > 1 ? `${words.slice(0, half).join(' ')}<br />${words.slice(half).join(' ')}` : title;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(dest)) {
  if (!/\.(ts|html|css|json|webmanifest|js|md)$/.test(f)) continue;
  const t = readFileSync(f, 'utf8'), n = t.replaceAll('My<br />Game', twoLines).replaceAll('my-game', slug).replaceAll('My Game', title).replaceAll('4199', port).replaceAll('One line that sells the game.', tagline ?? 'One line that sells the game.');
  if (n !== t) writeFileSync(f, n);
}
writeFileSync(path.join(dest, 'README.md'), `# ${title}\n\nAn original 2D game made with PixiJS v8 and TypeScript. All art, sound and music is made in code.\n\n    npm install\n    npm run dev\n\n- \`npm run phone\` serves it to phones on the same Wi-Fi (port ${port})\n- \`npm test\` checks every level can be won\n- \`npm run robot\` shows win rates for three kinds of player\n\n\`src/sim.ts\` rules, \`src/levels.ts\` levels and first tasks, \`src/stage.ts\` drawing, \`src/audio.ts\` sound, \`src/main.ts\` screens and controls, \`src/kit.ts\` shared helpers.\n`);
if (!noInstall) execSync('npm install --no-audit --no-fund', { cwd: dest, stdio: 'inherit' });
console.log(`\nCreated ${dest}\nNext: cd ${slug} && npm test && npm run dev`);
if (!tagline) console.log('Remember: replace "One line that sells the game." in index.html and public/manifest.webmanifest (or pass --tagline).');
