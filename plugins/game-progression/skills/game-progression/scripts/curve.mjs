#!/usr/bin/env node
// Difficulty curve check: reads measured robot results per level and prints the curve against a target band,
// with warnings for spikes, flat stretches, levels that are too hard or too easy, and missing world "saw teeth".
//
// Usage: node curve.mjs results.json [--start 0.95] [--end 0.5] [--band 0.12] [--md out.md]
//
// results.json:
// { "game": "Nishana", "skills": [0.3, 0.6, 0.9], "typical": 0.6,
//   "levels": [ { "name": "First Aim", "world": 1, "win": [0.9, 1, 1], "three": 0.6, "idea": "balloons, pots" }, ... ] }
//   win[i]  = share of runs the robot with skills[i] wins (0..1)
//   three   = share of typical-skill runs that earn 3 stars (optional; the first level may hand them out)
//   idea    = what is new in this level (optional; used to flag levels that add nothing)
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const file = args.find((a) => a.endsWith('.json'));
if (!file) { console.error('usage: node curve.mjs results.json [--start 0.95] [--end 0.5] [--band 0.12] [--md out.md]'); process.exit(1); }
const data = JSON.parse(readFileSync(file, 'utf8'));
const skills = data.skills ?? [0.3, 0.6, 0.9], ti = Math.max(0, skills.indexOf(data.typical ?? 0.6)), ei = skills.length - 1, ni = 0;
const start = opt('--start', 0.95), end = opt('--end', 0.5), band = opt('--band', 0.12);
const L = data.levels, worlds = [...new Set(L.map((l) => l.world ?? 1))];

// Target win rate for the typical robot: falls from `start` to `end` over the game, rising again a little at the
// start of each world (the saw tooth), and with the second-to-last level of a world a little easier (a breather).
const target = L.map((l, i) => {
  const w = worlds.indexOf(l.world ?? 1), inW = L.filter((m) => (m.world ?? 1) === (l.world ?? 1)), p = inW.indexOf(l), n = inW.length;
  const wFrom = start - (start - end) * (w / worlds.length) * 0.85, wTo = start - (start - end) * ((w + 1) / worlds.length);
  let t = n > 1 ? wFrom + (wTo - wFrom) * (p / (n - 1)) : wTo;
  if (n >= 4 && p === n - 2) t += 0.06; // breather before the finale
  return Math.min(0.99, t);
});

const warn = [], bar = (v) => '█'.repeat(Math.round(v * 30)).padEnd(30, '·');
const out = [`Difficulty curve: ${data.game ?? file}   (typical skill ${skills[ti]}, target ${start}→${end} ±${band})`, ''];
out.push('  level                      win@' + skills.map((s) => s.toFixed(1)).join('  win@') + '   typical-skill win (| = target)');
L.forEach((l, i) => {
  const w = l.win[ti], t = target[i], pos = Math.round(t * 30), b = bar(w).split('');
  b[Math.min(29, pos)] = '|';
  const flag = w < t - band ? '  ▲ too hard' : w > t + band ? '  ▼ too easy' : '';
  out.push(`  ${String(i + 1).padStart(2)} ${(l.name ?? '').padEnd(22).slice(0, 22)} ${l.win.map((v) => (v * 100).toFixed(0).padStart(5) + '%').join('  ')}   ${b.join('')}${flag}`);
  if (flag) warn.push(`L${i + 1} ${l.name}: typical robot wins ${(w * 100).toFixed(0)}%, target ${(t * 100).toFixed(0)}% (${flag.trim().slice(2)})`);
  if (l.win[ei] < 0.9) warn.push(`L${i + 1} ${l.name}: the expert robot only wins ${(l.win[ei] * 100).toFixed(0)}% — luck or an unfair spot decides it`);
  if (i === 0 && l.win[ni] < 0.7) warn.push(`L1 ${l.name}: novices win only ${(l.win[ni] * 100).toFixed(0)}%; the first level should be near-certain`);
  if (i > 0 && (l.world ?? 1) === (L[i - 1].world ?? 1) && L[i - 1].win[ti] - w > 0.3) warn.push(`L${i + 1} ${l.name}: spike, typical win drops ${((L[i - 1].win[ti] - w) * 100).toFixed(0)} points from the level before`);
  if (i >= 2 && Math.abs(w - L[i - 1].win[ti]) < 0.03 && Math.abs(w - L[i - 2].win[ti]) < 0.03 && w > 0.9) warn.push(`L${i - 1}-L${i + 1}: three levels in a row feel the same (all ~${(w * 100).toFixed(0)}%)`);
  if (l.three !== undefined && (l.three < 0.05 || (l.three > 0.7 && i > 0))) warn.push(`L${i + 1} ${l.name}: ${(l.three * 100).toFixed(0)}% of typical runs get 3 stars (aim for 15-50%, a stretch goal, not a gift or a wall)`);
  if ('idea' in l && !l.idea) warn.push(`L${i + 1} ${l.name}: adds nothing new (no idea listed)`);
});
for (let w = 1; w < worlds.length; w++) {
  const prevLast = L.filter((l) => (l.world ?? 1) === worlds[w - 1]).at(-1), first = L.find((l) => (l.world ?? 1) === worlds[w]);
  if (prevLast && first && first.win[ti] < prevLast.win[ti]) warn.push(`World ${worlds[w]} starts harder than world ${worlds[w - 1]} ended; open each world a little easier`);
}
const ws = L.map((l) => l.win[ti]), drop = ws[0] - ws.at(-1);
if (L.length >= 4 && drop < 0.15) warn.push(`The whole game barely gets harder: typical win ${(ws[0] * 100).toFixed(0)}% → ${(ws.at(-1) * 100).toFixed(0)}%`);
out.push('', warn.length ? 'Warnings:' : 'No warnings: the curve rises steadily, inside the band.', ...warn.map((w) => '  - ' + w));
console.log(out.join('\n'));
const md = args.includes('--md') ? args[args.indexOf('--md') + 1] : null;
if (md) writeFileSync(md, '```\n' + out.join('\n') + '\n```\n');
process.exitCode = warn.length ? 2 : 0;
