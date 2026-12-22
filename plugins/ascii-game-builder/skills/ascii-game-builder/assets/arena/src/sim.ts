/**
 * Akshar Toofan: the rules, with no drawing, no DOM and no clock. Same seed and same commands give the same game.
 *
 * You are the @ in a square arena where a storm of letters comes in waves. You move only by dashing: a dash is a short,
 * fast line in any direction, and you are safe while it lasts. Every letter the dash passes through breaks, and each
 * break hands the dash charge straight back, so a good line chains into the next. Touching a letter when you are not
 * dashing costs a heart. Every fifth wave a word comes as a snake of letters.
 */
export const A = 30, DT = 1 / 60, P_R = 0.42, DASH_LEN = 9, DASH_T = 0.12, INV_T = 1.3, COMBO_T = 2.2;
export type FK = 'o' | 'x' | 'y' | 'S' | 's' | 'H' | '%' | 'B' | 'p';
export type Mode = 'run' | 'daily' | 'lesson';
export type Mod = '' | 'fast' | 'glass' | 'bombs' | 'two' | 'swarm';
export const MODS: Record<Exclude<Mod, ''>, string> = {
  fast: 'Fast storm: every letter moves a quarter faster',
  glass: 'Glass @: one heart only, but double points',
  bombs: 'Bomb season: % bombs everywhere',
  two: 'Two dashes: only two charges, but they come back quicker',
  swarm: 'Swarm: half as many letters again',
};
/** What each letter is, for the guide. */
export const INFO: Record<Exclude<FK, 'p'>, { name: string; text: string; pts: number; r: number }> = {
  o: { name: 'bulbula', text: 'drifts after you', pts: 10, r: 0.5 },
  x: { name: 'kaanta', text: 'stops, aims (a dotted line), then charges', pts: 20, r: 0.5 },
  y: { name: 'guleil', text: 'keeps its distance and shoots pellets (dash through them)', pts: 25, r: 0.55 },
  '%': { name: 'patakha', text: 'a bomb: break it and it blows up the letters around it', pts: 15, r: 0.55 },
  S: { name: 'saanp', text: 'splits into two fast little s', pts: 15, r: 0.6 },
  s: { name: 'sapola', text: 'small and quick', pts: 10, r: 0.4 },
  H: { name: 'haathi', text: 'armoured: the first hit stops your dash, the second breaks it', pts: 40, r: 0.65 },
  B: { name: 'shabd', text: 'a word snake every fifth wave: break every letter', pts: 30, r: 0.6 },
};
export const BOSS = ['TOOFAN', 'AANDHI', 'BIJLI', 'BAVANDAR', 'GHANGHOR', 'CHAKRAVAT', 'MAHATOOFAN'];

export interface Foe { id: number; k: FK; x: number; y: number; vx: number; vy: number; r: number; hp: number; st: number; t: number; born: number; ch: string; still?: boolean; ax: number; ay: number }
export interface Pick { id: number; k: '+' | '$'; x: number; y: number; t: number }
export interface Dash { dx: number; dy: number; left: number; kills: number; x0: number; y0: number }
export interface Player { x: number; y: number; hp: number; maxHp: number; inv: number; charges: number; max: number; regen: number; regenT: number; dash: Dash | null; lx: number; ly: number }
export type Ev = { k: 'dash' | 'kill' | 'hurt' | 'wave' | 'boss' | 'pick' | 'boom' | 'spell' | 'over' | 'shoot' | 'armor' | 'multi' | 'clear' | 'lesson' | 'spawn' | 'pellet' | 'refund'; x?: number; y?: number; n?: number; ch?: string; c?: number; s?: string };
export interface Cmd { dash?: { dx: number; dy: number } }
export interface Run {
  seed: number; mode: Mode; mod: Mod; r: () => number; t: number; p: Player; foes: Foe[]; picks: Pick[];
  wave: number; phase: 'lesson' | 'wave' | 'break'; queue: { k: FK; at: number }[]; breakT: number;
  score: number; combo: number; comboT: number; bestCombo: number; kills: number; dashes: number; lesson: number; nextId: number;
  boss: { word: string; ids: number[]; shootT: number } | null; over: boolean; buf: { dx: number; dy: number; t: number } | null; ev: Ev[];
}

