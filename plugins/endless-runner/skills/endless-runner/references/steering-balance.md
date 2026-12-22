# Controls, fair courses and robot players

Both control modes share one sim, one set of gates and one robot; `CONFIG.controls` (or the third argument of
`Game`/`Track`/`ride`) picks the mode, and `npm test` checks every rule in both.

## Controls

**Steer** (free, analog):
- Steer in [-1, 1]: lateral acceleration `a * steer - drag * vx - centre * x - 0.5 * v² * curv`
  (a pull to the fast middle, switched off inside forks, and the bend throwing the hero outward).
- Phone: drag anywhere; steer = horizontal drag / (12% of the short side), clamped. PC: hold ← → / A D (eased in).

**Lanes** (three lanes at x = -LANE, 0, +LANE, LANE = 0.62 m):
- `Cmd.lane = ±1` moves one lane; the hero slides there at `LANE_V` = 2.8 m/s (`LANE_T` ≈ 0.22 s per lane).
  Bends and the middle's pull do not push it; whirlpools slow and soak but do not drag.
- Phone: every sideways swipe of half a unit moves one lane, so one long swipe can cross two. PC: each press of ← →.
- The course is at least `LANE_W` = 2 m wide so all lanes fit; gate openings already line up with the lanes.
- At a fork the middle lane runs into the island: the island shoves the hero into a branch (a scrape).

**Both**: a quick swipe up or a tap is the hop (Space / ↑ / W on PC): v 2.6 m/s, g 12, about 0.43 s in the air; it
clears barriers lying across the course.

## The generator's promise: a free line you can reach

**Steer.** Each row picks a free line `safe`. It moves no further than the hero can slide sideways in the time between rows:

```ts
reach(t) = 0.9 * (a / drag) * (t - (1 - exp(-drag * t)) / drag)      // from rest, full steer
free = gapT - 0.75 / v;   shift ≤ 0.8 * reach(free)
```

Hazards sit beside the line with a half-gap of 0.33 m.

**Lanes.** Each row picks a free lane. Rows are wider apart (`gapT = 1.9 - 0.85 * diff` s, steer uses 1.6 - 0.6 * diff),
early on the free lane stays put 40% of the time, and it moves only as many lanes as fit in the time left after
clearing the last row:

```ts
free = gapT - 1 / v;   moves = free >= 2 * LANE_T + 0.1 ? 2 : free >= LANE_T + 0.1 ? 1 : 0
```

Rocks, whirlpools, pickups and heal items sit exactly on lanes (a test checks it); a partial barrier covers the lanes
on one side of the free lane, from half a lane beside it to the edge.

Things that cost a round trip each (both modes):

- a trail of pickups counts as a row for its whole length (the next row starts after its end);
- after a whirlpool, the next free line stays put;
- barriers right across the course (hop) only when the line does not move, with room to land after;
- around gates: no rocks within 3 m; the course widens and straightens from 45 m before;
- the first ride is scripted (one idea at a time, then a fork); in lanes mode its positions snap to lanes.

## Robot players (`tools/robot.ts`)

The robot collects the rows of hazards it can see, then searches. **Steer:** each row has 23 candidate positions;
from row to row only moves within `reach(dt)` are allowed (the first move uses the hero's real sideways speed); it
steers to the first row's best candidate with a PD controller. **Lanes:** the candidates are the three lanes, a move
of n lanes needs `n * LANE_T` (plus time to clear the last row), and it presses toward the planned lane only when the
half of the slide nearer the new lane is clear. The cost is hits, soft costs for passing close to a rock,
whirlpools and pickups, and a preference for its current line. Human limits:

| Limit | beginner 0.35 → oracle 1 |
|---|---|
| sight | `v * (0.75 + 1.4 * skill)` m, varying per thing |
| rows planned | `1 + floor(5 * skill)` (oracle 7) |
| reaction | `(0.5 - 0.36 * skill) * exp(0.45 * gauss)` s between plans |
| slips | steer: the wrong way for 0.22 s, `0.045 * (1 - skill)` per plan; lanes: one wrong lane, `0.015 * (1 - skill)` (a whole lane hurts far more) |
| aim | steer: target noise `0.08 * (1 - skill)` m |
| illusions | reads a gate within `v * (0.5 + 1.7 * skill) * (0.6..1.4)` m (lanes: `v * (0.15 + 0.75 * skill) * ...`, since a lane change is quick), otherwise commits to a guess |

**If the oracle is ever hurt, the course has an unfair stretch**: print the things around the hit, fix the
generator (or a robot bug that makes it miss a fair line), never weaken the test. Two lane-robot bugs found that way:
a rock in the lane being left counted as "in the way" of leaving it, and barriers already hopped stayed in the plan.

Heuristic robots (score candidate lines by nearby hazards) kept getting hurt on edge cases: chasing petals into
dead ends, aiming at the very edge of a gap, swapping plans mid-move. The search fixed all of them.

### The cliff lesson

With fixed reaction times, robots are either perfect forever or die early: a small step in skill jumps the median
from 1.6 km to "never dies". Variable reaction times, per-hazard attention and slips turn the cliff into a smooth
curve. Sweep skill in small steps before trusting the table.

## Targets and results

| Player (skill) | Target median | Steer (starter) | Lanes (starter) |
|---|---|---|---|
| beginner (0.35) | about 1 km | 1.3 km | 1.3 km |
| normal (0.5) | 3-5 km | 4.0 km | 3.4 km |
| expert (0.7) | 6 km+ | 6 km+ | 6 km+ |
| oracle (1) | never hurt | never hurt | never hurt |

`npm run robot -- 30 8000 lanes` (or `steer`) prints the table. Tune with `gapT`, `flowBase` (top speed), the pattern
mix in `Track.row` / `Track.laneRow`, and illusion difficulty with how early the tell becomes readable.
