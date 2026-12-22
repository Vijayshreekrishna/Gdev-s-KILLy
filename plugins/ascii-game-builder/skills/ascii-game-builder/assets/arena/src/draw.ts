/**
 * Drawing: everything on screen is a character. The arena is a frame of + - | with a faint dot grid, the storm blows
 * dim letters across the background, letters break into flying punctuation, the dash leaves a trail of strokes along
 * its angle, and wave banners decode out of random glyphs. The painter reads the game and never changes it.
 */
import { A, DASH_LEN, INFO, P_R, mult, type Ev, type FK, type Run } from './sim.ts';
import { C, mix, rgba } from './paint.ts';

const FONT = C.font;
// colours worked out once from the look
const TRAIL = mix(C.glow, C.hero, 0.5), EMPTY = mix(C.glow, C.bg, 0.65), DAZED = mix(C.violet, C.bg, 0.3), STARS = mix(C.violet, '#ffffff', 0.7);
/** each letter's colour, by role in the look */
export const COLOR: Record<FK, string> = { o: C.ice, x: C.red, y: C.gold, '%': C.orange, S: C.lime, s: mix(C.lime, '#ffffff', 0.45), H: C.violet, B: C.pop, p: mix(C.red, C.orange, 0.5) };
const BITS = ".,'`*+:;~^\"", JUNK = '#%@&$*?!/|\\<>=+~^';
type Bit = { x: number; y: number; vx: number; vy: number; t: number; life: number; ch: string; c: string; size: number };
type Text = { x: number; y: number; s: string; c: string; t: number; life: number; size: number };
type Banner = { s: string; sub: string; c: string; t: number; life: number };

