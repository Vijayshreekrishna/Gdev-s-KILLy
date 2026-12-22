import { Container, Graphics } from 'pixi.js';
import { W, type Ev, type Game } from './sim.ts';
import { WORLDS } from './levels.ts';

/** Drawing only. Reads the game, never changes it. All art is made here in code. */
export class Stage {
  root = new Container(); g!: Game; calm = 1;
  private bg = new Graphics(); private things = new Graphics(); private fx = new Graphics(); private time = 0;
  private bits: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
  constructor() { this.root.addChild(this.bg, this.things, this.fx); }
  set(g: Game) { this.g = g; this.bits = []; }
  hear(e: Ev) { if (e.k === 'catch' || e.k === 'hit') for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; this.bits.push({ x: e.x!, y: e.y!, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3 - 2, t: 0, c: e.k === 'hit' ? '#9aa6b6' : '#ffd23a' }); } }
  draw(dt: number, w: number, h: number) {
    const g = this.g, s = Math.min(w / W, h / 11), ox = (w - W * s) / 2, X = (x: number) => ox + x * s, Y = (y: number) => y * s + (h - 11 * s) / 2; this.time += dt;
    const sky = WORLDS[g.lv.world].sky, b = this.bg.clear(); for (let i = 0; i < 10; i++) b.rect(0, (h * i) / 10, w, h / 10 + 1).fill(mix(sky[0], sky[1], i / 9));
    b.rect(X(0), Y(9.6), W * s, h).fill({ color: '#000000', alpha: 0.2 });
    const t = this.things.clear();
    for (const it of g.items) { if (it.done) continue; if (it.rock) t.circle(X(it.x), Y(it.y), s * 0.35).fill('#8a8a94').stroke({ color: '#2a2433', width: 3 }); else { t.roundRect(X(it.x) - s * 0.3, Y(it.y) - s * 0.4, s * 0.6, s * 0.8, s * 0.2).fill('#ff7a1a').stroke({ color: '#2a2433', width: 3 }); t.circle(X(it.x), Y(it.y), s * 0.15).fill({ color: '#ffe28a', alpha: 0.6 + 0.4 * Math.sin(this.time * 8 + it.x) }); } }
    t.roundRect(X(g.x) - s * 0.9, Y(9), s * 1.8, s * 0.6, s * 0.15).fill('#c98b4a').stroke({ color: '#2a2433', width: 3 });
    const f = this.fx.clear(); for (const p of this.bits) { p.t += dt * 1.5; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 6 * dt; f.circle(X(p.x), Y(p.y), s * 0.08).fill({ color: p.c, alpha: 1 - p.t }); } this.bits = this.bits.filter((p) => p.t < 1);
  }
}
const mix = (a: string, b: string, k: number) => { const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
/** App icon, drawn in code. The QA script saves it as public/icon-192.png and icon-512.png. */
export function icon(n: number) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, k = n / 512; g.scale(k, k); const l = g.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, '#2b3f73'); l.addColorStop(1, '#f2a65a'); g.fillStyle = l; g.fillRect(0, 0, 512, 512); g.fillStyle = '#ff7a1a'; g.strokeStyle = '#2a2433'; g.lineWidth = 14; g.beginPath(); g.roundRect(186, 120, 140, 190, 50); g.fill(); g.stroke(); g.fillStyle = '#c98b4a'; g.beginPath(); g.roundRect(110, 380, 292, 70, 24); g.fill(); g.stroke(); return c; }
