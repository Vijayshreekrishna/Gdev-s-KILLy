/**
 * Rules of My Journey: a paper boat carried down an endless monsoon stream. No three.js, no DOM, fixed 60 Hz steps,
 * seeded randomness: the same seed always gives the same stream and the same ride.
 *
 * The stream is a centre line measured by station s (metres along it). Its bend (curvature) and width are smooth
 * functions of s, so the picture can build the same stream. The boat sits at (s, x): x is its offset from the centre
 * line, positive to the right. The current carries it forward; the player only steers and, now and then, catches a
 * gust that lifts it over a floating twig. Rocks, twigs and whirlpools soak the paper; at 100% soak it sinks.
 *
 * Three illusion gates, one per stretch of stream:
 * - fork: the stream splits round an island; one branch is a still puddle mirroring the sky, ending in a mud bank;
 * - chute: a small waterfall with three chutes; only the one with mist rising from it has a plunge pool below;
 * - curtain: a stone wall with three openings behind falling water; two are blocked just behind the curtain.
 *
 * Controls (CONFIG.controls, or the third argument of Game/Track): 'steer' is free analog steering; 'lanes' gives
 * three lanes at x = -LANE, 0, +LANE, the player moves one lane per press, and every row leaves a free lane the boat
 * can reach in time. The gates' openings line up with the lanes, so the same illusions work in both.
 */
import { CONFIG, type Controls } from './config.ts';
export type { Controls } from './config.ts';
export const DT = 1 / 60;
export const BOAT_R = 0.12;
export const HOP = { v: 3, g: 15 };
export const AIR = (2 * HOP.v) / HOP.g;
/** Steering: lateral push, drag, and a gentle pull toward the fast middle of the stream. */
export const STEER = { a: 12, drag: 5, centre: 0.9 };
/** How far the boat can slide sideways from rest in t seconds at full steer (a little under the true figure). */
export const reach = (t: number) => (t <= 0 ? 0 : 0.9 * (STEER.a / STEER.drag) * (t - (1 - Math.exp(-STEER.drag * t)) / STEER.drag));
/** Lanes mode: distance between lanes, sideways speed while changing lane, the time one lane change takes. */
export const LANE = 0.62, LANE_V = 2.8, LANE_T = LANE / LANE_V, LANES = [-1, 0, 1] as const;
export const laneX = (i: number) => i * LANE;
/** Lanes mode: the narrowest the course gets, so all three lanes fit with room to spare. */
export const LANE_W = 2;
export const STRETCH = 900;
export const STRETCHES = [
  { name: 'Fern Stream', gate: 'fork' },
  { name: 'Red Earth Rapids', gate: 'chute' },
  { name: 'Temple Steps', gate: 'curtain' },
] as const;
export const stretchAt = (s: number) => Math.floor(Math.max(0, s) / STRETCH) % STRETCHES.length;
/** How fast the current runs before narrowing: 1.3 m/s at the start, up to 3 m/s. */
export const flowBase = (s: number) => 1.75 + 2.25 * (1 - Math.exp(-Math.max(0, s) / 2500));
/** 0 at the start, 1 after 3.5 km. */
export const diffAt = (s: number) => Math.min(1, Math.max(0, s) / 3500);

export type Kind = 'rock' | 'twig' | 'pool' | 'petal' | 'fold' | 'drop';
export type GateKind = 'fork' | 'chute' | 'curtain';
/** A thing in the stream. Rocks and pools are circles at (s, x) with radius r; a twig lies across [x - r, x + r]. */
export interface Thing { id: number; s: number; x: number; r: number; kind: Kind; gate: number; taken: boolean; h: number }
export interface Gate { id: number; kind: GateKind; s: number; len: number; truth: number; opts: [number, number][]; near: boolean; done: boolean; hurt: boolean }
export type Ev = { k: 'hit' | 'scrape' | 'twig' | 'swirl' | 'petal' | 'fold' | 'drop' | 'hop' | 'land' | 'stuck' | 'crash' | 'near' | 'gate' | 'stretch' | 'sink'; gate?: GateKind; n?: number };
/** steer: -1..1 (steer mode); lane: -1 or +1 moves one lane left or right (lanes mode); hop: jump now. */
export interface Cmd { steer?: number; hop?: boolean; lane?: number }

