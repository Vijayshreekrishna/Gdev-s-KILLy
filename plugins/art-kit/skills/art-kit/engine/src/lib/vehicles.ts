/**
 * Street traffic, built facing +x (shoot from the front, az 0, to see the left side; az 180 for the right side):
 * an auto rickshaw, a scooter with a rider, a city bus and a small hatchback. Sizes in metres.
 */
import * as THREE from 'three';
import { M, paint, texSet } from './mat.ts';
import { mesh, group, rbox, cyl, sph, extrude, tube, V, lathe } from './geo.ts';
import { person, type Person } from './people.ts';

export function wheel(r: number, w: number, hub = '#c8ccd0') {
  const g = group(mesh(new THREE.TorusGeometry(r * 0.78, r * 0.24, 16, 40), M.rubber('#1c1c1e')), mesh(cyl(r * 0.6, r * 0.6, w * 0.6, 32), M.steel(0.3, hub), [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(cyl(r * 0.2, r * 0.2, w * 0.7, 20), M.darkMetal(), [0, 0, 0], [Math.PI / 2, 0, 0]));
  g.children[0].scale.z = w / (r * 0.48); return g;
}

/** a curved, stitched canopy roof (rexine over a frame), along x, centred at y=1.72 */
function hood(len: number, wid: number, col: string, trim: string) {
  const g = new THREE.Group(), cm = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.78, clearcoat: 0.08, clearcoatRoughness: 0.6, envMapIntensity: 0.45, ...texSet('denim_fabric', [3, 2], { color: false }), normalScale: new THREE.Vector2(0.35, 0.35) });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(wid / 2, wid / 2, len, 40, 1, false, 0, Math.PI), cm); shell.rotation.z = Math.PI / 2; shell.scale.set(1, 1, 1); shell.scale.x = 0.28; g.add(shell);
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(wid / 2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), cm, [s * len / 2, 0, 0], undefined, [0.3, 0.28, 1]));
  for (const x of [-len * 0.3, 0, len * 0.3]) g.add(mesh(new THREE.TorusGeometry(wid / 2, 0.012, 6, 40, Math.PI), M.paintMetal(trim, 0.5), [x, 0, 0], [0, Math.PI / 2, 0], [1, 0.28, 1]));
  g.add(mesh(rbox(len, 0.05, wid + 0.02, 0.02), M.paintMetal(trim, 0.5), [0, -0.02, 0]));
  for (const z of [-1, 1]) g.add(mesh(cyl(0.03, 0.03, len + 0.02, 10), M.rubber(), [0, 0.01, z * (wid / 2 + 0.005)], [0, 0, Math.PI / 2]));
  g.position.set(-0.22, 1.7, 0); return g;
}

