#!/usr/bin/env node
// Makes a new ASCII game from a starter, a look and a music pack.
// Usage:
//   node new-game.mjs <folder-name> "<Game Title>" --kind grid|arena [--look diya] [--music malkauns-drone]
//        [--tagline "One line."] [--eyebrow "a roguelike in letters"] [--port 4210] [--into <dir>] [--no-install]
//   node new-game.mjs --list                      show the starters, looks and music packs
//   node new-game.mjs --restyle <game-dir> [--look neon] [--music synthwave]   swap the look or music of a game
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const names = (dir) => readdirSync(path.join(here, dir)).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));
const about = (dir, n) => (readFileSync(path.join(here, dir, `${n}.ts`), 'utf8').match(/\/\*\* (.*?) \*\//) ?? [, ''])[1];
const KINDS = { grid: { from: 'Akshar Gufa', slug: 'akshar-gufa', key: 'akshar-gufa-v1', port: '4205', look: 'diya', music: 'malkauns-drone', what: 'turn-based: a map of cells, one move per key or tap (roguelike, puzzle, tactics, sokoban)' },
  arena: { from: 'Akshar Toofan', slug: 'akshar-toofan', key: 'akshar-toofan', port: '4207', look: 'toofan', music: 'bhairav-dhol', what: 'real time: a square arena at 60 fps, waves of letters (arcade, action, survival, bullet dodge)' } };

if (args.includes('--list')) {
  console.log('Starters (--kind):'); for (const [k, v] of Object.entries(KINDS)) console.log(`  ${k.padEnd(16)} ${v.what}`);
  console.log('\nLooks (--look):'); for (const n of names('looks')) console.log(`  ${n.padEnd(16)} ${about('looks', n)}`);
  console.log('\nMusic (--music):'); for (const n of names('music')) console.log(`  ${n.padEnd(16)} ${about('music', n)}`);
  process.exit(0);
}

/** copies the shared engine, a look and a music pack into a game's src, and puts the look's colour on the page files */
function style(dest, look, music) {
  if (look && !names('looks').includes(look)) { console.error(`No look "${look}". Try --list.`); process.exit(1); }
  if (music && !names('music').includes(music)) { console.error(`No music "${music}". Try --list.`); process.exit(1); }
  for (const f of readdirSync(path.join(here, 'shared', 'src'))) cpSync(path.join(here, 'shared', 'src', f), path.join(dest, 'src', f));
  if (look) {
    cpSync(path.join(here, 'looks', `${look}.ts`), path.join(dest, 'src', 'look.ts'));
    const bg = readFileSync(path.join(here, 'looks', `${look}.ts`), 'utf8').match(/bg: '(#[0-9a-f]{6})'/i)[1];
    const html = path.join(dest, 'index.html'), man = path.join(dest, 'public', 'manifest.webmanifest');
    writeFileSync(html, readFileSync(html, 'utf8').replace(/(name="theme-color" content=")#[0-9a-f]{6}/i, `$1${bg}`));
    writeFileSync(man, readFileSync(man, 'utf8').replace(/("background_color": ")#[0-9a-f]{6}/i, `$1${bg}`).replace(/("theme_color": ")#[0-9a-f]{6}/i, `$1${bg}`));
  }
  if (music) cpSync(path.join(here, 'music', `${music}.ts`), path.join(dest, 'src', 'music.ts'));
}

if (args.includes('--restyle')) {
  const dir = path.resolve(flag('--restyle')), look = flag('--look'), music = flag('--music');
  if (!existsSync(path.join(dir, 'src', 'look.ts'))) { console.error(`${dir} is not a game made by this skill (no src/look.ts).`); process.exit(1); }
  if (!look && !music) { console.error('Give --look and/or --music.'); process.exit(1); }
  style(dir, look, music);
  console.log(`Restyled ${dir}${look ? ` with the ${look} look` : ''}${music ? ` and ${music} music` : ''}. Remake the icons: node tools/icons.mjs (with the game served).`);
  process.exit(0);
}

const kind = flag('--kind') ?? 'grid', K = KINDS[kind];
if (!K) { console.error('--kind must be grid or arena'); process.exit(1); }
const look = flag('--look') ?? K.look, music = flag('--music') ?? K.music, tagline = flag('--tagline'), eyebrow = flag('--eyebrow');
const port = flag('--port') ?? '4210', into = flag('--into') ?? process.cwd(), noInstall = args.includes('--no-install');
const [slug, title] = args.filter((a) => !a.startsWith('--'));
if (!slug || !title || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) { console.error('Usage: node new-game.mjs <folder-name-in-kebab-case> "<Game Title>" --kind grid|arena [--look x] [--music y] [--port 4210] [--into dir]   (--list shows the choices)'); process.exit(1); }
const dest = path.resolve(into, slug);
if (existsSync(dest)) { console.error(`${dest} already exists. Pick another name.`); process.exit(1); }

cpSync(path.join(here, kind), dest, { recursive: true, filter: (p) => !/node_modules|[\\/](dist|shots)([\\/]|$)/.test(p) });
style(dest, look, music);

// names, save key, port, logo, cover words
const words = title.trim().split(/\s+/), up = title.toUpperCase(), last = words.length > 1 ? words.slice(-1)[0].toUpperCase() : '', first = words.length > 1 ? words.slice(0, -1).join(' ').toUpperCase() : up;
const brow = eyebrow ?? (readFileSync(path.join(dest, 'index.html'), 'utf8').match(/<p class="eyebrow">([^<]*)/) ?? [, 'a game in letters'])[1];
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(dest)) {
  if (!/\.(ts|html|css|json|webmanifest|js|mjs|md)$/.test(f) || f.endsWith('package-lock.json')) continue;
  let t = readFileSync(f, 'utf8'); const o = t;
  t = t.replaceAll(K.key, `${slug}-v1`).replaceAll(K.slug, slug).replaceAll(K.from, title).replaceAll(`localhost:${K.port}`, `localhost:${port}`).replaceAll(`--port ${K.port}`, `--port ${port}`);
  if (f.endsWith('index.html')) {
    t = t.replace(/(<h1 id="logo"[^>]*>).*?(<\/h1>)/, kind === 'arena' && last ? `$1${first} <span class="g">${last}</span>$2` : `$1${up}$2`);
    if (tagline) t = t.replace(/(<meta name="description" content=")[^"]*/, `$1${tagline.replaceAll('"', '&quot;')}`);
    if (eyebrow) t = t.replace(/(<p class="eyebrow">)[^<]*/, `$1${eyebrow}`);
  }
  if (f.endsWith('manifest.webmanifest') && tagline) t = t.replace(/("description": ")[^"]*/, `$1${tagline.replaceAll('"', '\\"')}`);
  if (f.endsWith(`icons.mjs`)) t = t.replace(/const COVER = \{[^\n]*\};/, `const COVER = ${JSON.stringify({ title: [first, last || ''], line: brow.toUpperCase(), small: tagline ?? '' })};`);
  if (t !== o) writeFileSync(f, t);
}
writeFileSync(path.join(dest, 'README.md'), `# ${title}

${tagline ?? 'One line about the game.'}

An original game drawn entirely in characters, made in TypeScript with a 2D canvas. Look: **${look}**. Music: **${music}**.
All sound and music is made in code, so it works offline once loaded.

## Controls

(Write them: phone and PC.)

## Run, test, build

\`\`\`bash
npm install
npm run dev            # http://localhost:${port}
npm test               # rules and robot checks
npm run build          # type-check and build to dist/
node tools/shots.mjs   # browser check at several sizes (serve dist first: npx vite preview --port ${port})
node tools/icons.mjs   # app icons and cover picture
\`\`\`

## Files

| File | What it does |
|---|---|
| \`src/sim.ts\` | The rules, with no drawing: same seed and same moves give the same game; the robot player |
| \`src/draw.ts\` | Everything drawn as characters, all colours from the look |
| \`src/main.ts\` | Screens, the first-game lesson and tips, controls, HUD, saving |
| \`src/audio.ts\` | Sound effects (they follow the music's key) |
| \`src/look.ts\` | The look: font and every colour. Swap it to restyle the game |
| \`src/music.ts\` | The music pack: scale, key, tempo, instruments, drums. Swap it to change the soundtrack |
| \`src/paint.ts\`, \`src/synth.ts\` | Shared colour helpers and sound engine |
| \`src/style.css\` | Page layout; colours are variables set from the look |
| \`test/\`, \`tools/\` | Tests, robot, browser check, icons and cover |
`);
if (!noInstall) execSync('npm install --no-audit --no-fund', { cwd: dest, stdio: 'inherit' });
console.log(`\nCreated ${dest} (${kind}, look ${look}, music ${music}).\nNext: cd ${slug} && npm test && npm run dev\nThen make it a new game: rewrite the rules, the cast and every word (see the skill's "Make it yours" list).`);
