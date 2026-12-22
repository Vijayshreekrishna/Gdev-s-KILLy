/** Geometry helpers for building props and people from smooth parts. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function mesh(g: THREE.BufferGeometry, m: THREE.Material, p?: THREE.Vector3 | [number, number, number], r?: [number, number, number], s?: [number, number, number] | number) {
  const o = new THREE.Mesh(g, m);
  if (p) Array.isArray(p) ? o.position.set(...p) : o.position.copy(p);
  if (r) o.rotation.set(...r);
  if (s !== undefined) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s);
  return o;
}
export const group = (...kids: THREE.Object3D[]) => { const g = new THREE.Group(); for (const k of kids) g.add(k); return g; };
/** a capsule from a to b */
export function limb(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, r2 = r) {
  const len = a.distanceTo(b);
  const g = r2 === r ? new THREE.CapsuleGeometry(r, len, 8, 20) : taperCapsule(r, r2, len);
  const o = new THREE.Mesh(g, m); o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return o;
}
/** a capsule whose ends have different radii (r at the bottom, r2 at the top) */
function taperCapsule(r: number, r2: number, len: number) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.cos(a) * r, -len / 2 + Math.sin(a) * r)); }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.cos(a) * r2, len / 2 + Math.sin(a) * r2)); }
  return new THREE.LatheGeometry(pts, 24);
}
/** a solid of revolution from [radius, height] points, bottom to top */
export function lathe(pts: [number, number][], seg = 40, smooth = true) {
  let p = pts.map(([r, y]) => new THREE.Vector2(r, y));
  if (smooth && p.length > 2) p = new THREE.SplineCurve(p).getPoints(p.length * 6);
  const g = new THREE.LatheGeometry(p, seg); g.computeVertexNormals(); return g;
}
/** a lathe with a wall: outside profile then back down inside, so open containers have thickness */
export function vessel(pts: [number, number][], wall: number, seg = 48) {
  const out = pts.map(([r, y]) => new THREE.Vector2(r, y));
  const top = out[out.length - 1];
  const lip: THREE.Vector2[] = [new THREE.Vector2(top.x - wall * 0.5, top.y + wall * 0.35)];
  const inn = out.slice().reverse().map((v, i, a) => new THREE.Vector2(Math.max(0.0005, v.x - wall), i === a.length - 1 ? v.y + wall : v.y));
  const g = new THREE.LatheGeometry([new THREE.Vector2(0.0005, out[0].y), ...out, ...lip, ...inn, new THREE.Vector2(0.0005, out[0].y + wall)], seg);
  g.computeVertexNormals(); return g;
}
export const rbox = (w: number, h: number, d: number, r = 0.01, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
export const sph = (r: number, ws = 32, hs = 24) => new THREE.SphereGeometry(r, ws, hs);
export const cyl = (rt: number, rb: number, h: number, seg = 32, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const tor = (R: number, r: number, arc = Math.PI * 2, rs = 12, ts = 40) => new THREE.TorusGeometry(R, r, rs, ts, arc);
/** a tube along points */
export function tube(pts: THREE.Vector3[], r: number, seg = 40) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 10, false); }
/** an extruded 2D outline (x right, y up), centred in depth */
export function extrude(shape: [number, number][], depth: number, bevel = 0.01) {
  const s = new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 24 });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return g;
}
/** scale a model so its largest size is `size` metres, and stand it on y=0 centred */
export function fit(o: THREE.Object3D, size: number, axis: 'max' | 'y' | 'x' = 'max') {
  const b = new THREE.Box3().setFromObject(o, true), s = b.getSize(V());
  const k = size / (axis === 'y' ? s.y : axis === 'x' ? s.x : Math.max(s.x, s.y, s.z)); o.scale.multiplyScalar(k);
  const b2 = new THREE.Box3().setFromObject(o, true), c = b2.getCenter(V()); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y;
  const g = new THREE.Group(); g.add(o); return g;
}
/** a seeded random */
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