export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Track {
  things: Thing[] = []; gates: Gate[] = []; end = 0; private r: () => number; private id = 1; private ph: number[];
  private nextGate: number; private safe = 0; private hold = false; private lastHop = -99; private nextDrop = 60; private tutorial: boolean;
  /** True in lanes mode. */
  lanes: boolean;
  constructor(seed: number, tutorial = false, controls: Controls = CONFIG.controls) {
    this.r = rng(seed); this.ph = Array.from({ length: 8 }, () => this.r() * 6.28); this.tutorial = tutorial; this.lanes = controls === 'lanes';
    this.nextGate = tutorial ? 200 : 260 + this.r() * 120; this.end = tutorial ? 6 : 8;
  }
  /** 0..1, how much a gate straightens and steadies the stream around station s. */
  private calm(s: number) { let c = 0; for (const g of this.gates) c = Math.max(c, smooth(g.s - 45, g.s - 25, s) * (1 - smooth(g.s + g.len + 4, g.s + g.len + 14, s))); return c; }
  /** Bend of the stream (1/m): positive turns right. Final once `end` is 50 m past s. */
  curv(s: number) { const p = this.ph, a = 0.075 * Math.sin(s / 19 + p[0]) + 0.05 * Math.sin(s / 47 + p[1]) + 0.03 * Math.sin(s / 9.3 + p[2]); return a * smooth(0, 20, s) * (1 - this.calm(s)); }
  /** Width of the stream (m). Narrower later; wider around a fork. */
  width(s: number) {
    const p = this.ph, d = diffAt(s), w = 1.75 - 0.25 * d + 0.45 * Math.sin(s / 41 + p[3]) + 0.2 * Math.sin(s / 13 + p[4]);
    let k = clamp(w, 1.2, 2.4); for (const g of this.gates) { if (g.kind === 'fork') k = Math.max(k, 3.2 * smooth(g.s - 10, g.s - 2, s) * (1 - smooth(g.s + g.len, g.s + g.len + 8, s))); else k = Math.max(k, 2.1 * smooth(g.s - 25, g.s - 15, s) * (1 - smooth(g.s + g.len + 2, g.s + g.len + 8, s))); }
    return this.lanes ? Math.max(k, LANE_W + 0.25 * (k - 1.2)) : k;
  }
  /** The current's speed at s: faster where the stream is narrow. */
  flow(s: number) { return flowBase(s) * clamp(Math.sqrt(1.7 / this.width(s)), 0.85, 1.25); }
  fill(upTo: number) { if (this.end >= upTo) return; while (this.end < upTo) this.row(); this.things.sort((a, b) => a.s - b.s); }
  trim(behind: number) { if (this.things.length && this.things[0].s < behind) { this.things = this.things.filter((t) => t.s >= behind); this.gates = this.gates.filter((g) => g.s + g.len >= behind - 30); } }
  private add(kind: Kind, s: number, x: number, r: number, gate = 0, h = 0) { this.things.push({ id: this.id++, s, x, r, kind, gate, taken: false, h }); }
  /** One row of the stream: obstacles that always leave a free line the boat can reach. */
  private row() {
    const s = this.end, v = this.flow(s), d = diffAt(s), r = this.r;
    if (this.tutorial && s < 190) return this.script(s);
    if (s >= this.nextGate) return this.gate(s);
    if (this.lanes) return this.laneRow();
    const gapT = 1.6 - 0.6 * d - 0.15 * r() * d, ahead = v * gapT, W = this.width(s + ahead), half = W / 2 - 0.2;
    const gs = s + ahead;
    if (gs >= this.nextDrop && gs < this.nextGate - 40) { this.add('drop', gs, 0, W / 2, 0, 0.25 + r() * 0.35); this.nextDrop = gs + 70 + r() * 70; this.end = gs + v * 0.9; return; }
    // the free line moves no faster than a boat can follow, after it has cleared the last row
    const free = gapT - 0.75 / v, shift = Math.min(0.8 * reach(free), 2 * half);
    const safe = clamp(this.safe + (this.hold ? 0 : (r() * 2 - 1) * shift), -half + 0.15, half - 0.15), g = 0.33; this.hold = false;
    const p = r();
    if (p < 0.5) { // rocks beside the free line, one or both sides
      const both = r() < 0.35 + 0.4 * d;
      for (const side of [-1, 1]) { if (!both && side !== (r() < 0.5 ? -1 : 1)) continue; const rr = 0.13 + r() * 0.17, x = safe + side * (g + rr); if (Math.abs(x) - rr < W / 2) this.add('rock', gs, x, rr); }
      if (r() < 0.35) this.add('petal', gs, safe, 0.18);
    } else if (p < 0.68) { // a floating twig: part of the way across, or right across (hop) when there is room
      const full = d > 0.15 && r() < 0.45 && gs - this.lastHop > v * (AIR + 0.8) && Math.abs(safe - this.safe) < 0.05;
      if (full) { this.add('twig', gs, 0, W / 2 + 0.2); this.lastHop = gs; this.safe = safe; this.end = gs + v * (AIR + 0.4); return; }
      const side = safe > 0 ? -1 : 1, x0 = safe + side * g, x1 = side < 0 ? -W / 2 : W / 2; this.add('twig', gs, (x0 + x1) / 2, Math.abs(x1 - x0) / 2);
    } else if (p < 0.78) { // a whirlpool off the line
      const side = r() < 0.5 ? -1 : 1, x = clamp(safe + side * (0.55 + r() * 0.2), -W / 2 + 0.3, W / 2 - 0.3); if (Math.abs(x - safe) > 0.5) { this.add('pool', gs, x, 0.4); this.hold = true; }
    } else if (p < 0.95) { // a trail of marigold petals along the free line
      for (let i = 0; i < 4; i++) this.add('petal', gs + i * 0.5, safe, 0.18);
      if (r() < 0.5) { const side = safe > 0 ? -1 : 1, rr = 0.2; this.add('rock', gs + 1, clamp(safe + side * (g + rr + 0.1), -W / 2, W / 2), rr); }
      this.safe = safe; this.end = gs + 1.5; return;
    } else if (r() < 0.5) this.add('fold', gs, safe, 0.2);
    this.safe = safe; this.end = gs;
  }
  /**
   * Lanes mode: one row with a free lane. The free lane moves at most as many lanes as the boat can cross between
   * clearing the last row and reaching this one; everything else in the row sits on the other lanes.
   */
  private laneRow() {
    const s = this.end, v = this.flow(s), d = diffAt(s), r = this.r;
    // rows come wide apart at first and closer later; early on the free lane often stays where it is
    const gapT = 1.9 - 0.85 * d - 0.2 * r() * d, gs = s + v * gapT, W = this.width(gs);
    if (gs >= this.nextDrop && gs < this.nextGate - 40) { this.add('drop', gs, 0, W / 2, 0, 0.25 + r() * 0.35); this.nextDrop = gs + 70 + r() * 70; this.end = gs + v * 0.9; return; }
    const cur = clamp(Math.round(this.safe / LANE), -1, 1), free = gapT - 1 / v, moves = free >= 2 * LANE_T + 0.1 ? 2 : free >= LANE_T + 0.1 ? 1 : 0;
    const stay = this.hold || r() < 0.4 * (1 - d), next = stay ? cur : clamp(cur + Math.round((r() * 2 - 1) * (moves + 0.49)), -1, 1), X = laneX(next), others = LANES.filter((i) => i !== next);
    this.hold = false;
    const p = r();
    if (p < 0.5) { // rocks on one or both other lanes
      const both = r() < 0.35 + 0.4 * d, pick = both ? others : [others[Math.floor(r() * 2)]];
      for (const i of pick) this.add('rock', gs, laneX(i) + (r() - 0.5) * 0.06, 0.2 + r() * 0.07);
      if (r() < 0.35) this.add('petal', gs, X, 0.18);
    } else if (p < 0.68) { // a twig right across (hop) when there is room, else over the lanes beside the free one
      const full = d > 0.15 && r() < 0.45 && gs - this.lastHop > v * (AIR + 0.8) && next === cur;
      if (full) { this.add('twig', gs, 0, W / 2 + 0.2); this.lastHop = gs; this.safe = X; this.end = gs + v * (AIR + 0.4); return; }
      const side = next === 0 ? (r() < 0.5 ? -1 : 1) : -next, x0 = X + side * LANE * 0.5, x1 = side < 0 ? -W / 2 : W / 2; this.add('twig', gs, (x0 + x1) / 2, Math.abs(x1 - x0) / 2);
    } else if (p < 0.78) { // a whirlpool on another lane; the free lane holds for the next row
      this.add('pool', gs, laneX(others[Math.floor(r() * 2)]), 0.3); this.hold = true;
    } else if (p < 0.95) { // a trail of petals along the free lane
      for (let i = 0; i < 4; i++) this.add('petal', gs + i * 0.5, X, 0.18);
      if (r() < 0.5) this.add('rock', gs + 1, laneX(others[Math.floor(r() * 2)]), 0.22);
      this.safe = X; this.end = gs + 1.5; return;
    } else if (r() < 0.5) this.add('fold', gs, X, 0.2);
    this.safe = X; this.end = gs;
  }
  /** The first ride: one idea at a time, then the first illusion (a fork) at about 200 m. In lanes mode things snap to lanes. */
  private script(s: number) {
    const X = (x: number) => (this.lanes ? Math.round(x / LANE) * LANE : x), R = (r: number) => (this.lanes ? Math.min(r, 0.3) : r);
    const steps: [number, () => void][] = [
      [14, () => this.add('rock', 14, 0, 0.26)],
      [34, () => { this.add('rock', 34, X(-0.45), 0.24); this.add('petal', 34, X(0.35), 0.18); this.add('petal', 34.5, X(0.35), 0.18); }],
      [56, () => { this.add('rock', 56, X(0.45), 0.24); this.add('rock', 56.6, X(-0.5), 0.2); this.add('petal', 56, X(-0.05), 0.18); }],
      [80, () => { this.add('twig', 80, 0, 1.4); this.lastHop = 80; }],
      [104, () => { this.add('pool', 104, X(-0.35), R(0.4)); for (let i = 0; i < 4; i++) this.add('petal', 103 + i * 0.5, X(0.45), 0.18); }],
      [128, () => this.add('drop', 128, 0, 1.2, 0, 0.35)],
      [150, () => { this.add('twig', 150, X(0.5), R(0.45)); this.add('rock', 152, X(-0.4), 0.22); }],
      [172, () => { for (let i = 0; i < 5; i++) this.add('petal', 172 + i * 0.6, 0, 0.18); }],
    ];
    const next = steps.find(([at]) => at > s);
    if (next) { next[1](); this.end = next[0] + 0.5; } else this.end = 190;
    this.nextDrop = 220;
  }
  private gate(s: number) {
    const r = this.r, b = stretchAt(s), kind = (this.tutorial && this.gates.length === 0 ? 'fork' : STRETCHES[b].gate) as GateKind, gs = s + 40;
    const len = kind === 'fork' ? 16 : kind === 'chute' ? 1.2 : 1.6, truth = Math.floor(r() * (kind === 'fork' ? 2 : 3));
    // options as lateral ranges: fork = left/right branches round an island; chute and curtain = three openings
    const opts: [number, number][] = kind === 'fork' ? [[-1.6, -0.3], [0.3, 1.6]] : kind === 'chute' ? [[-1.05, -0.4], [-0.3, 0.3], [0.4, 1.05]] : [[-0.95, -0.5], [-0.22, 0.22], [0.5, 0.95]];
    const q: Gate = { id: this.id++, kind, s: gs, len, truth, opts, near: false, done: false, hurt: false };
    this.gates.push(q);
    const mid = (opts[truth][0] + opts[truth][1]) / 2, after = this.lanes ? laneX(clamp(Math.round(mid / LANE), -1, 1)) : mid * 0.5;
    for (let i = 0; i < 3; i++) this.add('petal', gs + len + 3 + i * 0.6, after, 0.18);
    this.safe = after; this.end = gs + len + 8 + r() * 4;
    this.nextGate = this.end + 330 + r() * 160;
  }
}

