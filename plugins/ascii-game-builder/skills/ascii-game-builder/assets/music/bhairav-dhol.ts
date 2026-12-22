import type { Music } from './synth.ts';
/** Bhairav dhol: a driving dhol-and-bass loop in raag Bhairav that gets busier with the heat. (Akshar Toofan's music.) */
export const MUSIC: Music = {
  name: 'bhairav-dhol', mood: 'driving, festive, urgent; for arcade action', feel: 'groove',
  scale: [0, 1, 4, 5, 7, 8, 11], root: 220, bpm: 132, lead: 'square', bass: 'sawtooth', pad: null, drums: 'dhol', space: 0.2,
  bassLine: [0, 0, 4, 3, 0, 0, 5, 4], phrases: [[7, 8, 7, 5, 4, 5, 4, 1], [4, 5, 7, 8, 7, 5, 4, 2]], level: 0.28,
};
