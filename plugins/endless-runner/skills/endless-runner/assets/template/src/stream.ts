/**
 * Builds the course, one 6 m chunk at a time, in the chunk's own coordinates (origin = the centre line at its start):
 * - surface: a strip across the course with flow coordinates, foam (near banks, obstacles and falls) and "still"
 *   (the fake branch of a fork, which mirrors the sky instead of moving);
 * - bed: under the surface, rising to meet the banks exactly at the edge (one continuous surface, no seams);
 * - banks: a cross-section from the theme (THEME.bankY), with photo-material weights per vertex (THEME.weights);
 * - props to place on the banks, from THEME.props.
 */
import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Track } from './sim.ts';
import { stretchAt } from './sim.ts';
import { DS, type Frame, type Path } from './path.ts';
import { fbm, hash2 } from './noise.ts';
import { THEME } from './theme.ts';
export { fbm, noise } from './noise.ts';

export const CH = 6, ROWS = Math.round(CH / DS);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Lateral distances from the edge for bank vertices. */
const E = [0, 0.05, 0.1, 0.25, 0.5, 0.85, 1.3, 2, 3, 4.4, 6.3, 9, 13, 18, 25, 34, 46];
/** Depth across the course: deepest in the middle, rising to the bank's foot (EDGE) at the edge. */
export const EDGE = 0.06, depthAt = (lat: number, W: number, s: number) => { const q = Math.min(1, (2 * lat / W) ** 2), k = 1 - q; if (THEME.surface.mode !== 0) return 0.004 + EDGE * q * q; return EDGE + 0.22 * k + (fbm(lat * 2, s * 0.8) - 0.5) * 0.05 * k; };
export const bankY = (e: number, side: number, s: number) => THEME.bankY(e, side, s);
export const stepsSide = (s: number) => THEME.steps(s);
/** Bank height as the mesh draws it: straight between the columns, so props sit on the surface you see. */
export function meshBankY(e: number, side: number, s: number) { let i = 0; while (i < E.length - 2 && E[i + 1] < e) i++; const t = clamp((e - E[i]) / (E[i + 1] - E[i])); return bankY(E[i], side, s) * (1 - t) + bankY(E[i + 1], side, s) * t; }

export interface Prop { kind: string; x: number; y: number; z: number; ry: number; s: number; variant: number; tint: number }
export interface ChunkGeo { water: BufferGeometry; bed: BufferGeometry; banks: BufferGeometry; props: Prop[]; origin: Frame }

function geo(pos: number[], attrs: Record<string, [number[], number]>, idx: number[]) {
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new Float32BufferAttribute(a, n));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
function grid(rows: number, cols: number, idx: number[], base = 0, flip = false) { for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = base + r * cols + c, b = a + 1, d = a + cols, e = d + 1; if (flip) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e); } }

