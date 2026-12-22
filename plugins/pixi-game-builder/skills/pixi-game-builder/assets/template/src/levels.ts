import { rng, type Level } from './sim.ts';

/** Worlds group levels. Each world teaches one new thing and has a first task (lesson) before its first level. */
export const WORLDS = [
  { name: 'Riverside', blurb: 'Slow lanterns, few rocks', sky: ['#2b3f73', '#f2a65a'] },
  { name: 'Festival', blurb: 'Fast and crowded', sky: ['#3a1f5a', '#e8447a'] },
];
const L = (world: number, name: string, goal: number, rate: number, fall: number, rocks: number, seed: number): Level => ({ name, world, goal, rate, fall, rocks, seed, time: Math.ceil(10 / fall + (goal / (rate * (1 - rocks))) * 1.4) }); // fall time + the lanterns needed, with a margin
export const LEVELS: Level[] = [
  L(0, 'First Light', 8, 0.9, 3, 0.1, 1), L(0, 'River Bend', 12, 1.1, 3.4, 0.2, 2), L(0, 'Night Boats', 16, 1.3, 3.8, 0.25, 3),
  L(1, 'Drums', 14, 1.5, 4.4, 0.38, 11), L(1, 'Fireworks', 18, 1.8, 5.8, 0.45, 12), L(1, 'Grand Finale', 22, 2.1, 6.6, 0.5, 13),
];
export const PER = 3; // levels per world
export interface Task { text: string; touch?: string; ok: (s: { caught: number; moved: boolean; dodged: number }) => boolean }
export interface Lesson { name: string; lv: Level; tasks: Task[] }
const P = (world: number, name: string, rocks: number): Level => ({ name, world, goal: 99, time: 999, rate: 1, fall: 3, rocks, seed: 50 + world, lesson: true });
export const LESSONS: Lesson[] = [
  { name: 'Catch', lv: P(0, 'Catch', 0), tasks: [
    { text: 'Move: ← → or the mouse', touch: 'Slide left and right', ok: (s) => s.moved },
    { text: 'Catch 3 lanterns', ok: (s) => s.caught >= 3 },
  ] },
  { name: 'Dodge', lv: P(1, 'Dodge', 0.5), tasks: [
    { text: 'Let 3 rocks fall past', ok: (s) => s.dodged >= 3 },
  ] },
];

// ----- Today's run: the same level for everyone on a day, and a streak that forgives one missed day.
/** A day's key in local time (YYYY-MM-DD), so the run changes at the player's midnight. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Whole days from a to b; noon avoids daylight-saving off-by-one. */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86400000);
/** The day's level, built from the same ranges as the hand-made middle levels. */
export function dailyLevel(key: string): Level {
  let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = rng(h >>> 0), goal = 12 + Math.floor(r() * 6), rate = 1.2 + r() * 0.4, fall = 3.6 + r() * 1.0, rocks = 0.2 + r() * 0.1;
  return { ...L(Math.floor(r() * WORLDS.length), "Today's run", goal, rate, fall, rocks, h >>> 0) };
}
export interface DayState { key: string; stars: number; last: string; streak: number; best: number }
export const NO_DAY: DayState = { key: '', stars: 0, last: '', streak: 0, best: 0 };
/** Records a cleared run. Returns true when a missed day was forgiven. */
export function markDaily(d: DayState, today: string, stars: number) {
  if (d.key !== today) { d.key = today; d.stars = 0; }
  d.stars = Math.max(d.stars, stars);
  if (d.last === today) return false;
  const gap = d.last ? daysBetween(d.last, today) : 99;
  d.streak = gap <= 2 ? d.streak + 1 : 1; d.last = today; d.best = Math.max(d.best, d.streak);
  return gap === 2;
}
/** The streak to show today (0 once two days were missed). */
export const streakOn = (d: DayState, today: string) => (d.last && daysBetween(d.last, today) <= 2 ? d.streak : 0);
