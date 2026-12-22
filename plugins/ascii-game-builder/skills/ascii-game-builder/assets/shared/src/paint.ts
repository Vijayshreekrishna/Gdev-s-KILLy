/**
 * Colour helpers over the look (src/look.ts). Every colour on screen comes from LOOK, so swapping look.ts for another
 * look restyles the whole game: canvas, page, buttons, app colour. Nothing here touches the page until applyLook().
 */
import { LOOK } from './look.ts';

/** A look: a font and named colours (all '#rrggbb'). Letters, items and effects pick a colour by role. */
export interface Look {
  name: string; mood: string;
  /** a monospace font stack (system fonts only, so the game works offline) */
  font: string;
  /** page and canvas, cards and chips, body text, secondary text, faded text */
  bg: string; panel: string; ink: string; soft: string; mute: string;
  /** the main glow (titles, frames, the hero's halo, main buttons), a second colour (logo letter, modes), tips and hints */
  glow: string; pop: string; hint: string;
  /** the hero letter, and danger (hurt, low health) */
  hero: string; warn: string;
  /** cast colours: each letter, item and effect takes one of these, so a new look recolours them together */
  red: string; orange: string; gold: string; lime: string; mint: string; ice: string; blue: string; violet: string; pink: string; tan: string; pale: string; white: string;
  /** the world: walls, floor, water, plants, the way out, tiles you remember, background dots and storm letters */
  wall: string; floor: string; water: string; plant: string; exit: string; memory: string; grid: string;
}

export const C: Look = LOOK;
export type Slot = { [K in keyof Look]: Look[K] extends string ? K : never }[keyof Look];

export function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', ''), f = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
}
export const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };
/** t = 0 gives a, t = 1 gives b */
export function mix(a: string, b: string, t: number) {
  const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Puts the look on the page: CSS variables for the style sheet, and the browser's bar colour. */
export function applyLook() {
  const s = document.documentElement.style;
  s.setProperty('--mono', C.font);
  for (const k of ['bg', 'panel', 'ink', 'soft', 'mute', 'glow', 'pop', 'hint', 'hero', 'warn', 'gold', 'pink', 'lime', 'red'] as const) s.setProperty(`--${k}`, C[k]);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', C.bg);
}
