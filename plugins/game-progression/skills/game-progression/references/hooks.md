# Hook patterns (TypeScript)

Patterns from Nishana (`nishana/src/levels.ts`, `nishana/src/main.ts`). Keep the rules (seed, generator, streak) in
the pure rules/levels file so Node tests can run them; the UI only calls them.

## Date seed: the same challenge for everyone on a day

```ts
/** A day's key in local time (YYYY-MM-DD). */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Whole days from a to b; noon avoids daylight-saving off-by-one. */
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86400000);

// string -> seeded random (FNV-1a hash, then a murmur-style mixer)
let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const R = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
```

Local time (not UTC) so the challenge changes at the player's midnight.

## Daily generator from the game's own pieces

Build the day's level from the same parts as the hand-made levels, in slots that cannot overlap, with a chance of
"nothing" per slot so days differ in size. Set the allowance from the fitted levels' ratios (Nishana: par ≈ one cork
per target, corks ≈ 1.2 × targets + 3, plus one per three cans because cans must be knocked off, not just hit).

```ts
const piece = (s: Shelf, x: number) => pick([() => pyr(s, x, pick([2, 3])), () => row('bottle', s, x - 0.35, x + 0.35, pick([2, 3])), () => []])();
for (const s of [S1, S2, S3]) for (const side of [-1, 1]) t.push(...piece(s, side * pick([0.6, 0.85, 1.1])));
if (t.length < 8) t.push(...extra);              // never a trivial day
```

Then check it with robots over the next 10-12 days (`tools/curve.ts --daily`).

## Forgiving streak

```ts
export interface DayState { key: string; stars: number; last: string; streak: number; best: number }
export function markDaily(d: DayState, today: string, stars: number) {   // returns true when a missed day was forgiven
  if (d.key !== today) { d.key = today; d.stars = 0; }
  d.stars = Math.max(d.stars, stars);
  if (d.last === today) return false;                                     // a second clear today changes nothing
  const gap = d.last ? daysBetween(d.last, today) : 99;
  d.streak = gap <= 2 ? d.streak + 1 : 1; d.last = today; d.best = Math.max(d.best, d.streak);
  return gap === 2;
}
export const streakOn = (d: DayState, today: string) => (d.last && daysBetween(d.last, today) <= 2 ? d.streak : 0);
```

Show it where the player chooses what to play ("🔥 3 days"), and after a clear ("🔥 3-day streak! A new stall opens
tomorrow."; "You missed a day, but we kept your streak."). Never show a countdown or a "you will lose your streak"
warning. Add new save fields with defaults (`store('game', { …, day: { key: '', stars: 0, last: '', streak: 0, best: 0 } })`)
so old saves load.

## Near miss and last one

```ts
const nearMiss = () => (left === 1 ? 'Just one left standing. One more try?' : left === 2 ? 'Only two left standing. Nearly there!' : `${left} targets left standing.`);
title = won ? 'Cleared!' : left <= 2 ? 'So close!' : 'Out of corks';
if (e.k === 'clear' && left === 1 && corks > 0) call('Last one!');
```

Put "Try again" as the big focused button on a loss; the retry must start in under a second.

## Opening the daily

Open it after the first level is won (the player knows the controls by then), tell them once ("Today's stall is
open: a new one every day."), and keep it on the level map above the worlds, greyed with "Win round 1 to open"
before that.
