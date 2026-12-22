import type { Music } from './synth.ts';
/** Malkauns drone: a tanpura drone and a slow echoing flute in raag Malkauns. Deep, quiet, night. (Akshar Gufa's music.) */
export const MUSIC: Music = {
  name: 'malkauns-drone', mood: 'deep, quiet, night; for slow thinking games', feel: 'ambient',
  scale: [0, 3, 5, 8, 10], root: 261.6, bpm: 66, lead: 'sine', bass: 'sine', pad: 'sawtooth', drums: 'none', space: 0.8,
  bassLine: [0, 0, 2, 1, 0, 0, 3, 2], phrases: [[5, 4, 3], [3, 4, 5, 7], [7, 5, 4], [2, 3, 1, 0], [5, 6, 5, 4], [0, 1, 3]], level: 0.3,
};
