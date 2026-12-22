import type { Level } from './sim.ts';

// speed: units per second (rows start 20 units away). gap: seconds between rows. maxBlocked: up to how many of the 3 lanes a row blocks.
export const LEVELS: Level[] = [
  { name: 'Warm Up', speed: 8, gap: 1.6, maxBlocked: 1, rows: 10, seed: 1 },
  { name: 'Jog', speed: 8.5, gap: 1.5, maxBlocked: 1, rows: 12, seed: 2 },
  { name: 'Run', speed: 9, gap: 1.5, maxBlocked: 2, rows: 14, seed: 3 },
  { name: 'Sprint', speed: 9.5, gap: 1.4, maxBlocked: 3, rows: 16, seed: 4 },
  { name: 'Final Dash', speed: 10, gap: 1.4, maxBlocked: 2, rows: 18, seed: 5 },
];
