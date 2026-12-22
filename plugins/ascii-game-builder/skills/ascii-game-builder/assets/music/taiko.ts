import type { Music } from './synth.ts';
/** Taiko: big low drums in a five-note minor scale, a reedy lead with a lot of space. Epic and tense. */
export const MUSIC: Music = {
  name: 'taiko', mood: 'epic, tense, ceremonial; for bosses and storms', feel: 'groove',
  scale: [0, 2, 3, 7, 8], root: 233, bpm: 96, lead: 'triangle', bass: 'triangle', pad: 'sawtooth', drums: 'taiko', space: 0.7,
  bassLine: [0, 0, 0, 3, 0, 0, 4, 3], phrases: [[5, 6, 5, 3, 2, 3, 0, 0], [7, 8, 7, 5, 6, 5, 3, 2]], level: 0.3,
};