export function autoRickshaw(body = '#1f7a3a', canopy = '#f0c020') {
  const g = new THREE.Group(), bm = M.paintMetal(body, 0.3), cm = M.paintMetal(canopy, 0.35), blk = M.paintMetal('#1a1a1a', 0.5);
  // floor tub and rear body
  g.add(mesh(rbox(1.75, 0.42, 1.2, 0.1), bm, [-0.25, 0.5, 0]));
  g.add(mesh(rbox(0.35, 0.6, 1.24, 0.12), bm, [-1.05, 0.62, 0]));
  // front cowl: a narrow nose
  g.add(mesh(extrude([[0, 0], [0.42, 0], [0.5, 0.25], [0.48, 0.75], [0.3, 0.95], [0, 1.0]], 0.62, 0.05), bm, [0.58, 0.32, 0]));
  g.add(mesh(sph(0.075, 24, 16), M.glass('#fff6d0', 0.9), [1.07, 0.88, 0], undefined, [0.5, 1, 1]));
  g.add(mesh(cyl(0.085, 0.085, 0.03, 24), M.steel(0.2), [1.06, 0.88, 0], [0, 0, Math.PI / 2]));
  // canopy: roof, rear hood, pillars, windscreen
  g.add(hood(2.05, 1.34, canopy, body), );
  for (const z of [-1, 1]) g.add(group(mesh(cyl(0.012, 0.012, 0.2, 8), blk, [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(cyl(0.06, 0.06, 0.02, 20), M.steel(0.1), [0, 0, z * 0.11], [Math.PI / 2, 0, 0])).translateX(0.72).translateY(1.32).translateZ(z * 0.68));
  g.add(mesh(extrude([[-0.5, 0], [0.45, 0], [0.45, 0.9], [-0.25, 0.9], [-0.5, 0.6]], 1.3, 0.04), cm, [-0.75, 0.82, 0]));
  g.add(mesh(rbox(0.6, 0.06, 1.3, 0.02), blk, [-0.75, 0.86, 0]));
  for (const z of [-0.6, 0.6]) g.add(mesh(cyl(0.022, 0.022, 0.95, 12), blk, [0.62, 1.22, z], [0, 0, -0.22]));
  g.add(mesh(rbox(0.04, 0.6, 1.1, 0.02), M.glass('#c8dce8', 0.35), [0.66, 1.3, 0], [0, 0, -0.22]));
  g.add(mesh(rbox(0.05, 0.1, 1.2, 0.02), blk, [0.74, 1.66, 0]));
  // seat, handlebar, mirrors
  g.add(mesh(rbox(0.5, 0.14, 1.05, 0.05), M.plastic('#2a1a14', 0.6), [-0.55, 0.82, 0]));
  g.add(mesh(rbox(0.2, 0.36, 1.05, 0.06), M.plastic('#2a1a14', 0.6), [-0.82, 0.98, 0]));
  g.add(mesh(rbox(0.32, 0.12, 0.5, 0.04), M.plastic('#2a1a14', 0.6), [0.15, 0.85, 0]));
  g.add(mesh(tube([V(0.55, 1.08, -0.32), V(0.62, 1.1, 0), V(0.55, 1.08, 0.32)], 0.018, 16), M.darkMetal()));
  for (const z of [-0.36, 0.36]) g.add(mesh(cyl(0.05, 0.05, 0.015, 16), M.steel(0.1), [0.7, 1.28, z * 1.6], [0, 0, Math.PI / 2]));
  // stripe and number plate (made-up number)
  g.add(mesh(rbox(1.7, 0.05, 1.22, 0.02), M.paintMetal('#e8e0c8', 0.4), [-0.25, 0.72, 0]));
  const plate = paint(256, 64, (c) => { c.fillStyle = '#f2f2ea'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#1a1a1a'; c.font = 'bold 40px Arial'; c.textAlign = 'center'; c.fillText('TP 09 C 2046', 128, 47); });
  g.add(mesh(new THREE.PlaneGeometry(0.3, 0.075), M.canvas(plate), [1.0, 0.5, 0.0], [0, Math.PI / 2, 0]));
  // wheels: one at the front, two at the back
  const r = 0.21; g.add(mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 30, Math.PI), bm, [0.85, 0.24, 0], [0, 0, 0]));
  const fw = wheel(r, 0.12); fw.position.set(0.85, r, 0); g.add(fw);
  for (const z of [-0.56, 0.56]) { const w = wheel(r, 0.12); w.position.set(-0.85, r, z); g.add(w); }
  return g;
}

export function scooter(rider: Person | null, col = '#c83a2a') {
  const g = new THREE.Group(), pm = M.paintMetal(col, 0.3);
  g.add(mesh(extrude([[0.1, 0.25], [0.45, 0.3], [0.62, 0.9], [0.55, 1.0], [0.42, 0.95], [0.3, 0.45], [0.1, 0.4]], 0.32, 0.04), pm, [0, 0, 0]));
  g.add(mesh(rbox(0.6, 0.1, 0.28, 0.04), M.darkMetal(0.6), [-0.05, 0.3, 0]));
  g.add(mesh(sph(0.3, 32, 20), pm, [-0.45, 0.48, 0], undefined, [1.3, 0.8, 0.75]));
  g.add(mesh(rbox(0.6, 0.1, 0.28, 0.05), M.plastic('#1e1a18', 0.5), [-0.38, 0.72, 0]));
  g.add(mesh(tube([V(0.56, 1.08, -0.3), V(0.6, 1.12, 0), V(0.56, 1.08, 0.3)], 0.02, 16), M.darkMetal()));
  g.add(mesh(sph(0.06, 20, 14), M.glass('#fff6d0', 0.9), [0.66, 1.0, 0]));
  for (const x of [0.55, -0.6]) { const w = wheel(0.2, 0.1); w.position.set(x, 0.2, 0); g.add(w); }
  if (rider) { const p = person(rider, 'calm', { kind: 'ride' }); p.rotation.y = Math.PI / 2; p.position.set(-0.42, 0.28, 0); g.add(p); }
  return g;
}

export function bus(body = '#c83a2a', top = '#f0e6c8', route = '42  STATION') {
  const g = new THREE.Group(), L = 8.5, Hh = 2.9;
  g.add(mesh(rbox(L, 1.2, 2.5, 0.12), M.paintMetal(body, 0.35), [0, 0.95, 0]));
  g.add(mesh(rbox(L, 1.45, 2.48, 0.18), M.paintMetal(top, 0.35), [0, 2.2, 0]));
  g.add(mesh(rbox(L - 0.2, 0.12, 2.4, 0.06), M.paintMetal(body, 0.4), [0, Hh, 0]));
  // window band with frames, a door
  g.add(mesh(rbox(L - 0.6, 0.8, 2.52, 0.04), M.glass('#2a3a4a', 0.85), [0, 2.15, 0]));
  for (let x = -L / 2 + 0.6; x < L / 2 - 0.4; x += 1.15) g.add(mesh(rbox(0.08, 0.86, 2.54, 0.02), M.paintMetal(top, 0.4), [x, 2.15, 0]));
  g.add(mesh(rbox(0.9, 2.0, 2.53, 0.04), M.glass('#2a3440', 0.9), [L / 2 - 1.3, 1.45, 0]));
  g.add(mesh(rbox(L, 0.1, 2.52, 0.03), M.paintMetal('#f0c020', 0.4), [0, 1.5, 0]));
  const board = paint(512, 64, (c) => { c.fillStyle = '#101010'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#ffb020'; c.font = 'bold 44px monospace'; c.textAlign = 'center'; c.fillText(route, 256, 48); });
  const bmat = M.canvas(board, { emissive: new THREE.Color('#ffffff'), emissiveMap: new THREE.CanvasTexture(board), emissiveIntensity: 0.6 });
  g.add(mesh(new THREE.PlaneGeometry(1.6, 0.2), bmat, [L / 2 - 2.4, 2.7, 1.26]));
  for (const x of [-L / 2 + 1.4, L / 2 - 2.2]) for (const z of [-1.1, 1.1]) { const w = wheel(0.5, 0.3); w.position.set(x, 0.5, z); g.add(w); }
  g.add(mesh(sph(0.12, 16, 12), M.glass('#fff6d0', 0.9), [L / 2, 0.8, 0.9], undefined, [0.4, 1, 1]), mesh(sph(0.12, 16, 12), M.glass('#fff6d0', 0.9), [L / 2, 0.8, -0.9], undefined, [0.4, 1, 1]));
  return g;
}

export function hatchback(col = '#e8e8ec') {
  const g = new THREE.Group(), pm = M.paintMetal(col, 0.25);
  g.add(mesh(rbox(3.6, 0.7, 1.6, 0.2), pm, [0, 0.62, 0]));
  g.add(mesh(extrude([[-1.5, 0], [0.75, 0], [0.25, 0.62], [-1.35, 0.62], [-1.55, 0.3]], 1.46, 0.08), pm, [0, 0.95, 0]));
  g.add(mesh(extrude([[-1.38, 0.06], [0.62, 0.06], [0.2, 0.55], [-1.25, 0.55], [-1.44, 0.3]], 1.64, 0.02), M.paintMetal('#22303c', 0.06), [0, 0.95, 0]));
  g.add(mesh(rbox(0.05, 0.6, 1.52, 0.02), pm, [-0.45, 1.25, 0]));
  for (const x of [1.15, -1.1]) for (const z of [-0.72, 0.72]) { const w = wheel(0.3, 0.18); w.position.set(x, 0.3, z); g.add(w); }
  g.add(mesh(sph(0.1, 16, 12), M.glass('#fff6d0', 0.9), [1.78, 0.75, 0.55], undefined, [0.3, 0.7, 1.2]), mesh(sph(0.1, 16, 12), M.glass('#fff6d0', 0.9), [1.78, 0.75, -0.55], undefined, [0.3, 0.7, 1.2]));
  g.add(mesh(rbox(3.62, 0.08, 1.62, 0.03), M.darkMetal(0.5), [0, 0.35, 0]));
  return g;
}
void lathe;

/** a passenger tempo: a long three-wheeler with a driver's cab and a covered back, facing +x */
export function tempo(body = '#1a5aa8', canopy = '#f0c020') {
  const g = new THREE.Group(), bm = M.paintMetal(body, 0.3), cm = M.paintMetal(canopy, 0.35), blk = M.paintMetal('#1a1a1a', 0.5);
  g.add(mesh(rbox(2.7, 0.45, 1.36, 0.08), bm, [-0.35, 0.52, 0]));
  g.add(mesh(extrude([[0, 0], [0.42, 0], [0.5, 0.25], [0.48, 0.78], [0.3, 0.98], [0, 1.02]], 0.66, 0.05), bm, [0.95, 0.32, 0]));
  g.add(mesh(sph(0.075, 24, 16), M.glass('#fff6d0', 0.9), [1.44, 0.9, 0], undefined, [0.5, 1, 1]));
  g.add(mesh(rbox(0.95, 0.1, 1.3, 0.05), cm, [0.55, 1.74, 0]));
  for (const z of [-0.6, 0.6]) g.add(mesh(cyl(0.022, 0.022, 0.95, 12), blk, [0.98, 1.24, z], [0, 0, -0.22]));
  g.add(mesh(rbox(0.04, 0.6, 1.1, 0.02), M.glass('#c8dce8', 0.35), [1.02, 1.32, 0], [0, 0, -0.22]));
  // the covered back with rails
  { const h = hood(2.2, 1.44, canopy, body); h.position.set(-0.8, 1.84, 0); g.add(h); }
  g.add(mesh(rbox(2.2, 0.95, 1.4, 0.06), cm, [-0.8, 1.32, 0]));
  for (let x = -1.8; x <= 0.2; x += 0.5) g.add(mesh(rbox(0.04, 0.9, 1.46, 0.01), blk, [x, 1.34, 0]));
  g.add(mesh(rbox(2.24, 0.06, 1.46, 0.02), M.paintMetal('#e8e0c8', 0.4), [-0.8, 0.9, 0]));
  g.add(mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 30, Math.PI), bm, [1.2, 0.24, 0]));
  const fw = wheel(0.21, 0.12); fw.position.set(1.2, 0.21, 0); g.add(fw);
  for (const z of [-0.6, 0.6]) { const w = wheel(0.23, 0.14); w.position.set(-1.25, 0.23, z); g.add(w); }
  return g;
}
