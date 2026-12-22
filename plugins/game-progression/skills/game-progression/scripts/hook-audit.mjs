#!/usr/bin/env node
// Rough check of which "hooks" a game already has, by searching its source for tell-tale code.
// It is a starting list for a human look, not a verdict: a ✓ means the word is there, not that it works well.
//
// Usage: node hook-audit.mjs <game folder> [--why] [--md out.md]   --why prints the text each ✓ matched
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: node hook-audit.mjs <game folder> [--why] [--md out.md]'); process.exit(1); }
const files = [], walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!/node_modules|dist|shots|assets/.test(f)) walk(p); } else if (/\.(ts|js|mjs|html)$/.test(f) && !/kit\.css|test|tools/.test(p)) files.push(p); } };
walk(join(dir, 'src')); try { files.push(join(dir, 'index.html')); readFileSync(join(dir, 'index.html')); } catch { files.pop(); }
const src = files.map((f) => readFileSync(f, 'utf8')).join('\n');

const H = [
  ['Seconds: the action feels good', [
    ['sound on every important event', /AudioContext|sfx|audio\.\w+\(/],
    ['screen shake / camera kick', /shake|kick/i],
    ['slow motion or hit-stop on big moments', /slowmo|slow\s*=|hitstop|timeScale|slow-?mo/i],
    ['particles / bursts / confetti', /burst|particle|confetti|spark|shard/i],
    ['vibration on phones', /vibrate|buzz\(/i],
    ['combo / chain reward', /combo|chain|streak\w*Hit/i],
  ]],
  ['Minutes: one more try', [
    ['a clear goal shown before playing (stars, par, target)', /stars|par\b|target/i],
    ['instant retry (one key / one tap)', /KeyR|restart|retry/i],
    ['"next" goes straight to the next level', /next/i],
    ['personal best remembered', /best/],
    ['near-miss message ("so close", "1 left")', /so close|almost|nearly|just missed|\d+ left!/i],
    ['first-time tutorial / first task', /LESSON|tutorial|first task|how to play/i],
    ['pause that keeps the run', /pause/i],
  ]],
  ['Days: come back tomorrow', [
    ['progress saved', /localStorage|store\(|save\(/],
    ['unlocks (worlds, levels, items) earned by play', /unlock|levelMap\(|open:\s*[\w!(]|isOpen/i],
    ['collection (prizes, stickers, outfits)', /prize|sticker|badge|trophy|outfit|\bskins?\b|\bcollection\b|album/i],
    ['daily challenge (same for everyone, seeded by the date)', /daily|toISOString\(\)\.slice\(0, ?10\)|dateSeed|dayKey/i],
    ['streak counter (forgiving)', /\bstreak\b|streak\s*[:=]|\.streak\b/i],
    ['score / endless mode to master after the levels', /\bendless\b|quick play|survival|score attack|arcade mode/i],
    ['locked teaser of what comes next', /coming soon|teaser|silhouette|soon/i],
  ]],
];
const lines = [`Hook audit: ${dir}  (${files.length} files; a ✓ means the code mentions it, check it by playing)`, ''];
let have = 0, total = 0;
for (const [title, list] of H) {
  lines.push(title);
  for (const [name, re] of list) { const m = src.match(re), ok = !!m; total++; if (ok) have++;
    const ctx = m && process.argv.includes('--why') ? '   ← ' + src.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, ' ').trim() : '';
    lines.push(`  ${ok ? '✓' : '·'} ${name}${ctx}`); }
  lines.push('');
}
lines.push(`${have}/${total} present. Fill the "Days" gaps first: they decide whether players return.`);
console.log(lines.join('\n'));
if (process.argv.includes('--md')) writeFileSync(process.argv[process.argv.indexOf('--md') + 1], '```\n' + lines.join('\n') + '\n```\n');
