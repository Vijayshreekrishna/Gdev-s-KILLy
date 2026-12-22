---
name: game-progression
description: Design how a game's levels get harder and what keeps players coming back, then measure it. Plans a difficulty curve (one new idea per level, teach → practise → twist → test, easier starts to each world, a breather before each finale), sets the resources a level gives (moves, corks, time, lives) and its star thresholds from measured robot play so a typical player wins at a chosen rate, and adds "hooks" at three time scales (seconds: the action feels good; minutes: one more try; days: daily challenge, forgiving streaks, unlocks, collections). Includes a curve checker that plots measured win rates level by level against a target band and flags spikes, flat stretches, unfair levels and missing saw teeth, and a hook audit that lists which hooks a game already has. Use this whenever someone asks about levels, level design, difficulty progression, "gets too hard too fast", "too easy", "boring after a few levels", replay value, retention, engagement, a daily challenge, streaks, rewards, unlocks, or "how do I keep players hooked", for any game, even if they never say "curve" or "hook".
---

# Game progression: difficulty curves and hooks

Two questions decide whether a finished game is played for five minutes or for weeks:

1. **Does it get harder at the right pace?** Too fast and players quit at the first wall; too slow and they get bored.
2. **Is there a reason to play one more time, and to come back tomorrow?**

Both can be designed on purpose and checked with numbers. This skill works with **game-balance-robots** (robot
players with a skill dial, a planner for puzzles): that skill measures, this one decides what the numbers should be
and what to build around them.

## 1. Plan the curve before building levels

Write a level table first (in a comment at the top of `levels.ts` or in the README): one row per level with
**what is new** in it and its **target win rate** for a typical player. Rules that work:

- **One new idea per level.** A new target, hazard, move or combination. A level that adds nothing is filler.
- **Teach → practise → twist → test** inside each world of ~5 levels. Level 1 teaches the idea safely, level 2 uses
  it, level 3 combines it with something old, level 4 is a twist or a *breather* (slightly easier), level 5 is the
  world's exam.
- **Saw teeth.** Each new world opens a little easier than the last world ended: a new idea is hard enough by itself.
- **The first level is a gift.** Near-certain win, easy 3 stars. It teaches the controls and that winning feels good.
- **Target band** (default, typical-skill robot win rate): about **95%** on the first level falling to about **50%** on
  the final exam, ±12 points. Stars are a stretch goal: **15-50%** of typical runs should earn 3 stars.
- **Fair for experts.** An expert-skill robot should win ≥ 90% of every level. If it doesn't, luck or an unfair spot
  decides the level (or the robot is too naive; see "Pitfalls").

## 2. Measure

Robots at three skills: **0.3 novice, 0.6 typical, 0.9 expert**. Each plays every level N times (12-20 is enough to
see the shape; seeds 1..N). Write the results as JSON and run the checker:

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/game-progression/scripts/curve.mjs results.json [--start 0.95] [--end 0.5] [--band 0.12] [--md curve.md]
```

`results.json`: `{ "game": "…", "skills": [0.3, 0.6, 0.9], "typical": 0.6, "levels": [ { "name": "…", "world": 1,
"win": [0.9, 1, 1], "three": 0.4, "idea": "what is new" } ] }`. It draws each level's typical win rate against the
target (`|`) and warns about: too hard / too easy for its place, expert below 90%, spikes (> 30 points down from the
level before), three flat levels in a row, a world that starts harder than the last one ended, a game that barely
gets harder, and 3-star rates outside 15-50%. Exit code 2 when there are warnings.

Put the measuring script in the game (`tools/curve.ts`) so it can be rerun after every change. Make it write one
level at a time (`--only N`) so levels can run in parallel; physics games are slow.

## 3. Set resources and stars from the numbers (the quantile rule)

Don't pick move limits, time limits or ammo by feel, and don't use "perfect solution + 3": a planner's perfect plan
leaves no room for a single miss and turned every level after the first into a wall (Nishana: typical win 0-25%).
Instead, let the typical robot play with plenty to spare and record what it **needed** (corks used, moves, seconds):

- **allowance** (corks, moves, time) = the value that the *target win rate* share of typical runs finished within
  (target 0.84 → the 84th percentile of what they needed);
- **par / 3 stars** = the value that ~30% of typical runs finished within (never below the perfect plan);
- **2 stars** = par plus a small margin.

Fit on one set of seeds, then **check on different seeds** (a fit always looks perfect on the runs it came from).
Save the fitted numbers in a data file (`src/fit.json`) that `levels.ts` reads, not hand-edited into the levels.
Expect noise of ±10 points at 20 runs; nudge one level by one unit at a time and re-measure just that level.

## 4. Hooks: why play again

Run the audit to see what a game already has:

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/game-progression/scripts/hook-audit.mjs <game folder> [--why]
```

