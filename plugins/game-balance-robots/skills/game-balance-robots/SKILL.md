---
name: game-balance-robots
description: Prove that every level of a game can be won and set its difficulty from measured numbers, using robot players (bots with adjustable skill) and, for puzzle or stealth games, a planner that searches for a solution. Use this whenever someone says levels feel too easy, too hard, unfair or "all the same", wants to check a level is beatable, wants star thresholds or par times, or is building any level-based game (runner, racing, rhythm, puzzle, stealth, physics, board game AI), even if they never say "bot" or "balance".
---

# Balancing games with robot players

Guessing difficulty fails in both directions: levels that feel fine to the designer turn out unwinnable, or so easy
that a bot finishes them with no upgrades. The fix is to make the rules runnable without a screen and let robots
play thousands of games. Numbers then drive every tuning decision.

## 1. Make the rules replayable

The game logic must run in Node with no DOM, no real clock and no `Math.random()`:

- fixed time step (`step()` advances 1/60 s or 1/240 s for physics);
- seeded random generator passed in (`rng(seed)`), so a seed always rebuilds the same level and spawns;
- inputs as plain values (`{left, right, jump}`, a target x, an aim angle and power);
- outcomes as fields (`won`, `done`, `why`, score, time) and events (`ev.push({k:'hit'})`).

If the game mixes rules into drawing code, pull the rules out first. It pays back immediately.

## 2. Write a robot player with a skill dial

Write one robot whose quality is set by `skill` from 0 to 1, by adding the flaws people have, not by making it dumb:

- reaction delay: re-plan every N ticks, N growing as skill drops;
- aim or timing error: Gaussian noise scaled by (1 − skill);
- occasional wrong choices (wrong lane, wrong side), with a small probability;
- the same information a player sees (no peeking at hidden future spawns unless the screen shows them).

Make the flaws vary from moment to moment, not fixed: a reaction time with a long tail (`base * exp(0.4 * gauss)`),
attention that differs per hazard, and rare slips. With fixed delays a robot is either perfect forever or fails
early, and the table shows a fake cliff between two skill levels. Sweep skill in steps of 0.05-0.1 before trusting it.
For endless games measure a survival curve (median distance, share reaching 1 km and 3 km) instead of win rates, and
keep an oracle (instant, sees everything) that must never be hurt: if it is, the generator made an unfair stretch.

Typical shapes that worked: a lane-tapper that presses at `noteTime + gauss·sd`; a driver that holds gas unless
the nose is too high and levels out in the air; a carrom player that tries ghost-ball shots at each pocket,
simulates them on a copy of the board and picks the best; a rival AI that flees bigger enemies, chases smaller
ones and otherwise takes the best value-per-distance target. Reuse the same robot as the in-game opponent when the
game has one.

## 3. For puzzles and stealth: a planner, not a bot

When a level is a puzzle (exact moves) or must be won unseen, write a planner instead: search over states until the
goal, with the world simulated forward. For stealth, search over (cell, time) with guard positions precomputed per
time step, forbid any cell a guard could see then, and stop when standing behind a guard who faces away. Make the
planner use the exact same rule functions as the game. If it can't win, the level is broken, or the rules are
not deterministic: look for player-dependent reactions the planner could not predict.

`references/planner.md` sketches both patterns.

## 4. Measure, then tune

Print one table per level with win rates for three robots (learner ≈ 0.3, normal ≈ 0.6, expert ≈ 0.95) plus the
numbers that matter for the game (time, score, coins, the share of the map taken). `scripts/win-table.ts` prints
this table for any game that exports a `play(level, seed, skill)` function.

Healthy curve (adjust to the audience):

| Part of the game | Learner | Normal | Expert |
|---|---|---|---|
| First levels | 85–100% | ~100% | 100% |
| Middle | 50–80% | 75–95% | ~100% |
| Finals | 15–45% | 40–80% | ≥ 85% |

Tune the level parameters, rerun, repeat. Keep a short log of what changed. When a "no upgrades" robot can finish
everything, the game is too easy; when an expert with maximum upgrades cannot, something is broken.

Things that came up repeatedly:

- **Everything feels the same:** give each world its own hazard (ice with low grip, mud that drags, rocks that kick,
  dunes that launch, gaps to jump, turning watchmen, rival holes) instead of turning one number up.
- **Pressure:** a resource that runs out (fuel spaced to the tank's range, a timer, hearts) makes upgrades matter.
- **Snowballing** (an eaten player stays tiny): rank by total progress, not current size, and respawn at half size.
- **Generated levels that fail:** search for a seed the robot or planner can win and pin it in the level list.
- **Skill makes no difference** (learner, normal and expert win about the same): the robot is wrong, not the game.
  Common causes: the aim error is drawn again at every decision, so it averages out (keep one error per target, as a
  person stays wrong about one thing); the error is smaller than the catch area, so it never misses; the time limit
  forgets travel or fall time, so luck decides (an expert losing on time by a fraction of a point); dodging checks
  only where the robot ends up, not the path it crosses. Check that the three columns go up from learner to expert
  before reading anything else in the table.
- **Star thresholds and par times:** take them from the normal or expert robot's results (for example par = 1.25 ×
  the expert's time at the expected upgrade level), never from intuition.

### Pace: is it fast enough?

Winnable is not the same as fun: a level can be fair and still bore players with waiting. Have the robot also return
when things happen, in seconds of game time from the start: `firstAction` (the first moment the player can act),
`firstReward` (the first catch, hit or point), `longestWait` (the longest stretch with nothing to decide) and `t`
(round length). `win-table.ts --pace` averages them for the normal robot and marks slow levels:

| Measure | Healthy |
|---|---|
| first action | ≤ 3 s |
| first reward | ≤ 8 s |
| longest wait | ≤ 2 s (or skippable) |
| round length | 1-3 min for arcade rounds |

Fix slow pacing in the rules (spawn the first target near, shorten animations, let a tap skip waits), not by
telling the player to wait. Put the limits in a test so they stay true.

## 5. Lock it in with tests

Add tests so balance can't silently break:

- every level: an expert (or the planner) wins at least sometimes; doing nothing never wins;
- later levels: too hard without upgrades (if the game has them);
- every first-task tutorial can be completed;
- same seed, same result;
- the pace limits above hold for the first level of every world.

Keep the robot in `tools/` and import it from the tests.

When you report back, show the before/after table in plain words ("a beginner now wins about 45% of the finals").
