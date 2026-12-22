/**
 * Everything is drawn with letters. Tiles the diya lights glow warm and fade with distance; tiles you remember are a
 * dim blue. Bhoots are letters, the player is @, and every effect is made of characters too: numbers that float up,
 * a bhoot breaking into flying glyphs when it fades, a ring of * for mantras, and a scramble of random characters
 * that settles into the new floor when you go down.
 */
import { W, H, WALL, STAIRS, WATER, MOSS, MT, INFO, lightOf, type Run, type Ev } from './sim.ts';
import { C, rgb, rgba, mix } from './paint.ts';

export const FONT = C.font;
const LH = 1.18, JUNK = '#%&*+=-:;~<>?!$@/\\|^';
interface Fx { kind: 'num' | 'shard' | 'ring' | 'flash'; x: number; y: number; vx: number; vy: number; t: number; life: number; ch: string; col: string; size: number }
type RGB = [number, number, number];
const TILE: Record<number, [string, RGB]> = { 0: ['#', rgb(C.wall)], 1: ['.', rgb(C.floor)], 2: ['>', rgb(C.exit)], 3: ['~', rgb(C.water)], 4: ['"', rgb(C.plant)] };
// colours worked out once from the look: remembered tiles, unseen items, sleeping z, a poisoned hero, the hurt edge
const REM = { wall: mix(C.memory, C.bg, 0.7), exit: mix(C.exit, C.bg, 0.5), water: mix(C.water, C.bg, 0.75), plant: mix(C.plant, C.bg, 0.75) };
const UNSEEN = mix(C.mute, C.bg, 0.3), ZZ = mix(C.mute, C.white, 0.3), SICK = mix(C.hero, C.lime, 0.5), HURT = mix(C.warn, '#000000', 0.2), LAMP = rgb(C.glow);