export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Distance from point (px, py) to the segment (ax, ay)-(bx, by). */
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
export const mult = (combo: number) => Math.min(8, 1 + Math.floor(combo / 4));

export function newRun(seed: number, mode: Mode = 'run', mod: Mod = ''): Run {
  const max = mod === 'two' ? 2 : 3, hp = mod === 'glass' ? 1 : 3;
  const r: Run = {
    seed, mode, mod, r: rng(seed), t: 0, foes: [], picks: [], wave: 0, phase: mode === 'lesson' ? 'lesson' : 'break', queue: [], breakT: 1.2,
    p: { x: A / 2, y: A / 2, hp, maxHp: hp, inv: 0, charges: max, max, regen: mod === 'two' ? 0.75 : 1.05, regenT: 0, dash: null, lx: 1, ly: 0 },
    score: 0, combo: 0, comboT: 0, bestCombo: 0, kills: 0, dashes: 0, lesson: 0, nextId: 1, boss: null, over: false, buf: null, ev: [],
  };
  if (mode === 'lesson') r.ev.push({ k: 'lesson', n: 0 });
  return r;
}
const speed = (r: Run) => (1 + Math.min(0.95, (r.wave - 1) * 0.045)) * (r.mod === 'fast' ? 1.25 : 1);

function addFoe(r: Run, k: FK, x: number, y: number, born = 0.9, ch?: string): Foe {
  const f: Foe = { id: r.nextId++, k, x, y, vx: 0, vy: 0, r: k === 'p' ? 0.22 : INFO[k].r, hp: k === 'H' ? 2 : 1, st: 0, t: k === 'x' ? 1.2 + r.r() * 1.2 : k === 'y' ? 1.4 + r.r() : 0, born, ch: ch ?? k, ax: 0, ay: 0 };
  if (k === '%') { const a = r.r() * Math.PI * 2; f.vx = Math.cos(a) * 1.1; f.vy = Math.sin(a) * 1.1; }
  r.foes.push(f); return f;
}
/** A spawn point inside the arena, away from the @. */
function spot(r: Run, near = 8) {
  for (let i = 0; i < 40; i++) { const x = 2 + r.r() * (A - 4), y = 2 + r.r() * (A - 4); if (Math.hypot(x - r.p.x, y - r.p.y) >= near) return { x, y }; }
  return { x: r.p.x < A / 2 ? A - 3 : 3, y: r.p.y < A / 2 ? A - 3 : 3 };
}

export function startWave(r: Run, w: number) {
  r.wave = w; r.phase = 'wave'; r.queue = [];
  if (w % 5 === 0) {
    const word = BOSS[Math.min(BOSS.length - 1, w / 5 - 1)], top = r.p.y > A / 2, y0 = top ? 3 : A - 3, x0 = A / 2 - word.length * 0.75;
    const ids = [...word].map((c, i) => addFoe(r, 'B', x0 + i * 1.5, y0, 1.3, c).id);
    r.boss = { word, ids, shootT: 3 }; r.ev.push({ k: 'boss', s: word, n: w });
    for (let i = 0; i < Math.floor((w - 5) / 5) * 3; i++) r.queue.push({ k: i % 3 === 2 ? '%' : 'o', at: r.t + 2 + i * 1.1 });
    return;
  }
  r.ev.push({ k: 'wave', n: w });
  const n = Math.round((3.5 + w * 1.6) * (r.mod === 'swarm' ? 1.5 : 1)), gap = Math.max(0.32, 1 - w * 0.03);
  const W: [FK, number][] = [['o', Math.max(1.5, 5 - w * 0.2)], ['x', w >= 2 ? 3 : 0], ['%', w >= 3 ? (r.mod === 'bombs' ? 5 : 1.3) : 0], ['y', w >= 4 ? 2 : 0], ['S', w >= 6 ? 2 : 0], ['H', w >= 8 ? 1.8 : 0]];
  const tot = W.reduce((s, [, v]) => s + v, 0);
  let at = r.t + 0.4;
  for (let i = 0; i < n; i++) {
    let q = r.r() * tot, k: FK = 'o'; for (const [kk, v] of W) { if ((q -= v) < 0) { k = kk; break; } }
    r.queue.push({ k, at }); at += r.r() < 0.35 ? 0.12 : gap * (0.6 + r.r() * 0.8);
  }
}

