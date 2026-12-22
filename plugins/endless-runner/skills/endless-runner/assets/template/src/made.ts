/**
 * The stylised style (CONFIG.style = 'stylised'): every asset the engine asks for, made in code instead of
 * downloaded, in the same shape as loadAssets() returns, so world.ts, materials.ts and the theme need no changes.
 * - six tileable painted textures (bed pebbles, mud, grass ground, laterite earth, mossy stone, bark), each with a
 *   colour map, a normal map from its height and a roughness map;
 * - models at the sizes of the Poly Haven ones they replace: bank rocks (6), obstacle rocks (7), a fern (4 frond
 *   clusters), a log 3.05 m long along x, a stump; all bottom-centred, smooth shaded, with painted vertex colours;
 * - a sky (equirectangular, half float) with a sun where the first stretch's light comes from, glow, haze and soft
 *   clouds, used for the sky dome, lighting and reflections like a sky photo.
 * Takes well under a second; works offline. Change the colours here to restyle every game made from the template.
 */
import {
  BufferGeometry, CanvasTexture, Color, CylinderGeometry, DataTexture, DataUtils, DoubleSide, EquirectangularReflectionMapping, Float32BufferAttribute, HalfFloatType,
  IcosahedronGeometry, LinearFilter, LinearSRGBColorSpace, MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace, Vector3, type Texture,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './sim.ts';
import { THEME } from './theme.ts';
import type { Assets, Part, PBR } from './assets.ts';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- tileable noise for textures
/** Value noise that repeats every nx by ny lattice cells. */
function tile(nx: number, ny: number, seed: number) {
  const r = rng(seed), g = Float32Array.from({ length: nx * ny }, () => r()), at = (i: number, j: number) => g[(((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx)];
  return (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b); };
}
/** Fractal noise over a square texture of S pixels, repeating at its edges; sx, sy are the coarsest cell counts. */
function fbmTile(S: number, sx: number, sy: number, oct: number, seed: number) {
  const ns = Array.from({ length: oct }, (_, o) => tile(sx << o, sy << o, seed + o * 17));
  return (px: number, py: number) => { let s = 0, a = 0.5, n = 0; for (let o = 0; o < oct; o++) { s += a * ns[o]((px / S) * (sx << o), (py / S) * (sy << o)); n += a; a *= 0.5; } return s / n; };
}
/** Round pebbles on a grid of g by g cells that repeats: height and a per-pebble random value. */
function pebbles(S: number, g: number, seed: number) {
  const r = rng(seed), pts = Array.from({ length: g * g }, () => ({ x: r(), y: r(), k: r(), s: 0.32 + r() * 0.2 }));
  return (px: number, py: number) => {
    const x = (px / S) * g, y = (py / S) * g, i = Math.floor(x), j = Math.floor(y); let h = 0, k = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ci = i + di, cj = j + dj, p = pts[(((cj % g) + g) % g) * g + (((ci % g) + g) % g)], d = Math.hypot(ci + p.x - x, cj + p.y - y) / p.s; const v = Math.sqrt(Math.max(0, 1 - d * d)); if (v > h) { h = v; k = p.k; } }
    return [h, k];
  };
}
type Rgb = [number, number, number];
const hex = (c: string): Rgb => { const k = new Color(c); return [k.r, k.g, k.b]; }, mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Paints one material: f(px, py) gives height 0..1, colour (linear 0..1) and roughness. */
function paint(S: number, f: (px: number, py: number) => { h: number; c: Rgb; r: number }, bump: number): PBR {
  const H = new Float32Array(S * S), C = new Float32Array(S * S * 3), R = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = f(x, y), i = y * S + x; H[i] = o.h; C[i * 3] = o.c[0]; C[i * 3 + 1] = o.c[1]; C[i * 3 + 2] = o.c[2]; R[i] = o.r; }
  const canvas = (fill: (d: Uint8ClampedArray, i: number, x: number, y: number) => void, srgb: boolean) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d')!, img = cx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; fill(img.data, i, x, y); img.data[i * 4 + 3] = 255; }
    cx.putImageData(img, 0, 0); const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = srgb ? SRGBColorSpace : LinearSRGBColorSpace; t.anisotropy = 8; return t;
  };
  const toS = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055), h = (x: number, y: number) => H[(((y % S) + S) % S) * S + (((x % S) + S) % S)];
  const map = canvas((d, i) => { d[i * 4] = toS(C[i * 3]); d[i * 4 + 1] = toS(C[i * 3 + 1]); d[i * 4 + 2] = toS(C[i * 3 + 2]); }, true);
  const normal = canvas((d, i, x, y) => { const nx = (h(x - 1, y) - h(x + 1, y)) * bump, ny = (h(x, y + 1) - h(x, y - 1)) * bump, l = Math.hypot(nx, ny, 1); d[i * 4] = 127.5 + 127.5 * nx / l; d[i * 4 + 1] = 127.5 + 127.5 * ny / l; d[i * 4 + 2] = 127.5 + 127.5 / l; }, false);
  const rough = canvas((d, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 * clamp(R[i]); }, false);
  return { map, normal, rough };
}
/** Soft painterly steps: pull a value toward a few levels. */
const steps = (v: number, n = 6, k = 0.45) => lerp(v, Math.round(v * n) / n, k);

