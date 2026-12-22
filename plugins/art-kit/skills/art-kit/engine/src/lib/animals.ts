/** Animals, stylised to match the people: a resting cow with a marigold garland (and more to come). */
import * as THREE from 'three';
import { M } from './mat.ts';
import { mesh, group, limb, sph, cyl, rbox, V, rng } from './geo.ts';

/** a cow lying down, facing +x, with a hump, curved horns, spots and a marigold garland */
export function cow(seed = 1, col = '#f2ece0', spot = '#4a3a34') {
  const g = new THREE.Group(), hide = M.food(col, 0.75), dark = M.food(spot, 0.75), r = rng(seed);
  g.add(mesh(sph(0.5, 40, 28), hide, [0, 0.42, 0], undefined, [1.5, 0.78, 0.92]));
  g.add(mesh(sph(0.26, 28, 20), hide, [0.42, 0.78, 0], undefined, [1, 0.9, 0.9])); // hump
  for (let i = 0; i < 5; i++) g.add(mesh(sph(0.16 + r() * 0.12, 20, 14), dark, [(r() - 0.5) * 1.1, 0.5 + r() * 0.25, (r() - 0.5) * 0.7], undefined, [1.4, 0.35, 1.2]));
  // folded legs: forelegs tucked under the chest, hind legs as a haunch with the shin forward, a shade darker, dark hooves
  const leg = M.food(shade(col, 0.86), 0.8);
  for (const z of [-1, 1]) {
    g.add(limb(V(0.42, 0.11, z * 0.3), V(0.78, 0.09, z * 0.22), 0.1, leg, 0.08), mesh(sph(0.07, 14, 10), dark, [0.82, 0.08, z * 0.21], undefined, [1.3, 0.8, 1]));
    g.add(mesh(sph(0.24, 20, 14), hide, [-0.42, 0.26, z * 0.3], undefined, [1.2, 0.9, 0.7]));
    g.add(limb(V(-0.55, 0.1, z * 0.36), V(-0.12, 0.09, z * 0.4), 0.09, leg, 0.07), mesh(sph(0.065, 14, 10), dark, [-0.08, 0.08, z * 0.4], undefined, [1.3, 0.8, 1]));
  }
  // head and neck
  g.add(limb(V(0.6, 0.6, 0), V(0.95, 0.62, 0.05), 0.2, hide, 0.17));
  const head = new THREE.Group(); head.position.set(1.12, 0.6, 0.08); head.rotation.y = -0.2; g.add(head);
  head.add(mesh(sph(0.2, 28, 20), hide, [0, 0, 0], undefined, [1.3, 0.9, 0.85]), mesh(sph(0.13, 24, 16), M.skin('#e8a8a0'), [0.22, -0.04, 0], undefined, [0.9, 0.8, 1.05]));
  for (const s of [-1, 1]) {
    head.add(mesh(sph(0.025, 10, 8), M.iris(), [0.1, 0.06, s * 0.15]));
    head.add(mesh(sph(0.09, 16, 12), hide, [-0.08, 0.06, s * 0.2], [0, 0, s * 0.3], [0.6, 0.35, 1.3]));
    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 8, 16, Math.PI * 0.7), M.food('#d8c8a0', 0.4)); horn.position.set(-0.06, 0.18, s * 0.07); horn.rotation.set(Math.PI / 2, 0, s > 0 ? -0.5 : Math.PI + 0.5); head.add(horn);
  }
  // marigold garland round the neck
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.add(mesh(sph(0.045, 10, 8), M.food(i % 3 ? '#ff8a14' : '#ffd23a', 0.6), [0.86 + Math.cos(a) * 0.05, 0.62 + Math.sin(a) * 0.22, Math.cos(a) * 0.22 + 0.05])); }
  // tail
  g.add(limb(V(-0.72, 0.45, 0), V(-0.9, 0.15, 0.25), 0.03, hide), mesh(sph(0.06, 12, 8), dark, [-0.92, 0.12, 0.27]));
  return g;
}
export { group, cyl, rbox };
function shade(hex: string, k: number) { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join(''); }