function hurt(r: Run) {
  const p = r.p; p.hp--; p.inv = INV_T; r.combo = 0; r.comboT = 0; r.ev.push({ k: 'hurt', x: p.x, y: p.y, n: p.hp });
  // a shove: letters close by are pushed back, pellets close by are gone
  r.foes = r.foes.filter((f) => !(f.k === 'p' && Math.hypot(f.x - p.x, f.y - p.y) < 3.5));
  for (const f of r.foes) { const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 3.5 && f.k !== 'B') { f.x = clamp(f.x + (dx / d) * (3.5 - d), f.r, A - f.r); f.y = clamp(f.y + (dy / d) * (3.5 - d), f.r, A - f.r); if (f.k === 'x' && f.st === 2) { f.st = 0; f.t = 1; } } }
  if (p.hp <= 0) { r.over = true; r.ev.push({ k: 'over' }); }
}

function hit(r: Run, f: Foe, boom = false) {
  if (!r.foes.includes(f)) return;
  const p = r.p, d = p.dash;
  if (f.k === 'p') { r.foes.splice(r.foes.indexOf(f), 1); r.score += 2; r.ev.push({ k: 'pellet', x: f.x, y: f.y }); return; }
  if (f.k === 'H' && f.hp > 1 && !boom) {
    f.hp--; f.st = 9; f.t = 0.8; if (d) { f.x = clamp(f.x + d.dx * 1.6, f.r, A - f.r); f.y = clamp(f.y + d.dy * 1.6, f.r, A - f.r); }
    p.dash = null; p.inv = Math.max(p.inv, 0.35); r.ev.push({ k: 'armor', x: f.x, y: f.y }); return;
  }
  r.foes.splice(r.foes.indexOf(f), 1);
  r.kills++; r.combo++; r.comboT = COMBO_T; r.bestCombo = Math.max(r.bestCombo, r.combo);
  const pts = INFO[f.k as Exclude<FK, 'p'>].pts * mult(r.combo) * (r.mod === 'glass' ? 2 : 1); r.score += pts;
  r.ev.push({ k: 'kill', x: f.x, y: f.y, ch: f.ch, s: f.k, n: pts, c: r.combo });
  if (d && !boom) { d.kills++; if (p.charges < p.max) { p.charges++; r.ev.push({ k: 'refund' }); } }
  if (f.k === 'S') for (const sg of [-1, 1]) {
    const ax = d ? -d.dy * sg : sg, ay = d ? d.dx * sg : 0, s = addFoe(r, 's', clamp(f.x + ax * 1.3, 0.5, A - 0.5), clamp(f.y + ay * 1.3, 0.5, A - 0.5), 0);
    s.vx = ax * 5; s.vy = ay * 5; s.t = 0.35;
  }
  if (f.k === '%') {
    r.ev.push({ k: 'boom', x: f.x, y: f.y });
    for (const g of [...r.foes]) if (Math.hypot(g.x - f.x, g.y - f.y) < 4.2 && g.born <= 0) hit(r, g, true);
  }
  if (f.k === 'B' && r.boss) {
    r.boss.ids = r.boss.ids.filter((id) => id !== f.id);
    if (!r.boss.ids.length) { const bonus = 60 * r.boss.word.length * (r.mod === 'glass' ? 2 : 1); r.score += bonus; r.ev.push({ k: 'spell', s: r.boss.word, n: bonus }); r.boss = null; }
  }
  if (r.phase !== 'lesson' && r.r() < 0.05) r.picks.push({ id: r.nextId++, k: '$', x: f.x, y: f.y, t: 7 });
}