function textures(S: number): Assets['tex'] {
  const n1 = fbmTile(S, 4, 4, 5, 11), n2 = fbmTile(S, 8, 8, 4, 23), fine = fbmTile(S, 32, 32, 2, 37), streak = fbmTile(S, 64, 4, 3, 41), grain = fbmTile(S, 8, 64, 3, 43);
  const peb = pebbles(S, 16, 5), grit = pebbles(S, 40, 6), stones = pebbles(S, 14, 9);
  return {
    // gravel: small pebbles of mixed tones in a gritty bed, low contrast so it reads as a stream floor, not dots
    bed: paint(S, (x, y) => { const [h, k] = peb(x, y), [h2, k2] = grit(x, y), n = n1(x, y), top = Math.max(h, h2 * 0.7), kk = h > h2 * 0.7 ? k : k2;
      const c = mix(mix(hex('#6a6356'), hex('#948b78'), kk), hex('#76654f'), smooth(0.45, 0.85, n) * 0.6); return { h: top * 0.7 + n * 0.3, c: mix(hex('#4a4236'), c, 0.45 + 0.55 * smooth(0, 0.5, top)).map((v) => v * (0.88 + 0.24 * fine(x, y))) as Rgb, r: lerp(0.95, 0.7, top) }; }, 5),
    mud: paint(S, (x, y) => { const n = n1(x, y), d = fine(x, y); return { h: n * 0.7 + d * 0.3, c: mix(hex('#3b2c20'), hex('#6a523c'), steps(n)).map((v) => v * (0.9 + 0.2 * d)) as Rgb, r: 0.75 + 0.2 * n }; }, 3),
    ground: paint(S, (x, y) => { const n = n1(x, y), b = streak(x, y), p = n2(x, y), t = steps(clamp(n * 0.6 + b * 0.6 - 0.1)); return { h: b * 0.6 + n * 0.4, c: mix(mix(hex('#2f4a22'), hex('#7d9c45'), t), hex('#6b5a35'), smooth(0.62, 0.8, p) * 0.6), r: 0.85 }; }, 4),
    earth: paint(S, (x, y) => { const n = n1(x, y), [h, k] = stones(x, y), d = fine(x, y); const c = mix(mix(hex('#6e321d'), hex('#b5653a'), steps(n)), mix(hex('#4a3a30'), hex('#8a7a6a'), k), smooth(0.1, 0.4, h) * 0.8); return { h: n * 0.5 + h * 0.5, c: c.map((v) => v * (0.9 + 0.2 * d)) as Rgb, r: 0.9 - h * 0.2 }; }, 5),
    stone: paint(S, (x, y) => { const n = n1(x, y), m = n2(x, y), d = fine(x, y), ridge = 1 - Math.abs(n * 2 - 1); const c = mix(mix(hex('#5e5d58'), hex('#a8a59b'), steps(ridge * 0.7 + d * 0.3)), hex('#4f6a2c'), smooth(0.55, 0.75, m) * 0.85); return { h: ridge * 0.6 + d * 0.4, c, r: lerp(0.9, 0.65, m) }; }, 5),
    bark: paint(S, (x, y) => { const g = grain(x, y), n = n1(x, y), cr = smooth(0.35, 0.2, g); return { h: g, c: mix(mix(hex('#3a2a1e'), hex('#7a5f45'), steps(g)), hex('#55613a'), smooth(0.6, 0.8, n) * 0.4).map((v) => v * (1 - cr * 0.6)) as Rgb, r: 0.9 }; }, 7),
  };
}

