/**
 * The stream's centre line in 3D, built from the track's bends: heading is the integral of curvature, and the water
 * surface steps down a little every metre plus at each small fall and at chutes. Samples every 25 cm, extended only
 * where the track is final (50 m behind its generated end), so the picture never changes under the player.
 * World positions get large on long rides; the world draws everything relative to a floating origin (the boat).
 */
import type { Track } from './sim.ts';
import { THEME } from './theme.ts';

export const DS = 0.25, SLOPE = THEME.slope;
export interface Frame { x: number; y: number; z: number; th: number; /** right */ rx: number; rz: number; /** forward */ fx: number; fz: number }

export class Path {
  private xs = [0]; private zs = [0]; private th = [0]; private ys = [0]; private drops: { s: number; h: number }[] = []; private known = new Set<number>();
  private track: Track;
  constructor(track: Track) { this.track = track; }
  get end() { return (this.xs.length - 1) * DS; }
  /** Learn falls (small drops and chutes) from the track as they are generated. */
  private learn() {
    for (const t of this.track.things) if (t.kind === 'drop' && !this.known.has(t.id)) { this.known.add(t.id); this.drops.push({ s: t.s, h: t.h }); }
    for (const q of this.track.gates) if (q.kind === 'chute' && !this.known.has(-q.id)) { this.known.add(-q.id); this.drops.push({ s: q.s, h: 0.9 }); }
  }
  /** How much the water falls between stations a and b: small falls are short rapids over 1.5 m, chutes drop over 0.35 m. */
  private fallBetween(a: number, b: number) { let f = 0; for (const d of this.drops) { const len = d.h < 0.7 ? 1.5 : 0.35, lo = Math.max(a, d.s - len / 2), hi = Math.min(b, d.s + len / 2); if (hi > lo) f += (d.h * THEME.fallScale * (hi - lo)) / len; } return f; }
  extend(upTo: number) {
    this.learn();
    const lim = Math.min(upTo, this.track.end - 50);
    while (this.end < lim) {
      const i = this.xs.length, s = (i - 1) * DS, th = this.th[i - 1] + this.track.curv(s + DS / 2) * DS, mid = (th + this.th[i - 1]) / 2;
      this.th.push(th); this.xs.push(this.xs[i - 1] + Math.sin(mid) * DS); this.zs.push(this.zs[i - 1] - Math.cos(mid) * DS);
      this.ys.push(this.ys[i - 1] - SLOPE * DS - this.fallBetween(s, s + DS));
    }
  }
  /** The frame at station s (clamped to what is built). */
  at(s: number, out: Frame = { x: 0, y: 0, z: 0, th: 0, rx: 1, rz: 0, fx: 0, fz: -1 }): Frame {
    const f = Math.min(Math.max(0, s / DS), this.xs.length - 1.001), i = Math.floor(f), t = f - i;
    out.x = this.xs[i] + (this.xs[i + 1] - this.xs[i]) * t; out.z = this.zs[i] + (this.zs[i + 1] - this.zs[i]) * t;
    out.y = this.ys[i] + (this.ys[i + 1] - this.ys[i]) * t; out.th = this.th[i] + (this.th[i + 1] - this.th[i]) * t;
    out.rx = Math.cos(out.th); out.rz = Math.sin(out.th); out.fx = Math.sin(out.th); out.fz = -Math.cos(out.th);
    return out;
  }
  /** Water height at s. */
  y(s: number) { return this.at(s).y; }
}
