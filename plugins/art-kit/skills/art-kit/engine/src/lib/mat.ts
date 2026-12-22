/** Materials: physically based, tuned to read well small (a little clearcoat and sheen go a long way). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const TL = new THREE.TextureLoader(), cache = new Map<string, THREE.Texture>();
function tx(url: string, srgb: boolean, rep: [number, number]) {
  const key = `${url}|${rep}`; let t = cache.get(key);
  if (!t) { t = TL.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t); }
  return t;
}
/** wait until every texture asked for so far has loaded */
export async function texturesReady() { await Promise.all([...cache.values()].map((t) => new Promise<void>((ok) => { const img = t.image as HTMLImageElement | undefined; if (img && img.complete && img.naturalWidth) ok(); else { const check = () => { const i = t.image as HTMLImageElement | undefined; if (i && i.complete && i.naturalWidth) ok(); else setTimeout(check, 30); }; check(); } }))); }
/** a Poly Haven texture set as map / normalMap / roughnessMap */
export function texSet(id: string, rep: [number, number] = [1, 1], opts: { color?: boolean; normal?: boolean; rough?: boolean } = {}) {
  const b = `/assets/tex/${id}/`, o: Partial<THREE.MeshPhysicalMaterialParameters> = {};
  if (opts.color !== false) o.map = tx(b + 'diff.jpg', true, rep);
  if (opts.normal !== false) o.normalMap = tx(b + 'nor.jpg', false, rep);
  if (opts.rough !== false) o.roughnessMap = tx(b + 'rough.jpg', false, rep);
  return o;
}
const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);

export const M = {
  steel: (rough = 0.26, col = '#d4d8de') => P({ color: col, metalness: 1, roughness: rough, anisotropy: 0.5, clearcoat: 0.2 }),
  alu: (rough = 0.4) => P({ color: '#c8ccd0', metalness: 1, roughness: rough }),
  brass: (rough = 0.3) => P({ color: '#d8a848', metalness: 1, roughness: rough }),
  darkMetal: (rough = 0.45) => P({ color: '#26262a', metalness: 0.8, roughness: rough }),
  paintMetal: (col: string, rough = 0.4) => P({ color: col, metalness: 0.3, roughness: rough, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
  glass: (tint = '#eef6f8', op = 0.22) => P({ color: tint, metalness: 0, roughness: 0.04, transparent: true, opacity: op, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide }),
  clay: (col = '#b8622e') => P({ color: col, roughness: 0.88, ...texSet('clay_plaster', [1, 1], { color: false }), normalScale: new THREE.Vector2(0.6, 0.6) }),
  plastic: (col: string, rough = 0.35) => P({ color: col, roughness: rough, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
  rubber: (col = '#1e1e20') => P({ color: col, roughness: 0.85 }),
  cloth: (col: string, tex?: string, rep: [number, number] = [2, 2]) => P({ color: col, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.35), sheenRoughness: 0.55, ...(tex ? texSet(tex, rep, { color: false }) : {}), normalScale: new THREE.Vector2(0.5, 0.5) }),
  skin: (col: string) => P({ color: col, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ffb090'), sheenRoughness: 0.6, clearcoat: 0.08 }),
  hair: (col: string) => P({ color: col, roughness: 0.55, sheen: 0.35, sheenColor: new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.12), clearcoat: 0.15, clearcoatRoughness: 0.5 }),
  eye: () => P({ color: '#fbfbf6', roughness: 0.15, clearcoat: 1 }),
  iris: (col = '#2a1a10') => P({ color: col, roughness: 0.1, clearcoat: 1 }),
  liquid: (col: string) => P({ color: col, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
  food: (col: string, rough = 0.6) => P({ color: col, roughness: rough, clearcoat: 0.15, sheen: 0.3, sheenColor: new THREE.Color('#fff0d0') }),
  tex: (id: string, rep: [number, number] = [1, 1], tint = '#ffffff', extra: THREE.MeshPhysicalMaterialParameters = {}) => P({ color: tint, ...texSet(id, rep), ...extra }),
  flat: (col: string, rough = 0.8) => P({ color: col, roughness: rough }),
  glow: (col: string, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) }),
  canvas: (cv: HTMLCanvasElement, extra: THREE.MeshPhysicalMaterialParameters = {}) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return P({ map: t, roughness: 0.6, ...extra }); },
};

/** a canvas to paint a texture on */
export function paint(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')!); return cv; }

const GL = new GLTFLoader(), models = new Map<string, Promise<THREE.Group>>();
/** a Poly Haven model, scaled as it comes (metres) */
export async function model(id: string, keep?: RegExp): Promise<THREE.Group> {
  if (!models.has(id)) models.set(id, GL.loadAsync(`/assets/models/${id}/${id}.gltf`).then((g) => g.scene));
  const g = (await models.get(id)!).clone(true);
  if (keep) { const drop: THREE.Object3D[] = []; g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !keep.test(o.name)) drop.push(o); }); for (const o of drop) o.parent!.remove(o); }
  return g;
}