// ---------- models
/** 3D value noise for shaping models. */
function noise3(seed: number) {
  const hsh = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.3) * 43758.5453; return s - Math.floor(s); };
  const n = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w);
    const l = (dx: number, dy: number, dz: number) => hsh(i + dx, j + dy, k + dz); return lerp(lerp(lerp(l(0, 0, 0), l(1, 0, 0), a), lerp(l(0, 1, 0), l(1, 1, 0), a), b), lerp(lerp(l(0, 0, 1), l(1, 0, 1), a), lerp(l(0, 1, 1), l(1, 1, 1), a), b), c); };
  return (x: number, y: number, z: number) => n(x, y, z) * 0.6 + n(x * 2.1, y * 2.1, z * 2.1) * 0.28 + n(x * 4.3, y * 4.3, z * 4.3) * 0.12;
}
/** Centre a geometry on x and z with its bottom at y = 0, and describe it as a Part. */
function part(geo: BufferGeometry, material: MeshStandardMaterial): Part {
  geo.computeBoundingBox(); const b = geo.boundingBox!; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.computeBoundingSphere();
  return { geometry: geo, material, radius: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, height: b.max.y - b.min.y };
}
/** A weathered boulder of about w by h by d metres: lumpy, flatter underneath, moss on the top faces. */
function boulder(w: number, h: number, d: number, seed: number, mat: MeshStandardMaterial, detail = 4) {
  const base = new IcosahedronGeometry(1, detail); base.deleteAttribute('normal'); base.deleteAttribute('uv');
  const geo = mergeVertices(base), p = geo.attributes.position, n3 = noise3(seed), v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = 0.78 + 0.45 * n3(v.x * 1.3 + 5, v.y * 1.3, v.z * 1.3) + 0.06 * n3(v.x * 6, v.y * 6, v.z * 6);
    v.multiplyScalar(k); if (v.y < -0.25) v.y = -0.25 + (v.y + 0.25) * 0.3; // a flat-ish underside to sit on
    p.setXYZ(i, v.x * w / 2, v.y * h / 1.2, v.z * d / 2);
  }
  geo.computeVertexNormals();
  // the stone texture, projected along each vertex's main axis; vertex colours tint it (moss on top, darker below)
  const nr = geo.attributes.normal, col: number[] = [], uv: number[] = [], light = hex('#e6e2d8'), dark = hex('#8a857a'), moss = hex('#8fae5a');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)), az = Math.abs(nr.getZ(i));
    uv.push(...(ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y]).map((v) => v * 0.6));
    const up = nr.getY(i), m = smooth(0.45, 0.85, up) * smooth(0.35, 0.65, n3(x * 1.7, y * 1.7 + 9, z * 1.7)), c = mix(mix(dark, light, smooth(-0.6, 0.4, up) * (0.6 + 0.4 * n3(x * 3, y * 3, z * 3))), moss, m); col.push(...c);
  }
  geo.setAttribute('color', new Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return part(geo, mat);
}
/** One cluster of fern fronds: an arched stem with pairs of narrow leaflets that shrink toward the tip; about 0.9 m across and 0.4 m tall. */
function fronds(seed: number, mat: MeshStandardMaterial) {
  const r = rng(seed), pos: number[] = [], col: number[] = [];
  const tri = (a: number[], b: number[], c: number[], ca: Rgb, cb: Rgb) => { pos.push(...a, ...b, ...c); col.push(...ca, ...cb, ...cb); };
  for (let f = 0; f < 7; f++) {
    const a = (f / 7) * Math.PI * 2 + r() * 0.5, L = 0.38 + r() * 0.12, rise = 0.3 + r() * 0.1, N = 14, fx = Math.cos(a), fz = Math.sin(a), sx = -fz, sz = fx;
    const at = (t: number) => [fx * t * L, rise * Math.sin(t * Math.PI * 0.85) * (1 - t * 0.35), fz * t * L];
    for (let i = 1; i < N; i++) {
      const t = i / N, p = at(t), q = at(t + 0.7 / N), len = 0.11 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) * (1 - t * 0.5), dark = mix(hex('#1f3616'), hex('#3c5e24'), t), tip = mix(hex('#3f6526'), hex('#7a9e44'), t * (0.7 + 0.3 * r()));
      for (const s of [-1, 1]) { const end = [p[0] + (sx * s + fx * 0.35) * len, p[1] - len * 0.45, p[2] + (sz * s + fz * 0.35) * len]; tri(p, q, end, dark, tip); }
    }
    const b0 = at(0), b1 = at(1); tri([b0[0] + sx * 0.006, b0[1], b0[2] + sz * 0.006], [b0[0] - sx * 0.006, b0[1], b0[2] - sz * 0.006], b1, hex('#2a4019'), hex('#4c6e2c'));
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return part(g, mat);
}
function models(tex: Assets['tex']): Assets['models'] {
  const stone = new MeshStandardMaterial({ map: tex.stone.map, normalMap: tex.stone.normal, roughnessMap: tex.stone.rough, vertexColors: true, roughness: 1 }), leaf = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });
  const bark = new MeshStandardMaterial({ map: tex.bark.map, normalMap: tex.bark.normal, roughnessMap: tex.bark.rough, roughness: 1 });
  const bank: [number, number, number][] = [[2.24, 1.47, 3.37], [2.66, 1.26, 3.26], [2.11, 1.1, 2.08], [2.13, 1.77, 1.96], [1.81, 1.2, 3], [2.13, 1.26, 2.76]];
  const obst: [number, number, number][] = [[1.21, 0.53, 0.98], [1.63, 0.61, 1.01], [1.58, 0.74, 1.44], [2.09, 1.26, 1.14], [2.2, 0.77, 1.55], [1.95, 1.31, 1.53], [1.69, 0.74, 1.22]];
  // the log: a trunk 3.05 m long along x, lying on the ground
  const log = new CylinderGeometry(0.135, 0.15, 3.05, 14, 8); { const p = log.attributes.position, n3 = noise3(3); for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.12 * (n3(p.getX(i) * 4, y * 2, p.getZ(i) * 4) - 0.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } const uv = log.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 6); log.rotateZ(Math.PI / 2); log.computeVertexNormals(); }
  // the stump: a short flared trunk with roots
  const trunk = new CylinderGeometry(0.42, 0.55, 0.57, 18, 3); trunk.translate(0, 0.285, 0); const roots: BufferGeometry[] = [trunk];
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3, rt = new CylinderGeometry(0.05, 0.13, 0.55, 8); rt.rotateZ(Math.PI / 2 - 0.35); rt.translate(0.45, 0.08, 0); rt.rotateY(a); roots.push(rt); }
  const stump = mergeGeometries(roots.map((g) => g.toNonIndexed())); stump.computeVertexNormals();
  return {
    bankRock: bank.map(([w, h, d], i) => boulder(w, h, d, 10 + i, stone)),
    obstacle: obst.map(([w, h, d], i) => boulder(w, h, d, 40 + i, stone, 3)),
    plant: [0, 1, 2, 3].map((i) => fronds(70 + i, leaf)),
    log: [part(log, bark)],
    stump: [part(stump, bark)],
  };
}