function startDash(r: Run, dx: number, dy: number) {
  const p = r.p, l = Math.hypot(dx, dy); if (l < 1e-6 || p.charges < 1) return false;
  p.charges--; r.dashes++;
  p.dash = { dx: dx / l, dy: dy / l, left: DASH_LEN, kills: 0, x0: p.x, y0: p.y }; p.lx = dx / l; p.ly = dy / l;
  r.ev.push({ k: 'dash', x: p.x, y: p.y }); return true;
}

function endDash(r: Run) {
  const d = r.p.dash; if (!d) return; r.p.dash = null;
  if (d.kills >= 3) { const bonus = 25 * (d.kills - 2) * (r.mod === 'glass' ? 2 : 1); r.score += bonus; r.ev.push({ k: 'multi', n: d.kills, c: bonus }); }
}

/** One fixed step of the game. */
export function step(r: Run, cmd: Cmd = {}) {
  if (r.over) return;
  const p = r.p; r.t += DT; p.inv = Math.max(0, p.inv - DT);
  if (r.comboT > 0 && (r.comboT -= DT) <= 0) r.combo = 0;
  if (p.charges < p.max) { p.regenT += DT; if (p.regenT >= p.regen) { p.charges++; p.regenT = 0; } } else p.regenT = 0;
  if (cmd.dash) { if (p.dash) r.buf = { ...cmd.dash, t: 0.2 }; else startDash(r, cmd.dash.dx, cmd.dash.dy); }
  if (r.buf && (r.buf.t -= DT) <= 0) r.buf = null;
  // the dash: a fast straight line; whatever it passes through breaks
  if (p.dash) {
    const d = p.dash, stepLen = Math.min(d.left, (DASH_LEN / DASH_T) * DT), ox = p.x, oy = p.y;
    let nx = p.x + d.dx * stepLen, ny = p.y + d.dy * stepLen; const wall = nx < P_R || nx > A - P_R || ny < P_R || ny > A - P_R;
    nx = clamp(nx, P_R, A - P_R); ny = clamp(ny, P_R, A - P_R); p.x = nx; p.y = ny; d.left -= stepLen;
    for (const f of [...r.foes]) { if (f.born > 0 || !p.dash) continue; if (segDist(f.x, f.y, ox, oy, nx, ny) < f.r + P_R + 0.08) hit(r, f); }
    if (p.dash && (d.left <= 1e-6 || wall)) endDash(r);
    if (!p.dash && r.buf) { const b = r.buf; r.buf = null; startDash(r, b.dx, b.dy); }
  }
  moveFoes(r);
  // touching a letter outside a dash (a dazed haathi is harmless for a moment)
  if (!p.dash && p.inv <= 0) for (const f of r.foes) if (f.born <= 0 && !(f.k === 'H' && f.st === 9) && Math.hypot(f.x - p.x, f.y - p.y) < f.r + P_R * 0.8) { hurt(r); break; }
  for (const k of [...r.picks]) {
    if ((k.t -= DT) <= 0) { r.picks.splice(r.picks.indexOf(k), 1); continue; }
    if (Math.hypot(k.x - p.x, k.y - p.y) < 1.2) {
      r.picks.splice(r.picks.indexOf(k), 1);
      if (k.k === '+') p.hp = Math.min(p.maxHp, p.hp + 1); else r.score += 100 * (r.mod === 'glass' ? 2 : 1);
      r.ev.push({ k: 'pick', x: k.x, y: k.y, ch: k.k });
    }
  }
  if (r.phase === 'lesson') lessonStep(r); else waves(r);
}

