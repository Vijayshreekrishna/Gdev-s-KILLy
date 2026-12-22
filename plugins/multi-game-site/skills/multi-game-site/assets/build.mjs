// Builds every game folder and one home page into ./site
// A game is any folder here with its own package.json and index.html. New games are picked up by themselves.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url)), out = path.join(root, 'site');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const games = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('.') && existsSync(path.join(root, d.name, 'package.json')) && existsSync(path.join(root, d.name, 'index.html')))
  .map((d) => d.name).sort();

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const cards = [];
for (const name of games) {
  const dir = path.join(root, name), run = (cmd) => execSync(cmd, { cwd: dir, stdio: 'inherit' });
  console.log(`\n=== ${name}`);
  if (!existsSync(path.join(dir, 'node_modules'))) run('npm ci --include=dev --no-audit --no-fund');
  run('npm run build');
  cpSync(path.join(dir, 'dist'), path.join(out, name), { recursive: true });

  // A way back to the home page, shown only on the game's own title screen
  const page = path.join(out, name, 'index.html'), back = '<a href="../" style="position:fixed;z-index:9;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));padding:8px 16px 9px;border-radius:10px;background:rgba(20,12,16,.86);color:#fff6e0;font:800 16px/1.2 system-ui,sans-serif;text-decoration:none">All games</a>';
  writeFileSync(page, readFileSync(page, 'utf8').replace(/(<main id="(?:title|menu)"[^>]*>)/, `$1${back}`));

  const read = (f) => { try { return JSON.parse(readFileSync(path.join(dir, 'public', f), 'utf8')); } catch { return {}; } };
  const m = read('manifest.webmanifest'), pic = ['cover.jpg', 'icon-512.png'].find((f) => existsSync(path.join(out, name, f)));
  cards.push(`      <a class="game" href="./${name}/" style="--c:${esc(m.theme_color ?? '#222')}">
        <span class="pic">${pic ? `<img src="./${name}/${pic}" alt="" loading="lazy" />` : ''}</span>
        <span class="text"><b>${esc(m.name ?? name)}</b><span>${esc(m.description ?? '')}</span><i>Play</i></span>
      </a>`);
}
cpSync(path.join(root, 'hub'), out, { recursive: true });
const home = path.join(out, 'index.html');
writeFileSync(home, readFileSync(home, 'utf8').replace('<!-- games -->', cards.join('\n')).replace('<!-- count -->', `${games.length} games`));
console.log(`\nBuilt ${games.length} games into site: ${games.join(', ')}`);