export function buildChunk(path: Path, track: Track, s0: number): ChunkGeo {
  const o = path.at(s0), f: Frame = { ...o }, rnd = (k: number) => hash2(Math.floor(s0 * 4) + k * 7919, 991);
  const local = (fr: Frame, lat: number, up: number, out: number[]) => out.push(fr.x + fr.rx * lat - o.x, fr.y + up - o.y, fr.z + fr.rz * lat - o.z);
  const rocks = track.things.filter((t) => t.kind === 'rock' && t.s > s0 - 1 && t.s < s0 + CH + 1), falls = track.things.filter((t) => t.kind === 'drop' && t.s > s0 - 1 && t.s < s0 + CH + 1).map((t) => t.s);
  const gates = track.gates.filter((q) => q.s + q.len > s0 - 2 && q.s < s0 + CH + 2);
  for (const q of gates) if (q.kind === 'chute') falls.push(q.s);
  // surface
  const WC = 15, wp: number[] = [], wf: number[] = [], wfoam: number[] = [], wstill: number[] = [], widx: number[] = [];
  for (let r = 0; r <= ROWS; r++) {
    const s = s0 + r * 0.25, W = track.width(s); path.at(s, f);
    for (let c = 0; c < WC; c++) {
      const lat = (c / (WC - 1) - 0.5) * (W + 0.12); local(f, lat, 0, wp); wf.push(lat, s);
      let foam = smooth(W / 2 - 0.1, W / 2 + 0.06, Math.abs(lat)) * smooth(0.45, 0.75, fbm(lat * 3, s * 1.1)) * 0.7;
      for (const k of rocks) { const d = Math.hypot(k.s - s, k.x - lat) - k.r; foam = Math.max(foam, (1 - smooth(0, 0.16, d)) * (k.s > s ? 0.45 : 0.75)); }
      for (const fs of falls) foam = Math.max(foam, (1 - smooth(0.0, 2.2, s - fs)) * smooth(-1.5, 0, s - fs) * (0.6 + 0.4 * fbm(lat * 4, s * 3)));
      let still = 0;
      for (const q of gates) if (q.kind === 'fork') { const fake = q.truth === 0 ? 1 : 0, inBranch = fake === 0 ? lat < -0.2 : lat > 0.2; if (inBranch) still = Math.max(still, smooth(q.s - 1, q.s + 2, s) * (1 - smooth(q.s + q.len + 1, q.s + q.len + 3, s))); if (s > q.s && s < q.s + q.len && Math.abs(lat) < 0.42) foam = Math.max(foam, 0.6); }
      wfoam.push(clamp(foam) * (1 - still)); wstill.push(still);
    }
  }
  grid(ROWS + 1, WC, widx, 0, true);
  const water = geo(wp, { aFlow: [wf, 2], aFoam: [wfoam, 1], aStill: [wstill, 1] }, widx);
  // bed
  const BC = 13, bp: number[] = [], buv: number[] = [], bidx: number[] = [], bs = THEME.surface.bedScale;
  for (let r = 0; r <= ROWS; r++) { const s = s0 + r * 0.25, W = track.width(s); path.at(s, f); for (let c = 0; c < BC; c++) { const lat = (c / (BC - 1) - 0.5) * W; local(f, lat, -depthAt(lat, W, s), bp); buv.push(lat * bs, s * bs); } }
  grid(ROWS + 1, BC, bidx, 0, true);
  const bed = geo(bp, { uv: [buv, 2] }, bidx);
  // banks, both sides
  const kp: number[] = [], kuv: number[] = [], kw: number[] = [], kw2: number[] = [], kidx: number[] = [], NC = E.length;
  for (const side of [-1, 1]) {
    const base = kp.length / 3;
    for (let r = 0; r <= ROWS; r++) {
      const s = s0 + r * 0.25, W = track.width(s); path.at(s, f);
      for (let c = 0; c < NC; c++) {
        const e = E[c], y = bankY(e, side, s), lat = side * (W / 2 + e); local(f, lat, y, kp); kuv.push(e * side * THEME.surface.bankScale, s * THEME.surface.bankScale);
        const slope = c > 0 ? Math.abs(y - bankY(E[c - 1], side, s)) / Math.max(0.05, e - E[c - 1]) : 0;
        const w = THEME.weights(e, side, s, slope), sum = w.reduce((a, b) => a + b, 0) || 1; kw.push(w[0] / sum, w[1] / sum, w[2] / sum, w[3] / sum); kw2.push(w[4] / sum);
      }
    }
    grid(ROWS + 1, NC, kidx, base, side > 0);
  }
  const banks = geo(kp, { uv: [kuv, 2], aW: [kw, 4], aStone: [kw2, 1] }, kidx);
  // props on the banks
  const props: Prop[] = [], st = stretchAt(s0 + CH / 2); let k = 0;
  for (const spec of THEME.props) {
    if (spec.stretches && !spec.stretches.includes(st)) continue;
    for (let i = 0; i < spec.count; i++, k++) {
      const s = s0 + (spec.onSteps ? (i + 0.5) / spec.count : rnd(k * 3 + 1)) * CH, side = spec.onSteps ? THEME.steps(s) : spec.side ?? (rnd(k * 3) < 0.5 ? -1 : 1);
      if (!side) continue;
      const e = spec.onSteps ? spec.e[0] + (i % 3) * (spec.e[1] - spec.e[0]) / 2 : spec.e[0] + Math.pow(rnd(k * 3 + 2), spec.pow ?? 1) * (spec.e[1] - spec.e[0]);
      if (!spec.onSteps && THEME.steps(s) === side && e < 3.4) continue;
      path.at(s, f); const W = track.width(s), lat = side * (W / 2 + e), sc = (spec.scale[0] + rnd(k * 5 + 7) * (spec.scale[1] - spec.scale[0])) * (1 + e * (spec.grow ?? 0));
      props.push({ kind: spec.kind, x: f.x + f.rx * lat, y: f.y + meshBankY(e, side, s), z: f.z + f.rz * lat, ry: rnd(k * 5 + 9) * 6.28, s, variant: Math.floor(rnd(k * 7 + 3) * 8), tint: sc });
    }
  }
  return { water, bed, banks, props, origin: o };
}
