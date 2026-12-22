// Lane Dash: the runner moves forward on its own; the player switches between 3 lanes to dodge rows of barriers.
// A level is won by surviving `rows` rows. Hitting a barrier loses.
export interface Level { name: string; speed: number; gap: number; maxBlocked: number; rows: number; seed: number }
export const DT = 1 / 60;
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Game {
  lv: Level; r: () => number; lane = 1; t = 0; next = 1; passed = 0; done = false; won = false;
  rows: { y: number; blocked: boolean[] }[] = []; private cool = 0;
  constructor(lv: Level, seed = lv.seed) { this.lv = lv; this.r = rng(seed); }
  /** move: -1 left, 0 stay, 1 right (one lane per press; 0.12 s between moves). */
  step(move: number) {
    if (this.done) return; this.t += DT; this.cool -= DT;
    if (move && this.cool <= 0) { this.lane = Math.max(0, Math.min(2, this.lane + move)); this.cool = 0.12; }
    this.next -= DT;
    if (this.next <= 0) { this.next = this.lv.gap; const n = 1 + Math.floor(this.r() * this.lv.maxBlocked), blocked = [false, false, false]; while (blocked.filter(Boolean).length < Math.min(n, 3)) blocked[Math.floor(this.r() * 3)] = true; this.rows.push({ y: 20, blocked }); }
    for (const row of this.rows) { const before = row.y; row.y -= this.lv.speed * DT; if (before > 0 && row.y <= 0) { if (row.blocked[this.lane]) { this.done = true; return; } this.passed++; } }
    this.rows = this.rows.filter((row) => row.y > -2);
    if (this.passed >= this.lv.rows) { this.done = true; this.won = true; }
  }
}
