import type { Music } from './synth.ts';
/** Chiptune: bright major pentatonic on square waves, quick chip drums. Cheerful and fast. */
export const MUSIC: Music = {
  name: 'chiptune', mood: 'bright, playful, retro handheld', feel: 'groove',
  scale: [0, 2, 4, 7, 9], root: 262, bpm: 150, lead: 'square', bass: 'triangle', pad: null, drums: 'chip', space: 0.1,
  bassLine: [0, 0, 3, 3, 4, 4, 2, 2], phrases: [[5, 6, 7, 6, 5, 4, 3, 4], [2, 4, 5, 7, 6, 5, 4, 2]], level: 0.26,
};
