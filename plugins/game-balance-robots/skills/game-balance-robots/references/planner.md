# Planner sketches

## Time-expanded search (stealth, timing puzzles)

Guards move on fixed patrols that don't depend on the player (unless they see the player, which the plan avoids),
so their positions over time can be computed once.

```ts
const STEP = 0.25, T = horizon / STEP;
// 1. simulate copies of the guards, record what each sees at every step
for (let t = 0; t <= T; t++) { unsafe[t] = cellsSeenBy(guardCopies); positions[t] = snapshot(guardCopies); advance(guardCopies, STEP); }
// 2. breadth-first search over (cell, t); moves: stay or 4 neighbours
queue = [[start, 0]];
while (queue.length) {
  const [c, t] = queue.shift();
  if (behindAGuardFacingAway(c, positions[t])) return path(c, t);
  for (const n of [c, ...neighbours(c)]) if (!wall(n) && !unsafe[t + 1][n] && !(t > 0 && unsafe[t][n]) && !seen.has(key(n, t + 1))) push(n, t + 1);
}
return null; // no safe way: the level (or the rules) need fixing
```

Pitfalls found in practice:
- the start cell may already be watched: allow leaving it at t = 0;
- guards that react to noise (looking at a splash) break predictability: drop such rules, or model them in the planner;
- a brief glance between grid cells must not stop a guard, or the plan drifts: react only after suspicion builds;
- two guards on the same spot or path make dead ends: keep them apart when generating.

## Simulated shot search (billiards, carrom, golf, angry-birds style)

```ts
for (const target of myBalls) for (const pocket of pockets) for (const from of startPositions) {
  const ghost = target − unit(pocket − target) · (rBall + rStriker);
  candidates.push({ from, angle: angleTo(ghost), power: estimate(distance, cutAngle) });
}
best = argmax(candidates.slice(0, budget), (c) => score(simulateOnCopy(board, c)));
shoot(best with noise scaled by 1 − skill);
```
Score: own balls potted, opponent's potted (negative), fouls (strongly negative), winning or losing the game.

## Greedy level solver (digging and push puzzles)

Breadth-first or best-first search over full game states with a hash of the state for de-duplication.
Store the winning move string; replay it in a test so later rule changes that break the level fail loudly.
