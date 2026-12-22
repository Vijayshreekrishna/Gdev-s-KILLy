/**
 * Lattu: the wooden top seen from above for each world (a lacquered dome with painted bands, white spiral arms and
 * fine turned grooves), its turned knob, glossy lacquered beads in every colour the game uses (plain wood for the old
 * beads, red for the one that touched), and floor tiles for the courtyard and the garden. The top's radius is 1 m
 * here (TR = 44 units in the game); a bead's radius is 0.5 m (BR = 10 units).
 */
import * as THREE from 'three';
import type { Sprites, Made } from '@art-kit/main.ts';
import { M, paint, texSet } from '@art-kit/lib/mat.ts';
import { mesh, group, lathe, sph, V } from '@art-kit/lib/geo.ts';

const BANDS = [['#d8402a', '#f4b42a', '#2f8a5a', '#2a5ab8'], ['#e8507a', '#ffd84a', '#3a9ad8', '#7a4ab8'], ['#2a3a8a', '#ffd84a', '#d83a5a', '#2aa88a'], ['#ffd84a', '#3ad8c8', '#f05a5a', '#f4f0e8']];
const BEADS = ['#d8402a', '#2a5ab8', '#2f8a5a', '#e88a1a', '#e8507a', '#7a4ab8', '#3a9ad8', '#f08a2a', '#2a3a8a', '#d83a5a', '#2aa88a', '#7a3ab8', '#ffd84a', '#3ad8c8', '#f05a5a', '#b88af0', '#c89a62', '#d83030'];

function topTex(bands: string[]) {
  return paint(1024, 1024, (c) => {
    const R = 512; c.translate(R, R);
    bands.forEach((b, i) => { c.fillStyle = b; c.beginPath(); c.arc(0, 0, R * (1 - i * 0.2), 0, 7); c.fill(); });
    c.fillStyle = '#e8c89a'; c.beginPath(); c.arc(0, 0, R * 0.2, 0, 7); c.fill();
    // turned grooves where the bands meet, and fine lathe lines everywhere
    for (let i = 1; i < 5; i++) { c.strokeStyle = 'rgba(40,20,5,0.45)'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, R * (1 - i * 0.2), 0, 7); c.stroke(); }
    for (let r = 20; r < R; r += 7) { c.strokeStyle = `rgba(${r % 3 ? '255,255,255' : '0,0,0'},0.05)`; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 16; c.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) { c.beginPath(); for (let u = 0; u <= 1.001; u += 0.02) { const r = R * (0.3 + u * 0.66), a = arm * 2.094 + u * 2.4; u ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); }
  });
}
/** the top's upper face: a low dome (planar-mapped so the bands stay round) on a turned wooden rim */
function top(w: number) {
  const geo = new THREE.RingGeometry(0.001, 1, 128, 32); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, 0.2 * (1 - r * r)); } geo.computeVertexNormals();
  const g = group(mesh(geo, M.canvas(topTex(BANDS[w]), { roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 0.3 })));
  g.add(mesh(lathe([[1.0, 0.0], [1.02, -0.05], [0.96, -0.25], [0.6, -0.6], [0, -0.9]], 96), new THREE.MeshPhysicalMaterial({ color: '#b07a40', roughness: 0.45, envMapIntensity: 0.3, ...texSet('wood_table_worn', [2, 1], { color: false }) })));
  g.add(mesh(new THREE.TorusGeometry(1.0, 0.025, 10, 128), M.paintMetal('#5a3216', 0.4), [0, 0.005, 0], [Math.PI / 2, 0, 0]));
  return g;
}
/** the knob: turned pale wood, radius 0.43 (19 units) */
function knob() {
  return group(mesh(lathe([[0, 0], [0.43, 0], [0.43, 0.06], [0.38, 0.14], [0.22, 0.2], [0, 0.21]], 64), new THREE.MeshPhysicalMaterial({ color: '#f2dcb8', roughness: 0.4, clearcoat: 0.3, envMapIntensity: 0.3, ...texSet('wood_table_worn', [0.6, 0.6], { color: false }) })));
}
/** a lacquered bead */
function bead(col: string) {
  const wood = col === '#c89a62', m = new THREE.MeshPhysicalMaterial({ color: col, roughness: wood ? 0.55 : 0.2, clearcoat: wood ? 0.1 : 0.9, clearcoatRoughness: 0.1, envMapIntensity: 0.45, ...(wood ? texSet('wood_table_worn', [0.6, 0.6], { color: false }) : {}) });
  const g = group(mesh(sph(0.5, 40, 28), m, [0, 0.5, 0], undefined, [1, 0.92, 1]));
  return g;
}
async function photoTile(id: string, w: number, base: string, k = 0.8) {
  const img = new Image(); img.src = `/assets/tex/${id}/diff.jpg`; await img.decode();
  return paint(w, w, (c) => {
    c.drawImage(img, 0, 0, w, w); const d = c.getImageData(0, 0, w, w), px = d.data, n = w * w, L = new Float32Array(n); let mean = 0;
    for (let i = 0; i < n; i++) { L[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]; mean += L[i]; }
    mean /= n; const b = parseInt(base.slice(1), 16), rgb = [b >> 16, (b >> 8) & 255, b & 255];
    for (let i = 0; i < n; i++) { const dl = (L[i] - mean) * k; for (let j = 0; j < 3; j++) px[i * 4 + j] = Math.max(0, Math.min(255, rgb[j] + dl * (0.6 + rgb[j] / 640))); px[i * 4 + 3] = 255; }
    c.putImageData(d, 0, 0);
  });
}

const DOWN = { el: 90 };
export const sprites: Sprites = {
  tops: () => [0, 1, 2, 3].map((w) => ({ name: `top${w}`, obj: top(w), ppm: 300, view: DOWN, shadow: 0, light: 'studio' as const, exposure: 0.55, frame: new THREE.Box3(V(-1.06, -1, -1.06), V(1.06, 0.3, 1.06)) })) as Made[],
  knob: () => [{ name: 'knob', obj: knob(), ppm: 300, view: DOWN, shadow: 0.3, light: 'studio' as const, exposure: 0.55 }] as Made[],
  beads: () => BEADS.map((c) => ({ name: `bead_${c.slice(1)}`, obj: bead(c), ppm: 120, view: DOWN, shadow: 0, light: 'studio' as const, exposure: 0.6 })) as Made[],
  floors: async () => [{ name: 't_floor0', canvas: await photoTile('concrete_pavers_02', 512, '#e8b88a', 1.1) }, { name: 't_floor1', canvas: await photoTile('leafy_grass', 512, '#b2d892', 1.6) }],
};
