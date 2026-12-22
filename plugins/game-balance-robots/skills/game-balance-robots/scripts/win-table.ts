// Prints win rates per level for three robot skill levels.
// Usage: node win-table.ts <path to module exporting LEVELS> <path to module exporting play(level, seed, skill)> [games per cell, default 30]
// play() must return an object with a boolean `won`; any numeric field named in --show is averaged too.
// Example: node win-table.ts ./src/levels.ts ./tools/robot.ts 40 --show score,t
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), showAt = args.indexOf('--show'), show = showAt >= 0 ? args.splice(showAt, 2)[1].split(',') : [];
const [levelsPath, robotPath, nArg] = args; if (!levelsPath || !robotPath) { console.error('Usage: node win-table.ts <levels module> <robot module> [games] [--show field,field]'); process.exit(1); }
const load = (p: string) => import(pathToFileURL(path.resolve(p)).href);
const { LEVELS } = await load(levelsPath), { play } = await load(robotPath), N = Number(nArg ?? 30), SKILLS = [0.3, 0.6, 0.95];
console.log(`${'#'.padStart(3)} ${'level'.padEnd(18)} ${'learner'.padStart(8)} ${'normal'.padStart(8)} ${'expert'.padStart(8)}${show.map((f) => `  ${f} (normal)`).join('')}`);
(LEVELS as { name?: string }[]).forEach((lv, i) => {
  const cells = SKILLS.map((s) => { let w = 0; const sums: Record<string, number> = {}; for (let k = 0; k < N; k++) { const r = play(lv, 1000 + k, s); if (r.won) w++; for (const f of show) sums[f] = (sums[f] ?? 0) + Number(r[f] ?? 0); } return { rate: Math.round((w / N) * 100), sums }; });
  console.log(`${String(i + 1).padStart(3)} ${String(lv.name ?? i).padEnd(18)} ${cells.map((c) => `${c.rate}%`.padStart(8)).join(' ')}${show.map((f) => `  ${(cells[1].sums[f] / N).toFixed(1).padStart(10)}`).join('')}`);
});
