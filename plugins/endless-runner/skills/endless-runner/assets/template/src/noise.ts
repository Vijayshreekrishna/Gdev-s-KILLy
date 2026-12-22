/** Small value noise for the CPU side (bank shapes, foam, props). */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ih = (i: number, j: number) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export function noise(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, fu = u * u * (3 - 2 * u), fv = v * v * (3 - 2 * v); return lerp(lerp(ih(i, j), ih(i + 1, j), fu), lerp(ih(i, j + 1), ih(i + 1, j + 1), fu), fv); }
export function fbm(x: number, y: number, o = 3) { let s = 0, a = 0.5, n = 0, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f + i * 17.1, y * f - i * 9.3); n += a; a *= 0.5; f *= 2.03; } return s / n; }
export const hash2 = ih;