export class Game {
  track: Track; s = 0; t = 0; x = 0; vx = 0; y = 0; vy = 0; soak = 0; petals = 0; bonus = 0; inv = 0; slow = 0; pool = 0; done = false; ev: Ev[] = [];
  seen = 0; drop = 0; seed: number; tutorial: boolean; private stretch = 0; private hopBuf = 0; private scrapeT = 0;
  /** Lanes mode: true, and the lane the boat is in or moving to (-1, 0, 1). */
  lanes: boolean; lane = 0;
  constructor(seed = 1, tutorial = false, controls: Controls = CONFIG.controls) { this.seed = seed; this.tutorial = tutorial; this.lanes = controls === 'lanes'; this.track = new Track(seed, tutorial, controls); this.track.fill(120); }
  get things() { return this.track.things; }
  get gates() { return this.track.gates; }
  get width() { return this.track.width(this.s); }
  get speed() { return this.done ? 0 : this.track.flow(this.s) * (1 - 0.4 * Math.min(1, this.slow)) * (this.pool > 0 ? 0.75 : 1); }
  get score() { return Math.floor(this.s) + this.petals * 10 + this.bonus; }
  get airborne() { return this.y > 0.06; }
  private soakBy(n: number) { this.soak = Math.min(100, Math.max(0, this.soak + n)); if (this.soak >= 100 && !this.done) { this.done = true; this.ev.push({ k: 'sink' }); } }
  step(cmd: Cmd = {}) {
    if (this.done) return;
    this.t += DT;
    if (cmd.hop) this.hopBuf = 0.15;
    if (this.hopBuf > 0) { this.hopBuf -= DT; if (this.y <= 0 && this.vy <= 0) { this.vy = HOP.v; this.hopBuf = 0; this.ev.push({ k: 'hop' }); } }
    if (this.y > 0 || this.vy > 0) { this.vy -= HOP.g * DT; this.y += this.vy * DT; if (this.y <= 0) { this.y = 0; this.vy = 0; this.ev.push({ k: 'land' }); } }
    const v = this.speed, k = this.track.curv(this.s), W = this.track.width(this.s), steer = Math.max(-1, Math.min(1, cmd.steer ?? 0));
    // steering against drag, a gentle pull to the middle, and the bend throwing the boat outward
    if (this.lanes) {
      // lanes: each press moves one lane; the boat slides there at a steady sideways speed
      if (cmd.lane) this.lane = clamp(this.lane + Math.sign(cmd.lane), -1, 1);
      const dx = laneX(this.lane) - this.x; this.vx = Math.abs(dx) <= LANE_V * DT ? dx / DT : Math.sign(dx) * LANE_V; this.x += this.vx * DT;
    } else {
      const fork = this.gates.some((q) => q.kind === 'fork' && this.s > q.s - 2 && this.s < q.s + q.len);
      const ax = steer * STEER.a - STEER.drag * this.vx - (fork ? 0 : STEER.centre * this.x) - 0.5 * v * v * k;
      this.vx += ax * DT; this.x += this.vx * DT;
    }
    const lim = W / 2 - BOAT_R;
    if (Math.abs(this.x) > lim) { this.x = Math.sign(this.x) * lim; this.vx = -this.vx * 0.35; if (this.scrapeT <= 0) { this.soakBy(3); this.ev.push({ k: 'scrape' }); this.scrapeT = 0.5; } }
    this.scrapeT -= DT; this.inv = Math.max(0, this.inv - DT); this.slow = Math.max(0, this.slow - DT); this.pool = Math.max(0, this.pool - DT); this.drop = Math.max(0, this.drop - DT);
    const s0 = this.s; this.s += v * DT;
    const st = stretchAt(this.s); if (st !== this.stretch) { this.stretch = st; this.ev.push({ k: 'stretch', n: st }); }
    this.track.fill(this.s + 120); this.track.trim(this.s - 6);
    this.collide(s0);
    this.gatesStep(s0);
  }
  private collide(s0: number) {
    for (const t of this.things) {
      if (t.s > this.s + 0.6) break;
      if (t.taken || t.s < s0 - 0.6) continue;
      const ds = Math.abs(t.s - this.s), dx = Math.abs(t.x - this.x);
      if (t.kind === 'petal' && ds < 0.2 && dx < t.r + BOAT_R && this.y < 0.35) { t.taken = true; this.petals++; this.ev.push({ k: 'petal' }); }
      else if (t.kind === 'fold' && ds < 0.2 && dx < t.r + BOAT_R) { t.taken = true; this.soakBy(-30); this.ev.push({ k: 'fold' }); }
      else if (t.kind === 'rock' && Math.hypot(Math.max(0, ds - 0.1), dx) < t.r + 0.09 && this.inv <= 0) { t.taken = true; this.soakBy(22); this.inv = 1; this.slow = 0.6; this.vx = Math.sign(this.x - t.x || 1) * 1.6; this.ev.push({ k: 'hit' }); }
      else if (t.kind === 'twig' && s0 < t.s && this.s >= t.s && dx < t.r + BOAT_R && !this.airborne && this.inv <= 0) { t.taken = true; this.soakBy(15); this.inv = 0.8; this.slow = 0.5; this.ev.push({ k: 'twig' }); }
      else if (t.kind === 'pool' && Math.hypot(ds, dx) < t.r) { const px = t.x - this.x; if (!this.lanes) this.vx += px * 9 * DT; this.pool = 0.25; this.soakBy(7 * DT); if (!t.taken) { t.taken = true; this.ev.push({ k: 'swirl' }); } }
      else if (t.kind === 'drop' && s0 < t.s && this.s >= t.s) { this.soakBy(2); this.drop = 0.5; this.ev.push({ k: 'drop' }); }
    }
  }
  private gatesStep(s0: number) {
    for (const q of this.gates) {
      if (!q.near && q.s - this.s < 14) { q.near = true; this.ev.push({ k: 'near', gate: q.kind }); }
      const o = q.opts, mid = (i: number) => (o[i][0] + o[i][1]) / 2, inOpt = (i: number) => this.x > o[i][0] + BOAT_R * 0.4 && this.x < o[i][1] - BOAT_R * 0.4;
      const toTruth = () => { this.x = this.lanes ? laneX((this.lane = clamp(Math.round(mid(q.truth) / LANE), -1, 1))) : mid(q.truth); this.vx = 0; this.inv = 1.2; this.slow = 1; q.hurt = true; };
      if (q.kind === 'fork' && this.s > q.s && this.s < q.s + q.len) {
        // the island between the branches is a bank (in lanes mode it shoves the boat into a branch)
        if (Math.abs(this.x) < 0.3 + BOAT_R) { this.x = Math.sign(this.x || 1) * (0.3 + BOAT_R); this.vx = -this.vx * 0.3; if (this.lanes) this.lane = Math.sign(this.x); if (this.scrapeT <= 0) { this.soakBy(3); this.ev.push({ k: 'scrape' }); this.scrapeT = 0.5; } }
        const end = q.s + q.len - 1.5, fake = q.truth === 0 ? 1 : 0;
        if (s0 < end && this.s >= end && (fake === 0 ? this.x < 0 : this.x > 0)) { this.soakBy(30); toTruth(); this.ev.push({ k: 'stuck', gate: q.kind }); }
      }
      if (q.kind !== 'fork' && s0 < q.s && this.s >= q.s) {
        const at = [0, 1, 2].find(inOpt);
        if (at !== q.truth) { this.soakBy(at === undefined ? 28 : 35); toTruth(); this.ev.push({ k: 'crash', gate: q.kind }); }
        else if (q.kind === 'chute') { this.drop = 0.7; this.ev.push({ k: 'drop' }); }
      }
      if (!q.done && this.s > q.s + q.len) { q.done = true; if (!q.hurt) { this.seen++; this.bonus += 50; this.ev.push({ k: 'gate', gate: q.kind }); } }
    }
  }
}
