/**
 * Game rules. No drawing, no DOM, no timers: the same seed and the same inputs always give the same result,
 * so tests and robot players can run thousands of games in Node.
 *
 * Starter game "Lantern Catch": move the basket, catch lanterns, dodge rocks. Replace freely.
 */
export const DT = 1 / 60, W = 10, SPEED = 9;
export interface Level { name: string; world: number; goal: number; time: number; rate: number; fall: number; rocks: number; seed: number; lesson?: boolean }
export interface Item { x: number; y: number; v: number; rock: boolean; done: boolean }
export interface Ev { k: string; x?: number; y?: number; n?: number }
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Game {
  lv: Level; r: () => number; ev: Ev[] = []; items: Item[] = [];
  x = W / 2; t = 0; caught = 0; hearts = 3; done = false; won = false; private next = 0.6;
  /** Pace, in seconds of game time: the first catch, and the longest stretch with no lantern to go for. */
  firstReward = -1; longestWait = 0; private quiet = 0;
  /** The basket moves from the first frame. */
  get firstAction() { return 0; }
  constructor(lv: Level, seed = lv.seed) { this.lv = lv; this.r = rng(seed); }
  /** One tick. dir is -1, 0 or 1 (keys), or `to` is a target x (touch or mouse). */
  step(dir: number, to?: number) {
    if (this.done) return; this.t += DT;
    const want = to !== undefined ? Math.max(-1, Math.min(1, (to - this.x) * 3)) : dir;
    this.x = Math.max(0.6, Math.min(W - 0.6, this.x + want * SPEED * DT));
    // never leave the player with nothing to go for: no lantern falling means the next one comes soon, and is a lantern
    const lantern = this.items.some((it) => !it.done && !it.rock);
    this.next -= DT; if (!lantern) this.next = Math.min(this.next, 0.3);
    if (this.next <= 0) { this.next = (1 / this.lv.rate) * (0.6 + this.r() * 0.8); const rock = this.r() < this.lv.rocks && lantern; this.items.push({ x: 0.6 + this.r() * (W - 1.2), y: -1, v: this.lv.fall * (0.85 + this.r() * 0.3), rock, done: false }); }
    for (const it of this.items) {
      if (it.done) continue; it.y += it.v * DT;
      if (it.y >= 9 && it.y < 9.6 && Math.abs(it.x - this.x) < 0.9) {
        it.done = true;
        if (it.rock) { if (!this.lv.lesson) this.hearts--; this.ev.push({ k: 'hit', x: it.x, y: it.y }); }
        else { this.caught++; if (this.firstReward < 0) this.firstReward = this.t; this.ev.push({ k: 'catch', x: it.x, y: it.y, n: this.caught }); }
      } else if (it.y > 11) it.done = true;
    }
    this.items = this.items.filter((it) => !it.done || it.y < 11);
    this.quiet = this.items.some((it) => !it.done && !it.rock && it.y > 0 && it.y < 9.6) ? 0 : this.quiet + DT; this.longestWait = Math.max(this.longestWait, this.quiet);
    if (this.hearts <= 0) { this.done = true; this.won = false; this.ev.push({ k: 'lose' }); }
    else if (!this.lv.lesson && this.caught >= this.lv.goal) { this.done = true; this.won = true; this.ev.push({ k: 'win' }); }
    else if (!this.lv.lesson && this.t >= this.lv.time) { this.done = true; this.won = false; this.ev.push({ k: 'lose' }); }
  }
  get left() { return Math.max(0, this.lv.time - this.t); }
  /** Stars: win, then keep hearts. */
  stars() { return this.won ? Math.min(3, this.hearts) : 0; }
}