It searches the code for each hook and prints ✓ or ·; `--why` shows the text each ✓ matched, so false matches are
easy to spot. Then add what is missing, in this order of value:

| Time scale | Hook | What good looks like |
|---|---|---|
| Seconds | Feel | A sound, a shake, particles on every hit; slow motion or hit-stop on the big moment; combos for chains |
| Minutes | One more try | Instant retry (one key / tap, < 1 s); **near-miss message** on a close loss ("Only two left standing. Nearly there!"); "Last one!" call mid-level; star target shown before playing; personal best remembered; Next goes straight on |
| Days | Come back | **Daily challenge** seeded by the date (same for everyone, made from the game's own pieces, checked fair by robots); **forgiving streak** (one missed day kept); unlocks earned by play; a collection (prizes, outfits); a teaser of the next world; a score or endless mode for after the levels |

`references/hooks.md` has code for the date seed, the daily generator, the streak rule and the near-miss message.

**Fair-play rules (always):** no energy or lives timers, no paywalls, no fake urgency or countdowns, never take away
progress, a streak forgives a missed day and never nags, everything works offline. A hook should make the player
*want* to return, not punish them for staying away.

## 5. Check and report

- Tests: the generator is deterministic per date and different between dates; daily layouts stand still until shot
  (nothing falls by itself); the streak rule (same day twice, next day, one missed day, two missed days, across a
  new year) as a pure function in the rules file, not buried in UI code.
- The daily challenge's fairness: robots play the next 10-12 days; the typical win rate should sit near the middle
  levels (~70-85%) and the expert near 100%. If one kind of piece makes days hard, scale the allowance with it.
- A browser check (browser-game-qa skill) with a pre-seeded save (`addInitScript` writing localStorage) to see the
  daily card, the streak, the daily result and a near-miss loss on phone and desktop sizes.
- Report the curve as the checker prints it (before and after), the hooks added, and what was not tested.

## Pitfalls

- **A naive robot looks like an unfair level.** If the expert loses, look at what it needed (`used` per seed): a wide
  spread (19-41 corks for one level) usually means the robot's fallback is clumsy after its plan breaks, not that the
  level is unfair. Make it act like a person (move on to another target when one won't go down) before changing
  the level, and note the limit when you can't.
- **Time trials: robots are too fast.** A route-following robot runs the ideal line at full speed, so its times
  barely spread (Chhat Daud: typical robot within 1 s of the expert) and almost every finish beats par. Hesitation
  (easing off after a point, more at low skill) helps a little; for star times in a first-person or racing game,
  use the robot for *relative* difficulty and falls, and set par from real playtest times. The near-miss line
  ("Only 0.4 s off ★★★") matters more there than an exact par.
- **Parallel writers race.** When several `--only N` runs write one JSON file, read-modify-write per level and
  start them a second or two apart.
- **Search patterns lie.** `unlock` matched `pointerLock`, `streak` matched rain streaks, `endless` matched
  `endLesson`: use word boundaries and check `--why`.
- **HUD for large allowances.** A row of 28 cork icons does not fit a phone; cap the icons and show the exact number.
- **Don't flatten the curve to silence warnings.** A finale at 50% for a typical player is the point; the band is a
  guide, and the report should say where and why a level sits outside it.
