import type { Music } from './synth.ts';
/** Cave hush: a dark ambient drone in a whole-tone haze with a soft low pulse. Eerie and still. */
export const MUSIC: Music = {
  name: 'cave-hush', mood: 'eerie, still, mysterious; for horror and exploration', feel: 'ambient',
  scale: [0, 2, 4, 6, 8, 10], root: 207.7, bpm: 58, lead: 'triangle', bass: 'sine', pad: 'triangle', drums: 'soft', space: 0.9,
  bassLine: [0, 0, 2, 2, 0, 0, 3, 3], phrases: [[3, 2, 0], [4, 5, 3, 2], [1, 0, -1], [2, 4, 5, 6]], level: 0.32,
};