function waves(r: Run) {
  if (r.phase === 'break') { if ((r.breakT -= DT) <= 0) startWave(r, r.wave + 1); return; }
  while (r.queue.length && r.queue[0].at <= r.t) { const q = r.queue.shift()!, s = spot(r); addFoe(r, q.k, s.x, s.y); r.ev.push({ k: 'spawn', x: s.x, y: s.y, s: q.k }); }
  if (!r.queue.length && !r.foes.some((f) => f.k !== 'p')) {
    const bonus = 25 * r.wave * (r.mod === 'glass' ? 2 : 1); r.score += bonus; r.ev.push({ k: 'clear', n: r.wave, c: bonus });
    if (r.p.hp < r.p.maxHp && (r.wave % 2 === 0 || r.wave % 5 === 0)) { const s = spot(r, 5); r.picks.push({ id: r.nextId++, k: '+', x: s.x, y: s.y, t: 12 }); }
    r.phase = 'break'; r.breakT = 1.6;
  }
}

/** The first game: one idea at a time, then the storm. */
function lessonStep(r: Run) {
  const p = r.p, alive = r.foes.filter((f) => f.k !== 'p').length;
  if (p.dash) return; // the next letters come where the @ lands, never under it
  const next = (n: number) => { r.lesson = n; r.ev.push({ k: 'lesson', n }); };
  if (r.lesson === 0 && r.dashes > 0) {
    next(1); const a = Math.atan2(A / 2 - p.y, A / 2 - p.x), x = clamp(p.x + Math.cos(a) * 6, 3, A - 3), y = clamp(p.y + Math.sin(a) * 6, 3, A - 3); addFoe(r, 'o', x, y, 0.6).still = true;
  } else if (r.lesson === 1 && !alive) {
    next(2); const horiz = Math.abs(p.y - A / 2) < 9, cx = horiz ? clamp(p.x + (p.x < A / 2 ? 7 : -7), 6, A - 6) : clamp(p.x, 6, A - 6), cy = horiz ? clamp(p.y, 6, A - 6) : clamp(p.y + (p.y < A / 2 ? 7 : -7), 6, A - 6);
    for (let i = -1; i <= 1; i++) addFoe(r, 'o', cx + (horiz ? i * 1.6 : 0), cy + (horiz ? 0 : i * 1.6), 0.6).still = true;
  } else if (r.lesson === 2 && !alive) {
    next(3); for (let i = 0; i < 2; i++) { const s = spot(r, 9); addFoe(r, 'o', s.x, s.y, 0.8); }
  } else if (r.lesson === 3 && !alive) { next(4); r.mode = 'run'; r.phase = 'break'; r.breakT = 1.4; }
}

