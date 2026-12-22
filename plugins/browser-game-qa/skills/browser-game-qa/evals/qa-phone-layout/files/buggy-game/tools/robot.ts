import { LEVELS } from '../src/levels.ts';
import { Game, rng, type Level } from '../src/sim.ts';

/**
 * A robot player with human-like flaws: it reacts late and aims badly by an amount set by `skill` (0 to 1).
 * Use it to prove every level can be won and to set difficulty from measured win rates, not guesses.
 */
export function play(lv: Level, seed: number, skill: number) {
  const g = new Game(lv, seed), r = rng(seed ^ 0xabc), late = Math.round((1 - skill) * 18) + 2; let n = 0, plan = g.x;
  while (!g.done && n++ < 60 * 300) {
    if (n % late === 0) { const safe = g.items.filter((it) => !it.done && !it.rock && it.y > 2).sort((a, b) => b.y - a.y)[0]; const rock = g.items.find((it) => !it.done && it.rock && it.y > 6.5 && Math.abs(it.x - g.x) < 1.1); plan = rock ? g.x + (rock.x > g.x ? -2 : 2) : safe ? safe.x + (r() - 0.5) * (1 - skill) * 2.4 : 5; }
    g.step(0, plan); g.ev.length = 0;
  }
  return g;
}
export const SKILL = { learner: 0.3, normal: 0.6, expert: 0.95 };
if (process.argv[1]?.endsWith('robot.ts')) LEVELS.forEach((lv, i) => {
  const rate = (s: number) => { let w = 0; for (let k = 0; k < 40; k++) if (play(lv, k + 1, s).won) w++; return `${Math.round((w / 40) * 100)}%`.padStart(4); };
  console.log(`${i + 1}`.padStart(2), lv.name.padEnd(14), 'wins learner / normal / expert:', Object.values(SKILL).map(rate).join(' /'));
});
