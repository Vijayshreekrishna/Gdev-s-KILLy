// Difficulty check: robot players run many stepwells and report how often each kind wins, how deep they get, how long
// runs last and what kills them. Use it after changing monsters, oil, items or floors, and compare with the targets:
// a careful robot should win sometimes (about 15-35%), a sloppy one rarely, and a first run should end in a few minutes.
// Usage: node tools/tune.ts [--runs 200] [--seed 1]
import { newRun, botAct, act, rnd, MAXD, type Act } from '../src/sim.ts';

const A = process.argv.slice(2), arg = (k: string, d: number) => (A.includes(k) ? +A[A.indexOf(k) + 1] : d);
const RUNS = arg('--runs', 200), SEED = arg('--seed', 1);
const seeded = (s: number) => { const o = { rs: s }; return () => rnd(o); };
/** the game's robot, but with chance `slip` per turn of forgetting to heal and of a random step instead of its plan */
function play(seed: number, slip: number, R: () => number) {
  const r = newRun(seed);
  for (let k = 0; k < 6000 && !r.over; k++) {
    const a: Act = R() < slip ? { k: 'move', dx: Math.floor(R() * 3) - 1, dy: Math.floor(R() * 3) - 1 } : botAct(r, slip, R);
    if (!act(r, a)) act(r, { k: 'wait' });
  }
  return r;
}
const pct = (n: number, of: number) => `${((100 * n) / of).toFixed(0)}%`.padStart(4);

console.log(`${RUNS} runs per robot, seeds ${SEED}..${SEED + RUNS - 1}\n`);
console.log('robot          wins  floor(avg)  reached bottom  turns(avg)  kills(avg)  top killers');
for (const [name, sloppy] of [['careful', 0], ['a bit sloppy', 0.1], ['sloppy', 0.25], ['button masher', 0.5]] as const) {
  let wins = 0, depth = 0, bottom = 0, turns = 0, kills = 0, stalled = 0; const killers = new Map<string, number>();
  const t0 = Date.now();
  for (let k = 0; k < RUNS; k++) {
    const r = play(SEED + k, sloppy, seeded(SEED * 7919 + k));
    if (r.over === 'won') wins++; else if (r.over === 'dead') killers.set(r.killer, (killers.get(r.killer) ?? 0) + 1); else stalled++;
    depth += r.maxDepth; turns += r.turn; kills += r.kills; if (r.maxDepth >= MAXD) bottom++;
  }
  const top = [...killers].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => `${w} ${pct(n, RUNS).trim()}`).join(', ');
  console.log(`${name.padEnd(14)} ${pct(wins, RUNS)}  ${(depth / RUNS).toFixed(1).padStart(10)}  ${pct(bottom, RUNS).padStart(14)}  ${Math.round(turns / RUNS).toString().padStart(10)}  ${(kills / RUNS).toFixed(1).padStart(10)}  ${top}${stalled ? `  (${stalled} ran out of turns)` : ''}  [${Date.now() - t0} ms]`);
}