function moveFoes(r: Run) {
  const p = r.p, sp = speed(r);
  for (const f of [...r.foes]) {
    if (f.born > 0) { f.born -= DT; continue; }
    const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const go = (v: number, wob = 0.35) => { const w = Math.sin(r.t * 2.1 + f.id) * wob; f.vx = (ux - uy * w) * v; f.vy = (uy + ux * w) * v; };
    switch (f.k) {
      case 'o': if (f.still) { f.vx = f.vy = 0; } else go(2.4 * sp); break;
      case 'x':
        if (f.st === 0) { go(1.2 * sp); if ((f.t -= DT) <= 0) { f.st = 1; f.t = 0.6; f.ax = ux; f.ay = uy; } }
        else if (f.st === 1) { f.vx = f.vy = 0; if ((f.t -= DT) <= 0) { f.st = 2; f.t = 0.55; } }
        else { f.vx = f.ax * 15 * sp; f.vy = f.ay * 15 * sp; if ((f.t -= DT) <= 0 || f.x <= f.r + 0.01 || f.x >= A - f.r - 0.01 || f.y <= f.r + 0.01 || f.y >= A - f.r - 0.01) { f.st = 0; f.t = 1.3 + r.r() * 1.2; } }
        break;
      case 'y': {
        const want = d < 8.5 ? -1 : d > 11 ? 1 : 0, side = Math.sin(r.t * 0.7 + f.id) > 0 ? 1 : -1;
        f.vx = (ux * want - uy * side * 0.6) * 2 * sp; f.vy = (uy * want + ux * side * 0.6) * 2 * sp;
        f.t -= DT; f.st = f.t < 0.45 ? 1 : 0;
        if (f.t <= 0) { const q = addFoe(r, 'p', f.x + ux * 0.6, f.y + uy * 0.6, 0); q.vx = ux * 6.5 * sp; q.vy = uy * 6.5 * sp; q.t = 4.5; f.t = (2.4 / sp) * (0.8 + r.r() * 0.4); r.ev.push({ k: 'shoot', x: f.x, y: f.y }); }
        break;
      }
      case 'S': go(1.9 * sp); break;
      case 's': if (f.t > 0) f.t -= DT; else go(3.6 * sp, 0.5); break;
      case 'H': if (f.st === 9) { f.vx = f.vy = 0; if ((f.t -= DT) <= 0) f.st = 0; } else go(1.5 * sp, 0.15); break;
      case '%': if (f.x <= f.r + 0.05 || f.x >= A - f.r - 0.05) f.vx = -f.vx; if (f.y <= f.r + 0.05 || f.y >= A - f.r - 0.05) f.vy = -f.vy; break;
      case 'p': f.x += f.vx * DT; f.y += f.vy * DT; if ((f.t -= DT) <= 0 || f.x < -1 || f.x > A + 1 || f.y < -1 || f.y > A + 1) r.foes.splice(r.foes.indexOf(f), 1); continue;
      case 'B': continue;
    }
    f.x = clamp(f.x + f.vx * DT, f.r, A - f.r); f.y = clamp(f.y + f.vy * DT, f.r, A - f.r);
  }
  // the word snake: the first letter left leads, the rest follow on a rope
  if (r.boss) {
    const bs = r.boss.ids.map((id) => r.foes.find((f) => f.id === id)).filter((f): f is Foe => !!f && f.born <= 0);
    if (bs.length) {
      const h = bs[0], dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy) || 1, w = Math.sin(r.t * 1.7) * 0.8, v = (2.6 + 0.12 * r.wave) * (r.mod === 'fast' ? 1.2 : 1);
      h.x = clamp(h.x + ((dx / d) - (dy / d) * w) * v * DT, h.r, A - h.r); h.y = clamp(h.y + ((dy / d) + (dx / d) * w) * v * DT, h.r, A - h.r);
      for (let i = 1; i < bs.length; i++) { const a = bs[i - 1], b = bs[i], ex = b.x - a.x, ey = b.y - a.y, e = Math.hypot(ex, ey) || 1; if (e > 1.5) { b.x = a.x + (ex / e) * 1.5; b.y = a.y + (ey / e) * 1.5; } }
      if (r.wave >= 10 && (r.boss.shootT -= DT) <= 0) {
        r.boss.shootT = 3.2; r.ev.push({ k: 'shoot', x: h.x, y: h.y });
        for (const s of [-0.3, 0, 0.3]) { const a = Math.atan2(dy, dx) + s, q = addFoe(r, 'p', h.x, h.y, 0); q.vx = Math.cos(a) * 6; q.vy = Math.sin(a) * 6; q.t = 4.5; }
      }
    }
  }
  // letters keep a little apart instead of stacking up
  const fs = r.foes.filter((f) => f.born <= 0 && f.k !== 'p' && f.k !== 'B');
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
    if (d < m && d > 1e-6) { const push = (m - d) / 2, ux = dx / d, uy = dy / d; a.x = clamp(a.x - ux * push, a.r, A - a.r); a.y = clamp(a.y - uy * push, a.r, A - a.r); b.x = clamp(b.x + ux * push, b.r, A - b.r); b.y = clamp(b.y + uy * push, b.r, A - b.r); }
  }
}