export class Painter {
  c: CanvasRenderingContext2D; canvas: HTMLCanvasElement;
  fs = 20; cw = 13; ch = 24; asp = 0.64; ox = 0; oy = 0; full = true; area = { x: 0, y: 0, w: 100, h: 100 };
  camX = 0; camY = 0; fx: Fx[] = []; shake = 0; hurtT = 0; scrT = 0; time = 0; winT = 0;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.c = canvas.getContext('2d')!; }

  /** fit the map in `area` (device px); if it would need letters smaller than minFs, follow the player instead */
  layout(area: { x: number; y: number; w: number; h: number }, minFs: number, maxFs: number, asp = 0.64) {
    this.area = area; this.asp = asp; const fit = Math.min(area.w / (W * asp), area.h / (H * LH));
    this.full = fit >= minFs; this.fs = Math.floor(this.full ? Math.min(fit, maxFs) : minFs);
    this.cw = this.fs * asp; this.ch = this.fs * LH;
  }
  private target(r: Run): [number, number] {
    const vc = this.area.w / this.cw, vr = this.area.h / this.ch;
    const tx = vc >= W ? -(vc - W) / 2 : Math.max(0, Math.min(W - vc, r.px + 0.5 - vc / 2));
    const ty = vr >= H ? -(vr - H) / 2 : Math.max(0, Math.min(H - vr, r.py + 0.5 - vr / 2));
    return [tx, ty];
  }
  snap(r: Run) { [this.camX, this.camY] = this.target(r); this.place(); }
  private place() { this.ox = this.area.x - this.camX * this.cw; this.oy = this.area.y - this.camY * this.ch; }
  cellAt(px: number, py: number): [number, number] | null {
    const x = Math.floor((px - this.ox) / this.cw), y = Math.floor((py - this.oy) / this.ch);
    return x >= 0 && y >= 0 && x < W && y < H ? [x, y] : null;
  }
  cellCenter(x: number, y: number): [number, number] { return [this.ox + (x + 0.5) * this.cw, this.oy + (y + 0.5) * this.ch]; }
  reset() { this.fx = []; this.shake = 0; this.hurtT = 0; this.scrT = 0; this.winT = 0; }
  scramble() { this.scrT = 0.7; }

  private add(kind: Fx['kind'], x: number, y: number, ch: string, col: string, o: Partial<Fx> = {}) { this.fx.push({ kind, x, y, vx: 0, vy: 0, t: 0, life: 0.9, ch, col, size: 1, ...o }); }
  private shards(x: number, y: number, ch: string, col: string, n: number, sp = 5) {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = sp * (0.4 + Math.random()); this.add('shard', x + 0.5, y + 0.5, k === 0 ? ch : JUNK[Math.floor(Math.random() * JUNK.length)], col, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: 0.6 + Math.random() * 0.5, size: 0.6 + Math.random() * 0.5 }); }
  }
  events(evs: Ev[], r: Run) {
    for (const e of evs) {
      const [x, y] = [e.x, e.y];
      if (e.k === 'hit') { this.add('num', x + 0.5, y, String(e.n), C.gold); this.add('flash', x, y, '', C.white, { life: 0.16 }); this.shards(x, y, '\'', C.hero, 3, 3); }
      else if (e.k === 'miss') this.add('num', x + 0.5, y, 'miss', C.mute, { size: 0.7 });
      else if (e.k === 'hurt') { this.add('num', x + 0.5, y, `-${e.n}`, C.warn); this.hurtT = 0.35; this.shake = Math.min(1, 0.3 + e.n * 0.06); }
      else if (e.k === 'dodge') this.add('num', x + 0.5, y, 'dodge', C.ice, { size: 0.7 });
      else if (e.k === 'kill') this.shards(x, y, e.ch, e.col, 12, 6);
      else if (e.k === 'wake') this.add('num', x + 0.5, y, '!', e.col, { size: 1.2 });
      else if (e.k === 'blink') { this.add('ring', x + 0.5, y + 0.5, '*', e.col, { life: 0.5 }); this.shake = 0.4; }
      else if (e.k === 'pick') { const inf = e.what ? INFO[e.what as keyof typeof INFO] : null; this.add('num', x + 0.5, y, `+${inf?.ch ?? ''}`, inf?.col ?? C.gold, { size: 0.9 }); }
      else if (e.k === 'use') { const inf = e.what ? INFO[e.what as keyof typeof INFO] : null; this.add('ring', x + 0.5, y + 0.5, inf?.ch === '?' ? '*' : '+', inf?.col ?? C.white, { life: 0.7 }); }
      else if (e.k === 'lvl') { this.add('ring', x + 0.5, y + 0.5, '*', C.gold, { life: 0.9 }); this.add('num', x + 0.5, y - 0.4, 'LEVEL UP', C.gold, { size: 0.8, life: 1.4 }); }
      else if (e.k === 'down') { this.scramble(); this.snap(r); }
      else if (e.k === 'dark') { this.hurtT = 0.25; this.add('num', x + 0.5, y, '-1', C.blue, { size: 0.8 }); }
      else if (e.k === 'poison') this.add('num', x + 0.5, y - 0.3, 'poison', C.lime, { size: 0.7 });
      else if (e.k === 'won') { this.winT = 0.01; for (let k = 0; k < 3; k++) this.add('ring', x + 0.5, y + 0.5, '*', C.hint, { life: 1 + k * 0.4 }); this.shards(x, y, '*', C.gold, 30, 9); }
      else if (e.k === 'dead') this.shards(x, y, '@', C.hero, 18, 4);
    }
  }
  busy() { return this.fx.some((f) => f.kind !== 'num' || f.t < 0.4) || this.scrT > 0; }
  update(dt: number, r: Run) {
    this.time += dt; this.shake = Math.max(0, this.shake - dt * 3); this.hurtT = Math.max(0, this.hurtT - dt); this.scrT = Math.max(0, this.scrT - dt); if (this.winT > 0) this.winT += dt;
    const [tx, ty] = this.target(r), k = Math.min(1, dt * 10); this.camX += (tx - this.camX) * k; this.camY += (ty - this.camY) * k; this.place();
    for (const f of this.fx) { f.t += dt; if (f.kind === 'shard') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.9; f.vy = f.vy * 0.9 + dt * 6; } else if (f.kind === 'num') f.y -= dt * 1.1; }
    this.fx = this.fx.filter((f) => f.t < f.life);
  }

  draw(r: Run, o: { hover?: [number, number] | null; label?: string; dim?: boolean } = {}) {
    const c = this.c, { cw, ch, fs } = this, cv = this.canvas;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = C.bg; c.fillRect(0, 0, cv.width, cv.height);
    const sh = this.shake * fs * 0.25; c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    c.font = `${fs}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const L = lightOf(r), fl = 0.94 + 0.04 * Math.sin(this.time * 7.3) + 0.025 * Math.sin(this.time * 13.7), t = this.time;
    const x0 = Math.max(0, Math.floor(-this.ox / cw) - 1), x1 = Math.min(W, Math.ceil((cv.width - this.ox) / cw) + 1), y0 = Math.max(0, Math.floor(-this.oy / ch) - 1), y1 = Math.min(H, Math.ceil((cv.height - this.oy) / ch) + 1);
    const scr = this.scrT / 0.7;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * W + x, seen = r.seen[i], vis = r.vis[i], tl = r.map[i], cx = this.ox + (x + 0.5) * cw, cy = this.oy + (y + 0.5) * ch;
      if (scr > 0 && Math.random() < scr * 0.9) { if (seen || Math.random() < scr * 0.4) { c.fillStyle = rgba(C.hint, 0.25 + scr * 0.5); c.fillText(JUNK[Math.floor(Math.random() * JUNK.length)], cx, cy); } continue; }
      if (!seen) continue;
      let [g, col] = TILE[tl] ?? TILE[1];
      if (tl === WATER) g = Math.sin(t * 2 + x * 0.8 + y * 1.3) > 0.3 ? '-' : '~';
      if (vis) {
        const d = Math.hypot(x - r.px, y - r.py), b = Math.max(0.22, Math.min(1, 1.05 - d / (L + 1.2))) * fl;
        if (tl === WALL) { c.fillStyle = `rgb(${col[0] * 0.17 * b | 0},${col[1] * 0.17 * b | 0},${col[2] * 0.17 * b | 0})`; c.fillRect(cx - cw / 2, cy - ch / 2, cw + 0.5, ch + 0.5); }
        const warm = tl === WATER ? 0 : 0.07; // lit tiles take a little of the lamp's colour (not water)
        c.fillStyle = `rgb(${Math.min(255, col[0] * b * (1 - warm) + LAMP[0] * warm * b) | 0},${Math.min(255, col[1] * b * (1 - warm) + LAMP[1] * warm * b) | 0},${Math.min(255, col[2] * b * (1 - warm) + LAMP[2] * warm * b) | 0})`;
      } else {
        if (tl === WALL) { c.fillStyle = REM.wall; c.fillRect(cx - cw / 2, cy - ch / 2, cw + 0.5, ch + 0.5); }
        c.fillStyle = tl === STAIRS ? REM.exit : tl === WATER ? REM.water : tl === MOSS ? REM.plant : C.memory;
      }
      c.fillText(g, cx, cy);
    }
    if (scr <= 0.2) {
      for (const it of r.items) {
        const i = it.y * W + it.x; if (!(r.vis[i] || (it.seen && r.seen[i]))) continue;
        const inf = INFO[it.k], [cx, cy] = this.cellCenter(it.x, it.y);
        c.fillStyle = r.vis[i] ? inf.col : UNSEEN;
        if (it.k === 'kalash' && r.vis[i]) { c.save(); c.shadowColor = inf.col; c.shadowBlur = fs * (0.8 + 0.4 * Math.sin(t * 4)); c.font = `bold ${fs * 1.2}px ${FONT}`; c.fillText(inf.ch, cx, cy); c.restore(); }
        else c.fillText(inf.ch, cx, cy);
      }
      for (const m of r.mons) {
        if (!r.vis[m.y * W + m.x]) continue; const ty = MT[m.t], [cx, cy] = this.cellCenter(m.x, m.y);
        c.save(); c.globalAlpha = m.awake ? 1 : 0.6; c.fillStyle = ty.col;
        if (ty.boss) { c.shadowColor = ty.col; c.shadowBlur = fs * 0.7; c.font = `bold ${fs * 1.35}px ${FONT}`; }
        else if (m.awake) { c.shadowColor = ty.col; c.shadowBlur = fs * 0.25; c.font = `bold ${fs}px ${FONT}`; }
        if (r.map[m.y * W + m.x] === WALL) c.globalAlpha *= 0.55;
        c.fillText(ty.ch, cx, cy); c.restore();
        if (!m.awake) { c.save(); c.font = `${fs * 0.5}px ${FONT}`; c.fillStyle = ZZ; c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 3 + m.id); c.fillText('z', cx + cw * 0.5, cy - ch * 0.45 - Math.sin(t * 2 + m.id) * 2); c.restore(); }
      }
      if (r.over !== 'dead') {
        const [px, py] = this.cellCenter(r.px, r.py);
        c.save(); c.shadowColor = C.glow; c.shadowBlur = fs * 0.9 * fl; c.fillStyle = r.poison ? SICK : C.hero; c.font = `bold ${fs * 1.05}px ${FONT}`; c.fillText('@', px, py); c.restore();
        if (r.shield > 0) { c.save(); c.font = `${fs * 0.55}px ${FONT}`; c.fillStyle = C.blue; for (let k = 0; k < 8; k++) { const a = t * 2 + (k * Math.PI) / 4; c.fillText('·', px + Math.cos(a) * cw * 1.1, py + Math.sin(a) * ch * 0.75); } c.restore(); }
      }
    }
    // the lantern: darkness closes in beyond the diya's reach
    const [lx, ly] = this.cellCenter(r.px, r.py), R0 = (L + 0.5) * cw * 0.9, R1 = (L + 4) * cw * 1.4;
    const gr = c.createRadialGradient(lx, ly, R0, lx, ly, R1); gr.addColorStop(0, rgba(C.bg, 0)); gr.addColorStop(1, rgba(C.bg, r.oil > 0 ? 0.55 : 0.75));
    c.fillStyle = gr; c.fillRect(-20, -20, cv.width + 40, cv.height + 40);
    for (const f of this.fx) {
      const a = Math.max(0, 1 - f.t / f.life), px = this.ox + f.x * cw, py = this.oy + f.y * ch;
      c.save(); c.globalAlpha = a;
      if (f.kind === 'flash') { c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(this.ox + f.x * cw, this.oy + f.y * ch, cw, ch); }
      else if (f.kind === 'ring') { c.fillStyle = f.col; c.font = `${fs * 0.7}px ${FONT}`; const rad = (0.5 + (f.t / f.life) * 3.5); for (let k = 0; k < 16; k++) { const an = (k / 16) * 6.283 + f.t; c.fillText(f.ch, px + Math.cos(an) * rad * cw * 1.3, py + Math.sin(an) * rad * ch * 0.8); } }
      else { c.fillStyle = f.col; c.font = `bold ${fs * f.size}px ${FONT}`; c.shadowColor = '#000'; c.shadowBlur = 4; c.fillText(f.ch, px, py); }
      c.restore();
    }
    if (o.hover && !o.dim) {
      const [hx, hy] = o.hover, X = this.ox + hx * cw, Y = this.oy + hy * ch;
      c.strokeStyle = rgba(C.glow, 0.7); c.lineWidth = Math.max(1, fs / 14); c.strokeRect(X + 1, Y + 1, cw - 2, ch - 2);
      if (o.label) { c.font = `${Math.max(12, fs * 0.62)}px ${FONT}`; const tw = c.measureText(o.label).width + 12, bx = Math.min(Math.max(4, X + cw / 2 - tw / 2), cv.width - tw - 4), by = Y - ch * 0.75 < 4 ? Y + ch * 1.1 : Y - ch * 0.75; c.fillStyle = rgba(C.panel, 0.92); c.fillRect(bx, by - fs * 0.45, tw, fs * 0.9); c.fillStyle = C.ink; c.textAlign = 'left'; c.fillText(o.label, bx + 6, by); c.textAlign = 'center'; }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (this.hurtT > 0) { const v = c.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.3, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.75); v.addColorStop(0, rgba(HURT, 0)); v.addColorStop(1, rgba(HURT, this.hurtT * 1.3)); c.fillStyle = v; c.fillRect(0, 0, cv.width, cv.height); }
    if (this.winT > 0) { c.fillStyle = rgba(C.hint, 0.35 - this.winT * 0.2); c.fillRect(0, 0, cv.width, cv.height); }
    if (o.dim) { c.fillStyle = rgba(C.bg, 0.45); c.fillRect(0, 0, cv.width, cv.height); }
  }
}

/** app icon: a glowing @ in a lit stone corridor, a > going down */
export function paintIcon(c: CanvasRenderingContext2D, S: number) {
  c.fillStyle = C.bg; c.fillRect(0, 0, S, S);
  const g = c.createRadialGradient(S / 2, S / 2, S * 0.05, S / 2, S / 2, S * 0.62); g.addColorStop(0, rgba(C.glow, 0.35)); g.addColorStop(1, rgba(C.glow, 0)); c.fillStyle = g; c.fillRect(0, 0, S, S);
  c.textAlign = 'center'; c.textBaseline = 'middle'; const f = S / 7; c.font = `bold ${f}px ${FONT}`;
  const rows = ['#######', '#.....#', '#.~~..#', '#..@..#', '#....>#', '#.....#', '#######'];
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const d = Math.hypot(x - 3, y - 3), b = Math.max(0.35, 1 - d / 5);
    if (ch === '@') return;
    const k = rgb(ch === '#' ? C.wall : ch === '~' ? C.water : C.floor);
    c.fillStyle = ch === '>' ? C.exit : `rgb(${k[0] * b | 0},${k[1] * b | 0},${k[2] * b | 0})`;
    c.fillText(ch, (x + 0.5) * f, (y + 0.55) * f);
  }));
  c.save(); c.shadowColor = C.glow; c.shadowBlur = S * 0.08; c.fillStyle = C.hero; c.font = `bold ${f * 1.9}px ${FONT}`; c.fillText('@', S / 2, S / 2 + f * 0.05); c.restore();
}
