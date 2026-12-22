/**
 * Studio page: the bake tool opens it with ?recipe=<absolute path of a recipe .ts>, asks it for the recipe's sprite
 * keys, then bakes each key in turn and finally draws a contact sheet. ?format=png switches the output from webp.
 */
import { shoot, OUT, type Shot, type Baked } from './studio.ts';
import { texturesReady } from './lib/mat.ts';

export type Made = Shot | { name: string; canvas: HTMLCanvasElement; quality?: number };
export type Sprites = Record<string, () => Promise<Made | Made[]> | Made | Made[]>;
const q = new URLSearchParams(location.search), recipe = q.get('recipe') ?? '';
if (q.get('format') === 'png') { OUT.type = 'image/png'; OUT.q = 1; }
const W = window as unknown as Record<string, unknown>;
W.ready = (async () => {
  const url = '/@fs/' + recipe.replace(/\\/g, '/').replace(/^\/+/, '');
  const m = (await import(/* @vite-ignore */ url)) as { sprites?: Sprites };
  if (!m.sprites) throw new Error(`${recipe} has no "export const sprites"`);
  W.sprites = m.sprites; return Object.keys(m.sprites);
})();
W.bake = async (key: string): Promise<Baked[]> => {
  const r = await (W.sprites as Sprites)[key](); const list = Array.isArray(r) ? r : [r]; await texturesReady();
  return list.map((s) => 'canvas' in s ? { name: s.name, url: s.canvas.toDataURL(OUT.type, s.quality ?? 0.88), w: s.canvas.width, h: s.canvas.height, ax: 0, ay: 0 } : shoot(s));
};
/** a contact sheet of baked sprites on a checker, with names */
W.sheet = async (items: { name: string; url: string }[], cell = 220) => {
  const cols = Math.min(8, items.length), rows = Math.ceil(items.length / cols), cv = document.createElement('canvas');
  cv.width = cols * cell; cv.height = rows * (cell + 18); const c = cv.getContext('2d')!;
  for (let y = 0; y < cv.height; y += 16) for (let x = 0; x < cv.width; x += 16) { c.fillStyle = ((x + y) / 16) % 2 ? '#8a8a8a' : '#a8a8a8'; c.fillRect(x, y, 16, 16); }
  for (const [i, it] of items.entries()) {
    const img = new Image(); img.src = it.url; await img.decode();
    const k = Math.min((cell - 10) / img.width, (cell - 10) / img.height, 1), x = (i % cols) * cell, y = Math.floor(i / cols) * (cell + 18);
    c.drawImage(img, x + (cell - img.width * k) / 2, y + (cell - img.height * k) / 2, img.width * k, img.height * k);
    c.fillStyle = '#111'; c.font = '12px sans-serif'; c.fillText(`${it.name} ${img.width}x${img.height}`, x + 4, y + cell + 13);
  }
  return cv.toDataURL('image/png');
};