// ---------- sky
/** A sky like a photo: blue overhead, bright haze at the horizon, the sun where the first stretch's light comes from, soft clouds. */
function sky(): Texture {
  const W = 512, H = 256, data = new Uint16Array(W * H * 4), L = THEME.looks[0], sun = new Vector3(...L.sunDir).normalize(), cloud = fbmTile(W, 8, 4, 5, 77);
  // overhead: the first stretch's sky light, leaning a little blue (a saturated blue would tint every wet surface)
  const top = mix(hex(L.hemi).map((v) => v * 0.75) as Rgb, hex('#4a78b5'), 0.35), haze = mix(hex(L.fog), hex('#e8eef2'), 0.55), ground = mix(hex(L.hemiG), hex('#000000'), 0.4), sunC = hex(L.sun), d = new Vector3();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const el = ((j + 0.5) / H - 0.5) * Math.PI, ph = ((i + 0.5) / W - 0.5) * Math.PI * 2; d.set(Math.cos(ph) * Math.cos(el), Math.sin(el), Math.sin(ph) * Math.cos(el));
    const up = d.y, sd = Math.max(0, d.dot(sun)); let c: Rgb;
    if (up >= 0) {
      c = mix(haze, top, smooth(0, 0.55, up)).map((v) => v * 1.1) as Rgb;
      const cl = smooth(0.5, 0.75, cloud(i, j * 2)) * smooth(0.02, 0.15, up) * (1 - smooth(0.5, 0.9, up));
      c = mix(c, mix([0.95, 0.96, 0.98], [0.62, 0.65, 0.7], smooth(0.6, 0.85, cloud(i + 7, j * 2 + 3))), cl * 0.85).map((v, k) => v + cl * sunC[k] * Math.pow(sd, 6) * 0.6) as Rgb;
    } else c = mix(haze, ground, smooth(0, -0.2, up));
    const glow = Math.pow(sd, 24) * 2 + Math.pow(sd, 4) * 0.25, disk = sd > 0.9994 ? 60 : 0;
    const o = (j * W + i) * 4; for (let k = 0; k < 3; k++) data[o + k] = DataUtils.toHalfFloat(Math.min(6e4, c[k] + sunC[k] * (glow + disk))); data[o + 3] = DataUtils.toHalfFloat(1);
  }
  const t = new DataTexture(data, W, H, RGBAFormat, HalfFloatType); t.mapping = EquirectangularReflectionMapping; t.magFilter = t.minFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = LinearSRGBColorSpace; t.needsUpdate = true;
  return t;
}

/** Everything the engine needs, made in code. Reports progress in a few steps so the loading bar still moves. */
export async function makeAssets(onProgress: (f: number) => void, touch = false): Promise<Assets> {
  const tick = () => new Promise<void>((ok) => setTimeout(ok, 0));
  onProgress(0.1); await tick();
  const tex = textures(touch ? 256 : 512); onProgress(0.6); await tick();
  const m = models(tex); onProgress(0.85); await tick();
  const s = sky(); onProgress(1);
  return { tex, models: m, sky: s };
}
