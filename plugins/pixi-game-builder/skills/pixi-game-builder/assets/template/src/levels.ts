import type { Level } from './sim.ts';

/** Worlds group levels. Each world teaches one new thing and has a first task (lesson) before its first level. */
export const WORLDS = [
  { name: 'Riverside', blurb: 'Slow lanterns, few rocks', sky: ['#2b3f73', '#f2a65a'] },
  { name: 'Festival', blurb: 'Fast and crowded', sky: ['#3a1f5a', '#e8447a'] },
];
const L = (world: number, name: string, goal: number, rate: number, fall: number, rocks: number, seed: number): Level => ({ name, world, goal, rate, fall, rocks, seed, time: Math.ceil((goal / (rate * (1 - rocks))) * 1.5) });
export const LEVELS: Level[] = [
  L(0, 'First Light', 8, 0.9, 3, 0.1, 1), L(0, 'River Bend', 12, 1.1, 3.4, 0.2, 2), L(0, 'Night Boats', 16, 1.3, 3.8, 0.25, 3),
  L(1, 'Drums', 14, 1.5, 4.4, 0.3, 11), L(1, 'Fireworks', 18, 1.8, 5, 0.35, 12), L(1, 'Grand Finale', 22, 1.9, 5.2, 0.33, 13),
];
export const PER = 3; // levels per world
export interface Task { text: string; touch?: string; ok: (s: { caught: number; moved: boolean; dodged: number }) => boolean }
export interface Lesson { name: string; lv: Level; tasks: Task[] }
const P = (world: number, name: string, rocks: number): Level => ({ name, world, goal: 99, time: 999, rate: 1, fall: 3, rocks, seed: 50 + world, lesson: true });
export const LESSONS: Lesson[] = [
  { name: 'Catch', lv: P(0, 'Catch', 0), tasks: [
    { text: 'Move with ← → (or A D), or follow the mouse.', touch: 'Slide your finger left and right.', ok: (s) => s.moved },
    { text: 'Catch 3 lanterns.', ok: (s) => s.caught >= 3 },
  ] },
  { name: 'Dodge', lv: P(1, 'Dodge', 0.5), tasks: [
    { text: 'Grey rocks cost a heart in real levels. Let 3 rocks fall past you.', ok: (s) => s.dodged >= 3 },
  ] },
];
