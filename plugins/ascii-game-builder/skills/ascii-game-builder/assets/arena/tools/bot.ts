// Balance table: how far robots of each skill get, and the idle player for comparison.
// Usage: node tools/bot.ts [games] [mod]
import { newRun, runBot, step, type Mod } from '../src/sim.ts';
const N = Number(process.argv[2] ?? 12), mod = (process.argv[3] ?? '') as Mod;
const idle = newRun(5, 'run', mod); while (!idle.over && idle.t < 600) { step(idle); idle.ev = []; }
console.log(`idle: dies at ${idle.t.toFixed(0)} s on wave ${idle.wave}, ${idle.score} points`);
for (const skill of [0.3, 0.55, 0.8, 1]) {
  const rs = Array.from({ length: N }, (_, i) => runBot(100 + i, skill, 900, mod)), w = rs.map((r) => r.wave).sort((a, b) => a - b);
  const sc = rs.map((r) => r.score).sort((a, b) => a - b), cb = Math.max(...rs.map((r) => r.bestCombo)), alive = rs.filter((r) => !r.over).length;
  console.log(`skill ${skill}: waves ${w[0]}..${w[N - 1]} (median ${w[N >> 1]}), score median ${sc[N >> 1]}, best combo ${cb}, alive at cap ${alive}/${N}, avg ${(rs.reduce((s, r) => s + r.t, 0) / N).toFixed(0)} s`);
}
