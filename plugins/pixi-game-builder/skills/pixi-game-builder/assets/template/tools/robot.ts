import { LEVELS } from '../src/levels.ts';
import { Game, SPEED, W, rng, type Level } from '../src/sim.ts';

/**
 * A robot player with human-like flaws set by `skill` (0 to 1): it reacts late, aims badly and notices falling rocks
 * late. It goes for a lantern it can reach in time and that has no rock coming down beside it, and steps aside when a
 * rock it has noticed is falling onto its spot.
 * Use it to prove every level can be won and to set difficulty from measured win rates, not guesses.
 */
export function play(lv: Level, seed: number, skill: number) {
  const g = new Game(lv, seed), r = rng(seed ^ 0xabc), late = Math.round((1 - skill) * 18) + 2, see = 8.6 - skill * 4.8; let n = 0, plan = g.x; const misjudge = new Map<object, number>();
  const rocks = () => g.items.filter((it) => !it.done && it.rock && it.y > see && it.y < 9.6);
  /** a noticed rock will land on x before the robot could react again */
  const soon = 0.4 + late / 60, danger = (x: number) => rocks().some((it) => Math.abs(it.x - x) < 1.3 && (9.3 - it.y) / it.v < soon);
  /** the basket can get from here to x without passing under a rock as it lands */
  const clear = (x: number) => { const rs = rocks(); for (let p = g.x; Math.abs(p - x) > 0.2; p += Math.sign(x - p) * 0.25) { const t = Math.abs(p - g.x) / SPEED; if (rs.some((it) => Math.abs(it.x - p) < 1.05 && Math.abs((9.3 - it.y) / it.v - t) < 0.22)) return false; } return true; };
  const ok = (x: number) => !danger(x) && clear(x);
  while (!g.done && n++ < 60 * 300) {
    if (n % late === 0) {
      const lanterns = g.items.filter((it) => !it.done && !it.rock && it.y > 1 && it.y < 9).sort((p, q) => q.y - p.y);
      const reach = (it: (typeof lanterns)[number]) => Math.abs(it.x - g.x) / SPEED <= (9 - it.y) / it.v + 0.15;
      const goal = lanterns.find((it) => reach(it) && ok(it.x)) ?? (danger(g.x) ? undefined : lanterns.find(reach));
      // a person who misjudges a lantern stays wrong about that lantern, so the error is kept per lantern
      if (goal && !misjudge.has(goal)) misjudge.set(goal, (r() - 0.5) * (1 - skill) * 3.6);
      let want = goal ? goal.x + misjudge.get(goal)! : g.x;
      if (!ok(want)) { const safe = [0, -1.5, 1.5, -2.5, 2.5, -3.5, 3.5].map((d) => g.x + d).filter((x) => x > 0.6 && x < W - 0.6 && ok(x)).sort((p, q) => Math.abs(p - want) - Math.abs(q - want)); if (safe.length) want = safe[0]; }
      plan = want;
    }
    g.step(0, plan); g.ev.length = 0;
  }
  return g;
}
export const SKILL = { learner: 0.3, normal: 0.6, expert: 0.95 };
if (process.argv[1]?.endsWith('robot.ts')) LEVELS.forEach((lv, i) => {
  const rate = (s: number) => { let w = 0; for (let k = 0; k < 40; k++) if (play(lv, k + 1, s).won) w++; return `${Math.round((w / 40) * 100)}%`.padStart(4); };
  console.log(`${i + 1}`.padStart(2), lv.name.padEnd(14), 'wins learner / normal / expert:', Object.values(SKILL).map(rate).join(' /'));
});
