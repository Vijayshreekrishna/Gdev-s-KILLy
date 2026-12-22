/**
 * Everything that makes one game look like itself, in one place. The engine (world.ts, stream.ts, path.ts) reads
 * THEME; a new game writes a new theme and keeps the engine. This starter theme is Monsoon Ghat: a paper boat on a
 * monsoon stream in a forest gorge.
 */
import { Color, Group, Mesh } from 'three';
import { boatGeometry, foldMesh, marigoldGeometry, marigoldMaterial, newspaper, paperMaterial } from './boat.ts';
import { fbm } from './noise.ts';
import { stretchAt } from './sim.ts';

export type { Look, Hero, PropSpec, Theme } from './themeTypes.ts';
import type { Theme } from './themeTypes.ts';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Carved steps on the temple stretch: alternating sides, 20 m on, 20 m off. */
const steps = (s: number) => (stretchAt(s) === 2 ? (Math.floor(s / 20) % 2 ? 1 : -1) * (Math.floor(s / 40) % 2 ? 1 : 0) : 0);

export const THEME: Theme = {
  K: 1, HOVER: 0, slope: 0.03, fallScale: 1,
  looks: [
    { fog: '#6c7a74', fogD: 0.03, mist: '#86938c', mistAmt: 0.35, sun: '#dfe6ea', sunI: 1.3, sunDir: [-0.3, 0.8, -0.5], hemi: '#c8d6d4', hemiG: '#3a4636', hemiI: 0.5, env: 0.95, sky: 0.9, rain: 1, exposure: 0.95, lamps: 0, sat: 1.04, lift: '#6f8f8a' },
    { fog: '#857d6c', fogD: 0.03, mist: '#a49a86', mistAmt: 0.35, sun: '#ffe0aa', sunI: 2.6, sunDir: [0.45, 0.55, -0.7], hemi: '#ffe6c8', hemiG: '#5a3a2a', hemiI: 0.45, env: 0.85, sky: 1.1, rain: 0.35, exposure: 0.9, lamps: 0, sat: 1.06, lift: '#8a6a50' },
    { fog: '#454b5a', fogD: 0.05, mist: '#5c6274', mistAmt: 0.6, sun: '#ffb27a', sunI: 0.7, sunDir: [0.6, 0.25, -0.75], hemi: '#7080a8', hemiG: '#2a2420', hemiI: 0.45, env: 0.45, sky: 0.4, rain: 0.8, exposure: 1.35, lamps: 1, sat: 0.95, lift: '#4a5a8a' },
  ],
  surface: { mode: 0, color: '#2c3020', bedTint: [0.62, 0.6, 0.52], bedRough: 0.55, bedScale: 1.3, bankScale: 1,
    env: 'vec3 forest = vec3(0.035, 0.05, 0.035) * (0.7 + 0.6 * fract(sin(floor(atan(d.z, d.x) * 40.0) * 12.9) * 437.5)); vec3 sky = mix(vec3(0.55, 0.62, 0.6), vec3(0.8, 0.85, 0.85), smoothstep(0.4, 1.0, d.y)); return mix(forest, sky, smoothstep(0.32, 0.5, d.y));' },
  particles: { color: [0.55, 0.6, 0.62], fall: 7.5, length: 0.35, width: 0.004, wind: [0.6, 0] },
  bankY(e, side, s) {
    const st = stretchAt(s), n = fbm(side * 31 + e * 0.12, s * 0.07), n2 = fbm(side * 7 + e * 0.6, s * 0.4);
    if (e <= 0) return -0.06;
    let y = e < 0.1 ? lerp(-0.06, 0.02, e / 0.1) : 0.02 + 0.22 * smooth(0.1, 0.6, e) + 0.45 * smooth(0.6, 2, e) + 1.1 * smooth(2, 6, e) + 2.6 * smooth(6, 15, e) * (0.6 + 0.8 * n) + 9 * smooth(15, 46, e) * (0.5 + n);
    if (st === 1) y += 0.75 * smooth(0.3, 0.9, e) * (0.7 + 0.6 * n);
    if (steps(s) === side && e < 3.4) y = Math.max(0.03, Math.ceil((e - 0.1) / 0.42) * 0.17);
    return y + (e > 0.4 ? (n2 - 0.5) * 0.12 * Math.min(1, e) : 0);
  },
  weights(e, side, s, slope) {
    const st = stretchAt(s); let mud = 1 - smooth(0.3, 1.4, e), rock = smooth(0.7, 1.4, slope) * (1 - mud * 0.5), grass = (1 - mud) * (1 - rock), earth = 0, stone = 0;
    if (st === 1) { earth = rock + mud * 0.4; rock = 0; mud *= 0.6; }
    if (steps(s) === side && e < 3.4) { stone = 1; mud = rock = grass = earth = 0; }
    if (e > 14) { rock = Math.max(rock, smooth(14, 30, e) * 0.6); grass *= 1 - rock; }
    return [mud, grass, rock, earth, stone];
  },
  steps,
  props: [
    { kind: 'rock', count: 2, e: [0.05, 3.5], scale: [0.12, 0.37], grow: 0.5 },
    { kind: 'plant', count: 6, e: [0.2, 5.2], scale: [0.6, 1.5] },
    { kind: 'tree', count: 10, e: [2.6, 26.6], pow: 1.3, scale: [0.7, 1.9] },
    { kind: 'stump', count: 1, e: [1, 5], scale: [0.5, 1] },
    { kind: 'grass', count: 260, e: [0.1, 4.6], pow: 1.4, scale: [0.6, 1.4] },
    { kind: 'lamp', count: 4, e: [0.55, 2.3], scale: [1, 1], onSteps: true },
  ],
  caps: { rock: 2, plant: 6, tree: 10, stump: 1, grass: 260, lamp: 4 },
  hero() {
    const group = new Group(), m = new Mesh(boatGeometry(), paperMaterial(newspaper())); m.castShadow = true; group.add(m);
    return { group, update() { /* the paper soaks through soakU in boat.ts */ } };
  },
  pickup: () => ({ geometry: marigoldGeometry(), material: marigoldMaterial(), y: 0.004, scale: 1.6 }),
  heal: () => foldMesh(),
  obstacle: { sink: 0.28, tall: 1.25 },
  barrier(a) { const p = a.models.log[0], m = new Mesh(p.geometry, p.material); m.castShadow = true; m.scale.set(1 / 3.05, 0.35, 0.35); const g = new Group(); g.add(m); return g; },
  barrierY: -0.02,
  gates: { wall: '#b8b2a8', fall: [0.75, 0.8, 0.78], plume: '#f2f6f4', forkEnd: 'mud', forkEndColor: '#8a7a68', islandPlants: true },
  grass: { low: [0.018, 0.045, 0.016], high: [0.1, 0.22, 0.055] },
  look: { bankTint: [0.46, 0.47, 0.42], farTint: [0.45, 0.52, 0.42], farFrom: 1.2, farTo: 9, wet: 0.8, dof: 1 },
  ocean: false,
};
void Color;
