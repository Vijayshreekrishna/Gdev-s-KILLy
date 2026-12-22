import type { Music } from './synth.ts';
/** Synthwave: night-drive minor key, punchy electro drums, a saw bass and a soft pad. */
export const MUSIC: Music = {
  name: 'synthwave', mood: 'neon night drive, cool and moody', feel: 'groove',
  scale: [0, 2, 3, 5, 7, 8, 10], root: 196, bpm: 108, lead: 'sawtooth', bass: 'sawtooth', pad: 'triangle', drums: 'electro', space: 0.55,
  bassLine: [0, 0, 5, 5, 3, 3, 4, 4], phrases: [[7, 6, 4, 2, 4, 6, 7, 9], [4, 4, 2, 4, 7, 6, 4, 2]], level: 0.3,
};
