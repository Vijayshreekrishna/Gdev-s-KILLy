/**
 * The two big choices for an endless game, made once when the game is created (new-game.mjs --style --controls)
 * and read by the rules, the robots and the picture. No three.js and no DOM here, so tests can read it.
 *
 * style:
 * - 'real': free CC0 photo textures, models and a sky photo from Poly Haven (downloaded by `npm run assets`),
 *   physically based materials, depth of field, raindrops on the lens. A real-life, cinematic look.
 * - 'stylised': every texture, model and the sky are made in code (src/made.ts). No download, works offline,
 *   loads instantly; softer, brighter, painterly. The same engine, theme and rules.
 *
 * controls:
 * - 'steer': free analog steering across the course (drag on a phone, hold ← → on a keyboard).
 * - 'lanes': three lanes; a swipe or a key press moves one lane (a classic lane runner).
 *
 * lens:
 * - 'clear': the normal camera picture.
 * - 'ascii': the whole picture redrawn as monospace letters (see lens.ts and THEME.ascii). Akshar Yatra uses it.
 */
export type Style = 'real' | 'stylised';
export type Controls = 'steer' | 'lanes';
export type LensMode = 'clear' | 'ascii';
export const CONFIG: { style: Style; controls: Controls; lens: LensMode } = { style: 'real', controls: 'steer', lens: 'clear' };
