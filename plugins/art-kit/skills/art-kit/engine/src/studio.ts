/**
 * The photo studio: renders one object at a time, lit like a product shot (soft studio reflections, a key light with a
 * soft shadow on an invisible floor, a cool rim light), into a picture with a transparent background. Pictures are
 * cropped to what was drawn and remember where the object's origin (its foot point) landed, so a game can stand the
 * sprite on a spot. Every shot of one kind uses the same pixels per metre, so sprites keep their relative sizes.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface View { el?: number; az?: number }
export interface Shot {
  name: string;
  obj: THREE.Object3D;
  /** output pixels per metre */
  ppm: number;
  view?: View;
  shadow?: number; // floor shadow strength, 0 for none
  light?: 'studio' | 'street' | 'night';
  /** world points to report in sprite pixels (e.g. a pot's rim) */
  marks?: Record<string, THREE.Vector3>;
  /** do not crop: keep the frame given by this world box (for sprites that must tile or line up) */
  frame?: THREE.Box3;
  /** let pixels go slightly past the box (shadows, outlines) */
  pad?: number;
  bg?: string;
  /** tone-mapping exposure (lower for shots lit straight on, like top views) */
  exposure?: number;
}
/** the picture format: webp (small, default) or png (for engines or tools without webp) */
export const OUT = { type: 'image/webp', q: 0.9 };
export interface Baked { name: string; url: string; w: number; h: number; ax: number; ay: number; ppm?: number; marks?: Record<string, [number, number]> }

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.localClippingEnabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);
const pmrem = new THREE.PMREMGenerator(renderer);
const envRoom = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

function stage(kind: Shot['light'], shadow: number) {
  const scene = new THREE.Scene();
  scene.environment = envRoom;
  const night = kind === 'night';
  scene.environmentIntensity = night ? 0.12 : kind === 'street' ? 0.62 : 0.72;
  const key = new THREE.DirectionalLight(night ? 0x8090c0 : 0xfff2e0, night ? 0.25 : kind === 'street' ? 2.0 : 1.7);
  key.position.set(-2.2, 4, 3.2); key.castShadow = shadow > 0;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
  const sc = key.shadow.camera as THREE.OrthographicCamera; sc.left = sc.bottom = -4; sc.right = sc.top = 4; sc.near = 0.1; sc.far = 20;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(night ? 0x405080 : 0xc8dcff, night ? 0.2 : 0.9); rim.position.set(2.5, 2.2, -3); scene.add(rim);
  scene.add(new THREE.HemisphereLight(night ? 0x1a2040 : 0xfff6e8, night ? 0x080810 : 0x4a3a2a, night ? 0.15 : 0.35));
  if (shadow > 0) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: shadow }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.position.y = 0.0005; scene.add(floor);
  }
  return scene;
}

/** a camera looking at the origin from elevation el and azimuth az (degrees), orthographic */
function camFor(v: View) {
  const el = THREE.MathUtils.degToRad(v.el ?? 20), az = THREE.MathUtils.degToRad(v.az ?? 0);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  cam.position.set(Math.sin(az) * Math.cos(el) * 30, Math.sin(el) * 30, Math.cos(az) * Math.cos(el) * 30);
  if ((v.el ?? 20) >= 89.9) cam.up.set(-Math.sin(az), 0, -Math.cos(az)); // straight down: picture up = away from the viewer
  cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  return cam;
}
const corners = (b: THREE.Box3) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));

export function shoot(s: Shot): Baked {
  const scene = stage(s.light ?? 'studio', s.shadow ?? 0.3);
  if (s.bg) scene.background = new THREE.Color(s.bg);
  s.obj.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(s.obj); s.obj.updateMatrixWorld(true);
  { // aim the key light's shadow at the object, wide enough to cover it
    const bb = s.frame ?? new THREE.Box3().setFromObject(s.obj, true), c = bb.getCenter(new THREE.Vector3()), R = bb.getSize(new THREE.Vector3()).length() * 0.6 + 0.5;
    const key = scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight && (o as THREE.DirectionalLight).castShadow) as THREE.DirectionalLight | undefined;
    if (key) { const dir = key.position.clone().normalize(); key.target.position.copy(c); key.position.copy(c).addScaledVector(dir, R * 2 + 2); const sc = key.shadow.camera as THREE.OrthographicCamera; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 0.05; sc.far = R * 5 + 6; sc.updateProjectionMatrix(); key.shadow.mapSize.set(R > 6 ? 4096 : 2048, R > 6 ? 4096 : 2048); }
  }
  const cam = camFor(s.view ?? {}), inv = cam.matrixWorldInverse;
  // frame: the object's box (or the given one) in camera space, plus a margin for shadows
  const box = s.frame ?? new THREE.Box3().setFromObject(s.obj, true);
  const cb = new THREE.Box3(); for (const p of corners(box)) cb.expandByPoint(p.applyMatrix4(inv));
  const pad = s.pad ?? (s.frame ? 0 : 0.12);
  if (!s.frame) { cb.min.x -= pad; cb.max.x += pad; cb.min.y -= pad * 0.6; cb.max.y += pad * 0.3; }
  cam.left = cb.min.x; cam.right = cb.max.x; cam.top = cb.max.y; cam.bottom = cb.min.y; cam.updateProjectionMatrix();
  const W = Math.max(2, Math.round((cb.max.x - cb.min.x) * s.ppm)), H = Math.max(2, Math.round((cb.max.y - cb.min.y) * s.ppm));
  renderer.setSize(W, H, false);
  renderer.toneMappingExposure = s.exposure ?? 1;
  renderer.render(scene, cam);
  scene.remove(s.obj);
  // where the origin and marks land, in pixels
  const px = (p: THREE.Vector3) => { const q = p.clone().project(cam); return [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H] as [number, number]; };
  const o = px(new THREE.Vector3(0, 0, 0));
  const marks: Record<string, [number, number]> = {}; for (const [k, v] of Object.entries(s.marks ?? {})) marks[k] = px(v);
  // crop to what was drawn (unless framed)
  const src = renderer.domElement; let x0 = 0, y0 = 0, x1 = W, y1 = H;
  if (!s.frame) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0);
    const a = g.getImageData(0, 0, W, H).data; x0 = W; y0 = H; x1 = 0; y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) { x0 = 0; y0 = 0; x1 = 2; y1 = 2; console.warn('empty sprite ' + s.name); }
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W, x1 + 3); y1 = Math.min(H, y1 + 3);
  }
  const out = document.createElement('canvas'); out.width = x1 - x0; out.height = y1 - y0; out.getContext('2d')!.drawImage(src, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  for (const k in marks) marks[k] = [+(marks[k][0] - x0).toFixed(1), +(marks[k][1] - y0).toFixed(1)];
  return { name: s.name, url: out.toDataURL(OUT.type, OUT.q), w: out.width, h: out.height, ax: +(o[0] - x0).toFixed(1), ay: +(o[1] - y0).toFixed(1), ppm: s.ppm, marks: s.marks ? marks : undefined };
}

/** a cartoon outline: a dark shell pushed out along the normals, drawn from the inside */
export function outline(root: THREE.Object3D, width = 0.008, color = 0x2a160c) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${width.toFixed(4)};`); };
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.noOutline) meshes.push(m); });
  for (const m of meshes) {
    const sh = new THREE.Mesh(m.geometry, mat); sh.userData = { isOutline: true, noShadow: true, noOutline: true };
    sh.position.copy(m.position); sh.quaternion.copy(m.quaternion); sh.scale.copy(m.scale); m.parent!.add(sh);
  }
  return root;
}
export { renderer };
