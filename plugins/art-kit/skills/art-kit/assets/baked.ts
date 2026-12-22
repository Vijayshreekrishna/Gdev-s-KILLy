/**
 * The baked art (made by the art kit from 3D models, see public/art/CREDITS.md): loads public/art/art.json and every
 * sprite in it. Each sprite knows its size, its foot point (ax, ay: where the object's base sits), how many pixels it
 * has per metre (ppm) and named marks, all in sprite pixels. If a picture is missing, ART has no entry for it and the
 * game draws its own fallback.
 */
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

/** canvas 2D: draw sprite k with its foot point at (x, y), s screen pixels per sprite pixel; flip mirrors it */
export function spr(c: CanvasRenderingContext2D, k: string, x: number, y: number, s: number, flip = false) {
  const a = ART[k]; if (!a) return false;
  if (flip) { c.save(); c.translate(x, y); c.scale(-1, 1); c.drawImage(a.img, -a.ax * s, -a.ay * s, a.w * s, a.h * s); c.restore(); }
  else c.drawImage(a.img, x - a.ax * s, y - a.ay * s, a.w * s, a.h * s);
  return true;
}
/** the scale for a sprite when the game shows pxPerMetre screen pixels per metre */
export const scaleFor = (k: string, pxPerMetre: number) => pxPerMetre / (ART[k]?.ppm ?? pxPerMetre);
/** where a sprite's mark lands when drawn with spr(k, x, y, s) */
export function mark(k: string, m: string, x: number, y: number, s: number): [number, number] {
  const a = ART[k], p = a?.marks?.[m]; if (!a || !p) return [x, y];
  return [x + (p[0] - a.ax) * s, y + (p[1] - a.ay) * s];
}
/** the scale that fits sprite k inside w x h */
export const fitS = (k: string, w: number, h: number) => { const a = ART[k]; return a ? Math.min(w / a.w, h / a.h) : 1; };
/** a tiling pattern from a sprite */
const pats = new Map<string, CanvasPattern>();
export function pattern(c: CanvasRenderingContext2D, k: string) { let p = pats.get(k); if (!p && ART[k]) { p = c.createPattern(ART[k].img, 'repeat')!; pats.set(k, p); } return p ?? null; }