export class Painter {
  cv: HTMLCanvasElement; g: CanvasRenderingContext2D; dpr = 1; W = 0; H = 0;
  /** arena origin and size of one unit in CSS pixels */
  ox = 0; oy = 0; u = 10; top = 56; bottom = 0;
  private bg: HTMLCanvasElement | null = null; private bits: Bit[] = []; private texts: Text[] = []; private trail: { x: number; y: number; ch: string; t: number }[] = [];
  private banner: Banner | null = null; private shake = 0; private flash = 0; private flashC = '#fff'; private storm: { x: number; y: number; v: number; ch: string; a: number }[] = []; private time = 0;
  aim: { x: number; y: number } | null = null; dim = false;
  constructor(cv: HTMLCanvasElement) {
    this.cv = cv; this.g = cv.getContext('2d')!;
    for (let i = 0; i < 70; i++) this.storm.push({ x: Math.random(), y: Math.random(), v: 0.04 + Math.random() * 0.08, ch: JUNK[Math.floor(Math.random() * JUNK.length)], a: 0.04 + Math.random() * 0.08 });
  }
  /** Fits the arena inside the space the HUD leaves free (insets in CSS pixels). */
  resize(top: number, bottom: number, left = 0, right = 0) {
    this.dpr = Math.min(2, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight; this.top = top; this.bottom = bottom;
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    const pad = 14, aw = this.W - left - right - pad * 2, side = Math.max(120, Math.min(aw, this.H - top - bottom - pad * 2));
    this.u = side / A; this.ox = left + pad + (aw - side) / 2; this.oy = top + pad + (this.H - top - bottom - pad * 2 - side) / 2;
    this.bg = null;
  }
  sx(x: number) { return this.ox + x * this.u; }
  sy(y: number) { return this.oy + y * this.u; }
  toWorld(px: number, py: number) { return { x: (px - this.ox) / this.u, y: (py - this.oy) / this.u }; }
  private font(px: number, w = 800) { this.g.font = `${w} ${Math.max(6, px)}px ${FONT}`; }
  private ch(s: string, x: number, y: number, c: string, px: number, a = 1, glow = 0) {
    const g = this.g; this.font(px); g.globalAlpha = a; g.fillStyle = c;
    if (glow) { g.shadowColor = c; g.shadowBlur = glow; } g.fillText(s, x, y); if (glow) g.shadowBlur = 0; g.globalAlpha = 1;
  }
  private background() {
    const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext('2d')!, u = this.u;
    g.scale(this.dpr, this.dpr); g.fillStyle = C.bg; g.fillRect(0, 0, this.W, this.H);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 ${Math.max(6, u * 0.8)}px ${FONT}`; g.fillStyle = rgba(C.grid, 0.13);
    const step = u < 11 ? 2 : 1;
    for (let y = 0.5; y < A; y += step) for (let x = 0.5; x < A; x += step) g.fillText('.', this.sx(x), this.sy(y));
    g.fillStyle = rgba(C.glow, 0.55); g.font = `700 ${Math.max(7, u * 1.0)}px ${FONT}`;
    for (let x = 0; x <= A; x += 1) { const ch = x === 0 || x === A ? '+' : '-'; g.fillText(ch, this.sx(x), this.sy(0) - u * 0.15); g.fillText(ch, this.sx(x), this.sy(A) + u * 0.15); }
    for (let y = 1; y < A; y += 1) { g.fillText('|', this.sx(0) - u * 0.15, this.sy(y)); g.fillText('|', this.sx(A) + u * 0.15, this.sy(y)); }
    this.bg = c;
  }
  /** React to what the game did. */
  hear(e: Ev, r: Run) {
    const X = e.x ?? 0, Y = e.y ?? 0;
    if (e.k === 'kill') {
      const c = COLOR[(e.s ?? 'o') as FK] ?? '#fff', n = 9;
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9; this.bits.push({ x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.45 + Math.random() * 0.4, ch: BITS[Math.floor(Math.random() * BITS.length)], c, size: 0.8 + Math.random() * 0.5 }); }
      const m = mult(e.c ?? 0); this.texts.push({ x: X, y: Y - 0.6, s: `+${e.n}${m > 1 ? ' x' + m : ''}`, c: m > 1 ? C.gold : C.ink, t: 0, life: 0.8, size: 0.8 });
    }
    if (e.k === 'pellet') for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; this.bits.push({ x: X, y: Y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, t: 0, life: 0.3, ch: '.', c: COLOR.p, size: 0.7 }); }
    if (e.k === 'boom') { for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, v = 11 + Math.random() * 4; this.bits.push({ x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.38, ch: '#%*'[i % 3], c: i % 2 ? C.orange : C.gold, size: 1.2 }); } this.shake = Math.max(this.shake, 0.35); this.flash = 0.25; this.flashC = C.glow; }
    if (e.k === 'hurt') { this.shake = 0.5; this.flash = 0.45; this.flashC = C.warn; for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28; this.bits.push({ x: X, y: Y, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, t: 0, life: 0.5, ch: '!', c: C.warn, size: 1 }); } }
    if (e.k === 'armor') { this.shake = Math.max(this.shake, 0.18); this.texts.push({ x: X, y: Y - 0.8, s: 'CLANK', c: COLOR.H, t: 0, life: 0.6, size: 0.8 }); }
    if (e.k === 'multi') { const word = ['', '', '', 'TRIPLE', 'QUAD', 'PENTA'][e.n ?? 0] ?? `${e.n}x`; this.texts.push({ x: r.p.x, y: r.p.y - 1.4, s: `${word}! +${e.c}`, c: C.hint, t: 0, life: 1.1, size: 1.2 }); this.shake = Math.max(this.shake, 0.15); }
    if (e.k === 'pick') this.texts.push({ x: X, y: Y - 0.8, s: e.ch === '+' ? '+1 heart' : '+100', c: e.ch === '+' ? C.pink : C.gold, t: 0, life: 0.9, size: 0.9 });
    if (e.k === 'wave') this.banner = { s: `WAVE ${e.n}`, sub: e.n === 1 ? 'the storm begins' : '', c: C.glow, t: 0, life: 1.8 };
    if (e.k === 'boss') this.banner = { s: [...(e.s ?? '')].join(' '), sub: `wave ${e.n} · a word in the storm`, c: COLOR.B, t: 0, life: 2.4 };
    if (e.k === 'clear') this.banner = { s: 'CLEAR', sub: `wave ${e.n} · +${e.c}`, c: C.hint, t: 0, life: 1.4 };
    if (e.k === 'spell') { this.banner = { s: `${e.s}!`, sub: `word broken · +${e.n}`, c: COLOR.B, t: 0, life: 2 }; this.flash = 0.3; this.flashC = C.pop; }
  }
  /** Draw one frame. `dt` is real time, for effects only. */
  frame(r: Run, dt: number) {
    const g = this.g, u = this.u; this.time += dt;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!this.bg) this.background();
    g.drawImage(this.bg!, 0, 0, this.W, this.H);
    // the storm: dim letters blowing across everything
    this.font(Math.max(9, u * 0.9), 600);
    for (const s of this.storm) {
      s.x += s.v * dt * 1.4; s.y += s.v * dt * 0.5; if (s.x > 1.05) { s.x = -0.05; s.y = Math.random(); s.ch = JUNK[Math.floor(Math.random() * JUNK.length)]; } if (s.y > 1.05) s.y = -0.05;
      g.globalAlpha = s.a * (this.dim ? 0.6 : 1); g.fillStyle = C.grid; g.fillText(s.ch, s.x * this.W, s.y * this.H);
    }
    g.globalAlpha = 1;
    // shake
    this.shake = Math.max(0, this.shake - dt); const sh = this.shake * u * 0.5; g.save(); if (sh > 0) g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    // the dash trail: strokes along the dash, fading
    for (const q of this.trail) { q.t += dt; this.ch(q.ch, this.sx(q.x), this.sy(q.y), TRAIL, u * 1.1, Math.max(0, 1 - q.t / 0.3)); }
    this.trail = this.trail.filter((q) => q.t < 0.3);
    if (r.p.dash) { const d = r.p.dash, a = Math.atan2(d.dy, d.dx), ch = strokeFor(a), last = this.trail[this.trail.length - 1]; if (!last || Math.hypot(last.x - r.p.x, last.y - r.p.y) > 0.75) this.trail.push({ x: r.p.x, y: r.p.y, ch, t: 0 }); }
    // pickups
    for (const k of r.picks) { const blink = k.t < 2 && Math.floor(this.time * 8) % 2 === 0; if (!blink) this.ch(k.k === '+' ? '♥' : '$', this.sx(k.x), this.sy(k.y), k.k === '+' ? C.pink : C.gold, u * 1.3, 1, u * 0.8); }
    // the word snake's rope
    if (r.boss) {
      const bs = r.boss.ids.map((id) => r.foes.find((f) => f.id === id)).filter((f) => f && f.born <= 0);
      for (let i = 1; i < bs.length; i++) { const a = bs[i - 1]!, b = bs[i]!; this.ch('·', this.sx((a.x + b.x) / 2), this.sy((a.y + b.y) / 2), COLOR.B, u * 0.9, 0.6); }
    }
    // letters
    for (const f of r.foes) {
      const X = this.sx(f.x), Y = this.sy(f.y), c = COLOR[f.k];
      if (f.k === 'p') { this.ch('•', X, Y, c, u * 1.2, 1, u * 0.6); continue; }
      const size = u * (f.k === 'B' ? 1.9 : f.k === 's' ? 1.25 : f.k === 'H' ? 1.85 : 1.6);
      if (f.born > 0) { // arriving: the letter flickers in between brackets
        const a = Math.floor(this.time * 14) % 2 ? 0.55 : 0.2; this.ch('[', X - size * 0.5, Y, c, size * 0.8, 0.5); this.ch(']', X + size * 0.5, Y, c, size * 0.8, 0.5); this.ch(f.ch, X, Y, c, size, a); continue;
      }
      if (f.k === 'x' && f.st === 1) { // aiming: a dotted line where it will charge
        const on = Math.floor(this.time * 12) % 2 === 0; for (let i = 1; i <= 9; i++) this.ch('·', this.sx(f.x + f.ax * i * 1.1), this.sy(f.y + f.ay * i * 1.1), c, u, on ? 0.85 - i * 0.07 : 0.3);
      }
      let col = c, glow = u * 0.45;
      if (f.k === 'y' && f.st === 1) { col = '#ffffff'; glow = u; }
      if (f.k === 'x' && f.st === 2) glow = u * 1.2;
      if (f.k === 'H' && f.hp === 1) col = DAZED;
      this.ch(f.ch, X, Y, col, size, 1, glow);
      if (f.k === 'H' && f.st === 9) this.ch('~ ~', X, Y - size * 0.75, STARS, size * 0.55, 0.9);
      if (f.k === 'H' && f.hp > 1) { this.ch('[', X - size * 0.55, Y, col, size * 0.9, 0.7); this.ch(']', X + size * 0.55, Y, col, size * 0.9, 0.7); }
    }
    // the @
    const p = r.p, PX = this.sx(p.x), PY = this.sy(p.y);
    if (this.aim && !p.dash && !this.dim && p.charges >= 1) { // where a click would dash
      const dx = this.aim.x - p.x, dy = this.aim.y - p.y, l = Math.hypot(dx, dy);
      if (l > 0.5) { const ux = dx / l, uy = dy / l; let ex = p.x, ey = p.y; for (let i = 1; i <= DASH_LEN; i++) { const nx = p.x + ux * i, ny = p.y + uy * i; if (nx < P_R || ny < P_R || nx > A - P_R || ny > A - P_R) break; ex = nx; ey = ny; if (i < DASH_LEN) this.ch('·', this.sx(nx), this.sy(ny), C.hint, u, 0.45); } this.ch('x', this.sx(ex), this.sy(ey), C.hint, u * 0.9, 0.7); }
    }
    const blink = p.inv > 0 && !p.dash && Math.floor(this.time * 16) % 2 === 0;
    if (!blink && !(r.over && Math.floor(this.time * 6) % 2)) this.ch('@', PX, PY, p.dash ? C.hero : C.glow, u * 1.8, 1, u * (p.dash ? 1.6 : 0.9));
    // charges as little dots under the @
    for (let i = 0; i < p.max; i++) this.ch(i < p.charges ? '•' : '·', PX + (i - (p.max - 1) / 2) * u * 0.55, PY + u * 0.95, i < p.charges ? TRAIL : EMPTY, u * 0.7, 0.9);
    // flying bits and texts
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.92; b.vy *= 0.92; this.ch(b.ch, this.sx(b.x), this.sy(b.y), b.c, u * b.size, Math.max(0, 1 - b.t / b.life)); }
    this.bits = this.bits.filter((b) => b.t < b.life);
    for (const t of this.texts) { t.t += dt; this.ch(t.s, this.sx(t.x), this.sy(t.y - t.t * 1.6), t.c, Math.max(11, u * t.size), Math.max(0, 1 - (t.t / t.life) ** 2), 6); }
    this.texts = this.texts.filter((t) => t.t < t.life);
    g.restore();
    // the chain, top of the arena
    if (r.combo >= 2 && !this.dim) {
      const m = mult(r.combo), a = Math.min(1, r.comboT / 0.6), x = this.sx(A / 2), y = this.sy(1.6);
      this.ch(`${r.combo} chain${m > 1 ? '  x' + m : ''}`, x, y, m >= 4 ? C.pop : m >= 2 ? C.gold : C.ink, Math.max(13, u * (1.1 + Math.min(0.6, m * 0.08))), a, 8);
      const w = u * 8 * (r.comboT / 2.2); g.globalAlpha = 0.6 * a; g.fillStyle = C.gold; g.fillRect(x - w / 2, y + u * 0.8, w, Math.max(2, u * 0.12)); g.globalAlpha = 1;
    }
    // banner: decodes out of random glyphs
    if (this.banner) {
      const b = this.banner; b.t += dt; const rev = Math.min(1, b.t / 0.5), out = b.t > b.life - 0.3 ? (b.life - b.t) / 0.3 : 1;
      const s = [...b.s].map((c, i) => (c === ' ' || i / b.s.length < rev ? c : JUNK[Math.floor(Math.random() * JUNK.length)])).join('');
      const size = Math.min(u * 3, (this.W * 0.9) / Math.max(4, b.s.length) / 0.62);
      this.ch(s, this.sx(A / 2), this.sy(A * 0.42), b.c, size, Math.max(0, out), size * 0.5);
      if (b.sub) this.ch(b.sub, this.sx(A / 2), this.sy(A * 0.42) + size * 0.85, C.ink, Math.max(12, u * 0.9), Math.max(0, out) * 0.85);
      if (b.t >= b.life) this.banner = null;
    }
    // flash
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 1.8); g.globalAlpha = this.flash * 0.35; g.fillStyle = this.flashC; g.fillRect(0, 0, this.W, this.H); g.globalAlpha = 1; }
    if (this.dim) { g.fillStyle = rgba(C.bg, 0.45); g.fillRect(0, 0, this.W, this.H); }
  }
  clearFx() { this.bits = []; this.texts = []; this.trail = []; this.banner = null; this.shake = 0; this.flash = 0; }
}

/** The stroke character that follows an angle: - / | \ */
export function strokeFor(a: number) { const k = ((Math.round(a / (Math.PI / 4)) % 4) + 4) % 4; return ['-', '\\', '|', '/'][k]; }

/** The app icon: an @ in the middle of a storm of letters, inside an ASCII frame. */
export function paintIcon(n: number) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, f = n / 8;
  g.fillStyle = C.bg; g.fillRect(0, 0, n, n); g.textAlign = 'center'; g.textBaseline = 'middle';
  const rows = ['+------+', '|o  x  |', '| \\  S |', '|  \\@  |', '|%  -- |', '| y   H|', '|  o   |', '+------+'];
  const col: Record<string, string> = { o: COLOR.o, x: COLOR.x, S: COLOR.S, '%': COLOR['%'], y: COLOR.y, H: COLOR.H, '@': C.glow, '\\': TRAIL, '-': TRAIL, '|': rgba(C.glow, 0.6), '+': rgba(C.glow, 0.6) };
  rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (ch === ' ') return; const edge = rx === 0 || rx === 7 || ry === 0 || ry === 7;
    g.font = `800 ${f * (ch === '@' ? 1.6 : 1.05)}px ${FONT}`; g.fillStyle = edge ? rgba(C.glow, 0.6) : col[ch] ?? '#fff';
    if (ch === '@') { g.shadowColor = C.glow; g.shadowBlur = f * 0.8; } g.fillText(edge ? (ry === 0 || ry === 7 ? (rx === 0 || rx === 7 ? '+' : '-') : '|') : ch, (rx + 0.5) * f, (ry + 0.55) * f); g.shadowBlur = 0;
  }));
  return c;
}