/**
 * A robot player for tests, balance and the menu demo. It looks at 24 directions and dashes along the one that breaks
 * the most letters and lands somewhere safe; it waits while nothing is close. `skill` 0..1 sets how often it looks
 * again and how well it aims.
 */
export function bot(skill = 0.8, seed = 1) {
  const R = rng(seed * 31 + 7), every = Math.max(1, Math.round(12 - skill * 9)); let n = 0;
  return (r: Run): Cmd => {
    if (++n % every || r.p.dash || r.p.charges < 1) return {};
    const p = r.p, act = r.foes.filter((f) => f.born <= 0), soon = r.foes.filter((f) => f.born > 0 && f.born < 0.4);
    const threat = act.some((f) => { const d = Math.hypot(f.x - p.x, f.y - p.y) - f.r; return f.k === 'p' ? d < 2.4 && (f.vx * (p.x - f.x) + f.vy * (p.y - f.y)) > 0 : d < (f.k === 'x' && f.st === 2 ? 4.5 : 2.4); });
    const full = p.charges >= p.max, prey = act.filter((f) => f.k !== 'p');
    let best = -1e9, bx = 0, by = 0, bh = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), ex = clamp(p.x + dx * DASH_LEN, P_R, A - P_R), ey = clamp(p.y + dy * DASH_LEN, P_R, A - P_R);
      let hits = 0, stop = false, hx = ex, hy = ey; const gone = new Set<Foe>();
      for (const f of [...act].sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y))) {
        if (stop) break; if (segDist(f.x, f.y, p.x, p.y, ex, ey) >= f.r + P_R) continue;
        if (f.k === 'H' && f.hp > 1) { stop = true; hx = f.x - dx; hy = f.y - dy; hits += 1; gone.add(f); continue; }
        gone.add(f); hits += f.k === 'p' ? 0.1 : f.k === '%' ? 1 + act.filter((g) => g !== f && Math.hypot(g.x - f.x, g.y - f.y) < 4.2).length : 1;
      }
      let safe = 9;
      for (const f of [...act, ...soon]) { if (gone.has(f)) continue; const fx = f.x + f.vx * 0.35, fy = f.y + f.vy * 0.35, dd = Math.min(Math.hypot(fx - hx, fy - hy), Math.hypot(f.x - hx, f.y - hy)) - f.r - P_R; safe = Math.min(safe, dd); }
      const edge = Math.min(hx, hy, A - hx, A - hy);
      // with every charge ready and nothing in line, close in on the nearest letter (but not into it)
      const near = full && prey.length ? Math.min(...prey.map((f) => Math.hypot(f.x - hx, f.y - hy))) : 0;
      const v = hits * 10 + Math.min(safe, 5) * 2.2 - (safe < 0.9 ? 40 : 0) + Math.min(edge, 4) * 0.8 - near * 0.6;
      if (v > best) { best = v; bx = dx; by = dy; bh = hits; }
    }
    const keep = p.charges >= 2 || bh >= 2 || threat;
    if (!((bh >= 1 && keep) || threat || (full && prey.length && best > 0))) return {};
    const err = (1 - skill) * 0.35 * (R() * 2 - 1), c = Math.cos(err), s = Math.sin(err);
    return { dash: { dx: bx * c - by * s, dy: bx * s + by * c } };
  };
}

/** Plays one game with a robot until it ends or `cap` seconds pass. */
export function runBot(seed: number, skill = 0.8, cap = 600, mod: Mod = '') {
  const r = newRun(seed, 'run', mod), b = bot(skill, seed);
  while (!r.over && r.t < cap) { step(r, b(r)); r.ev = []; }
  return r;
}

export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const dayKey = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
export const dailySeed = (day: number) => (Math.imul(day, 2654435761) >>> 1) | 1;
export const dailyMod = (day: number): Mod => (['fast', 'glass', 'bombs', 'two', 'swarm'] as const)[((day % 5) + 5) % 5];
