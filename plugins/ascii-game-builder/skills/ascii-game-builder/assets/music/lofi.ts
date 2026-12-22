import type { Music } from './synth.ts';
/** Lo-fi: a slow dorian groove with soft drums, a round bass and a gentle lead. Calm focus. */
export const MUSIC: Music = {
  name: 'lofi', mood: 'calm, cosy, focused; good for puzzles', feel: 'groove',
  scale: [0, 2, 3, 5, 7, 9, 10], root: 220, bpm: 80, lead: 'triangle', bass: 'sine', pad: 'sine', drums: 'soft', space: 0.45,
  bassLine: [0, 0, 3, 3, 5, 5, 4, 4], phrases: [[4, 2, 0, 2, 4, 5, 4, 2], [7, 5, 4, 2, 4, 2, 0, 0]], level: 0.32,
};
