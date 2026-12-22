/**
 * The baked art (made by the art kit from 3D models, see public/art/CREDITS.md) for PixiJS: loads public/art/art.json
 * and every sprite in it. Each sprite knows its size, its foot point (ax, ay), its pixels per metre (ppm) and named
 * marks, in sprite pixels. If a picture is missing, tex() returns null and the game draws its own fallback.
 */
import { Sprite, Texture } from 'pixi.js';

export interface Spr { img: HTMLImageElement; w: number; h: number; ax: number; ay: number; ppm?: number; marks?: Record<string, [number, number]> }
type Meta = Record<string, Omit<Spr, 'img'> & { ext?: string }>;

/** where the game loads the pictures from (public/art/ in a Vite project) */
const ART_URL = './art/';
export const ART: Record<string, Spr> = {};
export let artReady = false;
export const loadArt = (async () => {
  try {
    const meta = (await (await fetch(ART_URL + 'art.json')).json()) as Meta;
    await Promise.all(Object.entries(meta).map(async ([k, m]) => {
      const img = new Image(); img.src = `${ART_URL}${k}.${m.ext ?? 'webp'}`; img.decoding = 'async';
      try { await img.decode(); } catch { return; }
      ART[k] = { img, ...m };
    }));
  } catch { /* no art: the drawn pictures are used */ }
  artReady = true;
})();

const texs = new Map<string, Texture>();
/** the texture of sprite k, or null if it is not there */
export function tex(k: string) { const a = ART[k]; if (!a) return null; let t = texs.get(k); if (!t) { t = Texture.from(a.img); texs.set(k, t); } return t; }
/** the anchor that puts sprite k's foot point at the Sprite's position */
export const anchorOf = (k: string): [number, number] => { const a = ART[k]; return a ? [a.ax / a.w, a.ay / a.h] : [0.5, 1]; };
/** a Pixi Sprite of k standing on its foot point, sized for pxPerMetre screen pixels per metre (null if missing) */
export function sprite(k: string, pxPerMetre: number) {
  const t = tex(k); if (!t) return null; const s = new Sprite(t), [ax, ay] = anchorOf(k); s.anchor.set(ax, ay); s.scale.set(pxPerMetre / (ART[k].ppm ?? pxPerMetre)); return s;
}
/** where a mark of k lands, relative to the foot point, at pxPerMetre */
export function mark(k: string, m: string, pxPerMetre: number): [number, number] {
  const a = ART[k], p = a?.marks?.[m]; if (!a || !p) return [0, 0]; const s = pxPerMetre / (a.ppm ?? pxPerMetre);
  return [(p[0] - a.ax) * s, (p[1] - a.ay) * s];
}
