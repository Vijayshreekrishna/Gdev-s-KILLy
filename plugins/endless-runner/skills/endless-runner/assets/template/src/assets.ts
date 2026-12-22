/**
 * Loads the free (CC0, Poly Haven) assets: photo textures for the stream bed, banks, rock and bark, five models,
 * and the sky photo used for light and reflections. Reports progress so the title can show a loading bar.
 * In the stylised style (CONFIG.style) nothing is downloaded: made.ts builds the same set in code.
 */
import { CONFIG } from './config.ts';
import { makeAssets } from './made.ts';
import { EquirectangularReflectionMapping, LinearSRGBColorSpace, Mesh, RepeatWrapping, SRGBColorSpace, TextureLoader, type BufferGeometry, type Material, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export const TEX = ['bed', 'mud', 'ground', 'earth', 'stone', 'bark'] as const;
export const MODELS = ['bankRock', 'obstacle', 'plant', 'log', 'stump'] as const;
export interface PBR { map: Texture; normal: Texture; rough: Texture }
export interface Part { geometry: BufferGeometry; material: Material; radius: number; height: number }
export interface Assets { tex: Record<(typeof TEX)[number], PBR>; models: Record<(typeof MODELS)[number], Part[]>; sky: Texture }

export async function loadAssets(base: string, onProgress: (f: number) => void, touch = false): Promise<Assets> {
  if (CONFIG.style === 'stylised') return makeAssets(onProgress, touch);
  const tl = new TextureLoader(), gl = new GLTFLoader(), total = TEX.length * 3 + MODELS.length + 1; let done = 0;
  const tick = <T>(p: Promise<T>) => p.then((v) => { done++; onProgress(done / total); return v; });
  const tex = (url: string, srgb: boolean) => tick(tl.loadAsync(url).then((t) => { t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = srgb ? SRGBColorSpace : LinearSRGBColorSpace; t.anisotropy = 8; return t; }));
  const texP = Promise.all(TEX.map(async (id) => [id, { map: await tex(`${base}tex/${id}_diff.jpg`, true), normal: await tex(`${base}tex/${id}_nor.jpg`, false), rough: await tex(`${base}tex/${id}_rough.jpg`, false) }] as const));
  const modelP = Promise.all(MODELS.map(async (id) => {
    const g = await tick(gl.loadAsync(`${base}glb/${id}.glb`)); const parts: Part[] = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if ((o as Mesh).isMesh) { const m = o as Mesh, geo = m.geometry.clone().applyMatrix4(m.matrixWorld); geo.computeBoundingBox(); const b = geo.boundingBox!; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.computeBoundingSphere(); parts.push({ geometry: geo, material: m.material as Material, radius: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, height: b.max.y - b.min.y }); } });
    return [id, parts] as const;
  }));
  const skyP = tick(new HDRLoader().loadAsync(`${base}sky.hdr`).then((t) => { t.mapping = EquirectangularReflectionMapping; return t; }));
  const [t, m, sky] = await Promise.all([texP, modelP, skyP]);
  return { tex: Object.fromEntries(t) as Assets['tex'], models: Object.fromEntries(m) as Assets['models'], sky };
}
