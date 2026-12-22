/**
 * Akshar Gufa rules: a turn-based descent through a buried stepwell, ten floors deep. No DOM, no timers: the same
 * seed and the same actions always give the same run. Each floor is made from the run seed and the floor number only,
 * so everyone playing the same seed (the daily run) gets the same stepwell. Also the bot used by tests and tuning.
 */
import { C } from './paint.ts';

export const W = 40, H = 26, MAXD = 10, OILMAX = 360;
export const WALL = 0, FLOOR = 1, STAIRS = 2, WATER = 3, MOSS = 4;
export const OILJAR = 130;
export const pass = (t: number) => t === FLOOR || t === STAIRS || t === MOSS;

export interface MonType { ch: string; name: string; col: string; hp: number; atk: number; def: number; spd: number; xp: number; from: number; to: number; w: number; erratic?: number; poison?: boolean; phase?: boolean; blink?: boolean; boss?: boolean }
export const MT: MonType[] = [
  { ch: 'c', name: 'chooha', col: C.tan, hp: 4, atk: 2, def: 0, spd: 100, xp: 2, from: 1, to: 4, w: 5 },
  { ch: 'b', name: 'chamgadar', col: C.violet, hp: 5, atk: 2, def: 0, spd: 150, xp: 3, from: 1, to: 6, w: 4, erratic: 0.5 },
  { ch: 's', name: 'saanp', col: C.lime, hp: 8, atk: 3, def: 1, spd: 100, xp: 5, from: 2, to: 8, w: 4, poison: true },
  { ch: 'p', name: 'pret', col: C.ice, hp: 10, atk: 4, def: 1, spd: 60, xp: 7, from: 3, to: 10, w: 3, phase: true },
  { ch: 'C', name: 'chudail', col: C.pink, hp: 14, atk: 5, def: 2, spd: 150, xp: 12, from: 5, to: 10, w: 3 },
  { ch: 'V', name: 'vetaal', col: C.pale, hp: 18, atk: 6, def: 3, spd: 100, xp: 16, from: 6, to: 10, w: 2, blink: true },
  { ch: 'R', name: 'rakshas', col: C.orange, hp: 30, atk: 8, def: 4, spd: 80, xp: 25, from: 7, to: 10, w: 2 },
  { ch: 'N', name: 'Naag Raja', col: C.mint, hp: 60, atk: 9, def: 5, spd: 100, xp: 60, from: 99, to: 99, w: 0, poison: true, boss: true },
];
export const INV = ['sherbet', 'amrit', 'oil', 'prakash', 'raksha', 'bhagao', 'uchhal'] as const;
export type InvKind = (typeof INV)[number];
export type ItemKind = InvKind | 'coins' | 'wpn' | 'arm' | 'kalash';
export const INFO: Record<ItemKind, { ch: string; col: string; name: string; does: string }> = {
  sherbet: { ch: '!', col: C.pink, name: 'sherbet', does: 'heals 12 and cures poison' },
  amrit: { ch: '!', col: C.gold, name: 'amrit', does: 'heals fully and raises your health by 4' },
  oil: { ch: 'o', col: C.orange, name: 'oil jar', does: 'refills your diya by 130' },
  prakash: { ch: '?', col: C.pale, name: 'Prakash mantra', does: 'shows the whole floor and everything on it' },
  raksha: { ch: '?', col: C.blue, name: 'Raksha mantra', does: 'a shield: +3 defence for 25 turns' },
  bhagao: { ch: '?', col: C.red, name: 'Bhagao mantra', does: 'bhoots near you run away for 15 turns' },
  uchhal: { ch: '?', col: C.violet, name: 'Uchhal mantra', does: 'jumps you to a far part of the floor' },
  coins: { ch: '$', col: C.gold, name: 'coins', does: 'score' },
  wpn: { ch: ')', col: C.white, name: 'weapon', does: 'hits harder' },
  arm: { ch: '[', col: C.ice, name: 'armour', does: 'blocks more' },
  kalash: { ch: '*', col: C.hint, name: 'Jal Kalash', does: 'the treasure at the bottom' },
};
export const WPN: [string, number][] = [['lathi', 3], ['talwar', 5], ['gada', 7], ['trishul', 9]];
export const ARM: [string, number][] = [['kurta', 0], ['chamda', 1], ['kavach', 2], ['vajra kavach', 4]];

export interface Mon { id: number; t: number; x: number; y: number; hp: number; en: number; awake: boolean; flee: number; cd: number }
export interface Item { x: number; y: number; k: ItemKind; v: number; seen: boolean }
export type Ev = { k: 'hit' | 'miss' | 'hurt' | 'dodge'; x: number; y: number; n: number } | { k: 'kill' | 'wake' | 'blink'; x: number; y: number; ch: string; col: string } | { k: 'pick' | 'use' | 'lvl' | 'down' | 'dark' | 'poison' | 'won' | 'dead' | 'step' | 'bump'; x: number; y: number; what?: string };
export interface Run {
  seed: number; depth: number; maxDepth: number; map: number[]; seen: number[]; vis: number[]; mons: Mon[]; items: Item[];
  px: number; py: number; stairs: [number, number]; hp: number; maxHp: number; wpn: number; arm: number; oil: number;
  xp: number; lvl: number; poison: number; shield: number; inv: number[]; coins: number; kills: number; turn: number; floorTurn: number;
  over: '' | 'won' | 'dead'; killer: string; ev: Ev[]; log: string[]; rs: number; nextId: number;
}

/** seeded random in [0, 1), state kept in o.rs */
export function rnd(o: { rs: number }) { let t = (o.rs = (o.rs + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const idx = (x: number, y: number) => y * W + x;
const inb = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
export const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
export const need = (lvl: number) => 10 * lvl * lvl;
export const atkOf = (r: Run) => WPN[r.wpn][1] + r.lvl - 1;
export const defOf = (r: Run) => ARM[r.arm][1] + (r.shield > 0 ? 3 : 0);
export const lightOf = (r: Run) => (r.oil > 150 ? 7 : r.oil > 60 ? 5 : r.oil > 0 ? 3 : 1);
export const score = (r: Run) => r.coins + 50 * (r.maxDepth - 1) + 2 * r.xp + (r.over === 'won' ? 1000 + 5 * r.hp : 0);

/** breadth-first distances over walkable tiles from (x, y); -1 = cannot reach */
export function bfs(map: number[], x: number, y: number, ok: (i: number) => boolean = (i) => pass(map[i])): Int16Array {
  const d = new Int16Array(W * H).fill(-1), q = new Int16Array(W * H); let h = 0, t = 0;
  d[idx(x, y)] = 0; q[t++] = idx(x, y);
  while (h < t) {
    const c = q[h++], cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of DIRS) { const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue; const n = idx(nx, ny); if (d[n] >= 0 || !ok(n)) continue; d[n] = d[c] + 1; q[t++] = n; }
  }
  return d;
}

interface Rect { x: number; y: number; w: number; h: number }
export interface Floor { map: number[]; start: [number, number]; stairs: [number, number]; mons: Omit<Mon, 'id'>[]; items: Item[] }
/** one floor of the stepwell: rooms, corridors, pools with bridges on deeper floors, bhoots and things to find */
export function genFloor(seed: number, depth: number): Floor {
  for (let att = 0; ; att++) {
    const o = { rs: (Math.imul(seed, 7919) + depth * 104729 + att * 31337) | 0 || 1 }, R = () => rnd(o), I = (n: number) => Math.floor(R() * n);
    const map: number[] = new Array(W * H).fill(WALL), rooms: Rect[] = [];
    for (let k = 0; k < 160 && rooms.length < 10; k++) {
      const w = 4 + I(6), h = 3 + I(4), x = 1 + I(W - w - 1), y = 1 + I(H - h - 1);
      if (rooms.some((q) => x < q.x + q.w + 1 && x + w + 1 > q.x && y < q.y + q.h + 1 && y + h + 1 > q.y)) continue;
      rooms.push({ x, y, w, h });
    }
    if (rooms.length < 6) continue;
    rooms.sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2));
    for (const q of rooms) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) map[idx(x, y)] = FLOOR;
    if (depth >= 3) for (const q of rooms.slice(1)) if (q.w >= 7 && q.h >= 5 && R() < 0.5) for (let y = q.y + 1; y < q.y + q.h - 1; y++) for (let x = q.x + 2; x < q.x + q.w - 2; x++) map[idx(x, y)] = WATER;
    const ctr = (q: Rect): [number, number] => [q.x + (q.w >> 1), q.y + (q.h >> 1)];
    const carve = (x: number, y: number) => { const i = idx(x, y); if (map[i] === WALL || map[i] === WATER) map[i] = FLOOR; };
    const dig = (a: Rect, b: Rect) => {
      let [x, y] = ctr(a); const [tx, ty] = ctr(b); carve(x, y);
      if (R() < 0.5) { while (x !== tx) { x += Math.sign(tx - x); carve(x, y); } while (y !== ty) { y += Math.sign(ty - y); carve(x, y); } }
      else { while (y !== ty) { y += Math.sign(ty - y); carve(x, y); } while (x !== tx) { x += Math.sign(tx - x); carve(x, y); } }
    };
    for (let i = 1; i < rooms.length; i++) dig(rooms[i - 1], rooms[i]);
    for (let k = 0; k < 2; k++) { const a = I(rooms.length), b = I(rooms.length); if (a !== b) dig(rooms[a], rooms[b]); }
    if (depth >= 2) for (let i = 0; i < W * H; i++) if (map[i] === FLOOR && R() < 0.04) map[i] = MOSS;
    const start = ctr(rooms[0]); if (!pass(map[idx(...start)])) continue;
    const dist = bfs(map, start[0], start[1]);
    if (rooms.some((q) => dist[idx(...ctr(q))] < 0)) continue;
    let far = 1; rooms.forEach((q, i) => { if (dist[idx(...ctr(q))] > dist[idx(...ctr(rooms[far]))]) far = i; });
    const used = new Set<number>([idx(...start)]);
    const spot = (q: Rect, minFromStart = 0): [number, number] | null => {
      for (let k = 0; k < 40; k++) { const x = q.x + I(q.w), y = q.y + I(q.h), i = idx(x, y); if (pass(map[i]) && dist[i] >= 0 && !used.has(i) && cheb(x, y, ...start) >= minFromStart) { used.add(i); return [x, y]; } }
      return null;
    };
    const sq = rooms[far], stairs = spot(sq) ?? ctr(sq); used.add(idx(...stairs));
    if (depth < MAXD) map[idx(...stairs)] = STAIRS;
    const mons: Omit<Mon, 'id'>[] = [], items: Item[] = [];
    const types = MT.map((t, i) => [i, t] as const).filter(([, t]) => t.from <= depth && depth <= t.to), tw = types.reduce((s, [, t]) => s + t.w, 0);
    const n = 3 + Math.round(depth * 1.15) + I(2);
    for (let k = 0; k < n * 3 && mons.length < n; k++) {
      const p = spot(rooms[1 + I(rooms.length - 1)], 6); if (!p) continue;
      let pick = R() * tw, t = types[0][0]; for (const [i, ty] of types) { pick -= ty.w; if (pick < 0) { t = i; break; } }
      mons.push({ t, x: p[0], y: p[1], hp: MT[t].hp, en: I(100), awake: R() < 0.15, flee: 0, cd: 0 });
    }
    const put = (k: ItemKind, v = 0) => { for (let tries = 0; tries < 20; tries++) { const p = spot(rooms[R() < 0.8 ? 1 + I(rooms.length - 1) : I(rooms.length)]); if (p) { items.push({ x: p[0], y: p[1], k, v, seen: false }); return; } } };
    if (R() < 0.85) put('sherbet'); if (R() < 0.4) put('sherbet');
    if (depth >= 4 && R() < 0.3) put('amrit');
    if (R() < 0.9) put('oil'); if (R() < 0.3) put('oil');
    const mantras: InvKind[] = ['prakash', 'raksha', 'bhagao', 'uchhal'];
    if (R() < 0.7) put(mantras[I(4)]); if (depth % 3 === 0) put(mantras[I(4)]);
    for (let k = 3 + I(3); k > 0; k--) put('coins', 5 + I(5 * depth));
    const gear: Record<number, [ItemKind, number]> = { 2: ['wpn', 1], 3: ['arm', 1], 5: ['wpn', 2], 6: ['arm', 2], 8: ['wpn', 3], 9: ['arm', 3] };
    if (gear[depth]) put(...gear[depth]);
    if (depth === MAXD) {
      items.push({ x: stairs[0], y: stairs[1], k: 'kalash', v: 0, seen: false });
      const b = DIRS.map(([dx, dy]) => [stairs[0] + dx, stairs[1] + dy] as [number, number]).find(([x, y]) => inb(x, y) && pass(map[idx(x, y)]) && !used.has(idx(x, y)));
      if (!b) continue;
      mons.push({ t: MT.length - 1, x: b[0], y: b[1], hp: MT[MT.length - 1].hp, en: 0, awake: false, flee: 0, cd: 0 });
    }
    return { map, start, stairs, mons, items };
  }
}

export function newRun(seed: number): Run {
  const r: Run = {
    seed, depth: 0, maxDepth: 1, map: [], seen: [], vis: [], mons: [], items: [], px: 0, py: 0, stairs: [0, 0], hp: 20, maxHp: 20, wpn: 0, arm: 0,
    oil: OILMAX, xp: 0, lvl: 1, poison: 0, shield: 0, inv: INV.map(() => 0), coins: 0, kills: 0, turn: 0, floorTurn: 0, over: '', killer: '', ev: [], log: [], rs: seed | 0 || 1, nextId: 1,
  };
  r.inv[0] = 1;
  enter(r, 1); say(r, 'You climb down into the old stepwell. The Jal Kalash waits ten floors below.');
  return r;
}
function enter(r: Run, depth: number) {
  const f = genFloor(r.seed, depth);
  r.depth = depth; r.maxDepth = Math.max(r.maxDepth, depth); r.map = f.map; r.seen = new Array(W * H).fill(0); r.vis = new Array(W * H).fill(0);
  r.mons = f.mons.map((m) => ({ ...m, id: r.nextId++ })); r.items = f.items; [r.px, r.py] = f.start; r.stairs = f.stairs; r.floorTurn = 0;
  fov(r);
}
export const say = (r: Run, s: string) => { r.log.push(s); if (r.log.length > 60) r.log.shift(); };
export const monAt = (r: Run, x: number, y: number) => r.mons.find((m) => m.x === x && m.y === y);
const name = (m: Mon) => MT[m.t].name;

/** what the diya lights: tiles within its radius that a straight line reaches without passing a wall */
export function fov(r: Run) {
  const R = lightOf(r); r.vis.fill(0);
  for (let y = r.py - R; y <= r.py + R; y++) for (let x = r.px - R; x <= r.px + R; x++) {
    if (!inb(x, y) || (x - r.px) ** 2 + (y - r.py) ** 2 > R * R + R) continue;
    if (los(r.map, r.px, r.py, x, y)) { r.vis[idx(x, y)] = 1; r.seen[idx(x, y)] = 1; }
  }
  for (const it of r.items) if (r.vis[idx(it.x, it.y)]) it.seen = true;
}
export function los(map: number[], x0: number, y0: number, x1: number, y1: number) {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx - dy, x = x0, y = y0;
  while (x !== x1 || y !== y1) { if ((x !== x0 || y !== y0) && map[idx(x, y)] === WALL) return false; const e2 = 2 * e; if (e2 > -dy) { e -= dy; x += sx; } if (e2 < dx) { e += dx; y += sy; } }
  return true;
}

export type Act = { k: 'move'; dx: number; dy: number } | { k: 'wait' } | { k: 'use'; i: number } | { k: 'down' };
/** the player acts; returns true if a turn passed (then the bhoots act) */
export function act(r: Run, a: Act): boolean {
  r.ev = []; if (r.over) return false;
  if (a.k === 'move') {
    const tx = r.px + a.dx, ty = r.py + a.dy; if (!inb(tx, ty) || (a.dx === 0 && a.dy === 0)) return false;
    const m = monAt(r, tx, ty);
    if (m) hitMon(r, m);
    else if (pass(r.map[idx(tx, ty)])) { r.px = tx; r.py = ty; r.ev.push({ k: 'step', x: tx, y: ty }); pickUp(r); if (r.over) { fov(r); return true; } }
    else { r.ev.push({ k: 'bump', x: tx, y: ty }); return false; }
  } else if (a.k === 'use') { if (!use(r, a.i)) return false; }
  else if (a.k === 'down') {
    if (r.map[idx(r.px, r.py)] !== STAIRS) return false;
    enter(r, r.depth + 1); r.ev.push({ k: 'down', x: r.px, y: r.py });
    say(r, r.depth === MAXD ? 'The bottom of the stepwell. Something huge coils in the dark.' : `You go down to floor ${r.depth}.`);
    return true;
  }
  endTurn(r); return true;
}
function pickUp(r: Run) {
  for (const it of r.items.filter((t) => t.x === r.px && t.y === r.py)) {
    const inf = INFO[it.k]; let took = true;
    if (it.k === 'coins') { r.coins += it.v; say(r, `${it.v} coins.`); }
    else if (it.k === 'wpn') { if (it.v > r.wpn) { r.wpn = it.v; say(r, `You take up a ${WPN[it.v][0]}. You hit harder.`); } else took = false; }
    else if (it.k === 'arm') { if (it.v > r.arm) { r.arm = it.v; say(r, `You put on a ${ARM[it.v][0]}. You block more.`); } else took = false; }
    else if (it.k === 'kalash') { r.over = 'won'; say(r, 'You lift the Jal Kalash. The stepwell fills with light!'); r.ev.push({ k: 'won', x: r.px, y: r.py }); }
    else { const i = INV.indexOf(it.k); if (r.inv[i] >= 9) took = false; else { r.inv[i]++; say(r, `You pick up ${inf.name === 'amrit' || inf.name === 'sherbet' ? 'a flask of ' + inf.name : 'an ' + inf.name}.`); } }
    if (took) { r.items.splice(r.items.indexOf(it), 1); r.ev.push({ k: 'pick', x: r.px, y: r.py, what: it.k }); }
  }
}
function use(r: Run, i: number): boolean {
  if (!(i >= 0 && i < INV.length) || r.inv[i] <= 0) return false;
  const k = INV[i];
  if (k === 'sherbet') { r.hp = Math.min(r.maxHp, r.hp + 12); r.poison = 0; say(r, 'Sweet sherbet. You feel better.'); }
  else if (k === 'amrit') { r.maxHp += 4; r.hp = r.maxHp; r.poison = 0; say(r, 'Amrit! You feel stronger than ever.'); }
  else if (k === 'oil') { if (r.oil >= OILMAX) { say(r, 'Your diya is already full.'); return false; } r.oil = Math.min(OILMAX, r.oil + OILJAR); say(r, 'You fill your diya. The light grows.'); }
  else if (k === 'prakash') { r.seen.fill(1); for (const it of r.items) it.seen = true; say(r, 'Prakash! The whole floor glows for a moment.'); }
  else if (k === 'raksha') { r.shield = 25; say(r, 'Raksha! A ring of light guards you.'); }
  else if (k === 'bhagao') { let n = 0; for (const m of r.mons) if (cheb(m.x, m.y, r.px, r.py) <= 9 && !MT[m.t].boss) { m.flee = 15; m.awake = true; n++; } else if (cheb(m.x, m.y, r.px, r.py) <= 9) { m.flee = 5; n++; } say(r, n ? 'Bhagao! The bhoots flee from you.' : 'Bhagao! Nothing is near enough to hear it.'); }
  else if (k === 'uchhal') {
    const d = bfs(r.map, r.px, r.py); let best = -1, bs = -1;
    for (let j = 0; j < W * H; j++) if (d[j] > 0 && !r.mons.some((m) => m.x === j % W && m.y === ((j / W) | 0))) { const near = Math.min(99, ...r.mons.map((m) => cheb(m.x, m.y, j % W, (j / W) | 0))); const s = Math.min(d[j], 30) + near * 2 + rnd(r) * 6; if (s > bs) { bs = s; best = j; } }
    if (best >= 0) { r.px = best % W; r.py = (best / W) | 0; } say(r, 'Uchhal! You jump through the dark.');
  }
  r.inv[i]--; r.ev.push({ k: 'use', x: r.px, y: r.py, what: k }); return true;
}
function hitMon(r: Run, m: Mon) {
  const t = MT[m.t]; m.awake = true;
  if (rnd(r) < 0.1) { r.ev.push({ k: 'miss', x: m.x, y: m.y, n: 0 }); say(r, `You miss the ${t.name}.`); return; }
  const dmg = Math.max(1, atkOf(r) + Math.floor(rnd(r) * 3) - 1 - t.def); m.hp -= dmg; r.ev.push({ k: 'hit', x: m.x, y: m.y, n: dmg });
  if (m.hp > 0) return;
  r.mons.splice(r.mons.indexOf(m), 1); r.kills++; r.xp += t.xp; r.ev.push({ k: 'kill', x: m.x, y: m.y, ch: t.ch, col: t.col });
  say(r, t.boss ? 'The Naag Raja sinks into the water and is gone!' : `The ${t.name} fades into the dark.`);
  if (!t.boss && rnd(r) < 0.25) r.items.push({ x: m.x, y: m.y, k: 'coins', v: 3 + Math.floor(rnd(r) * 4 * r.depth), seen: true });
  while (r.xp >= need(r.lvl)) { r.lvl++; r.maxHp += 5; r.hp += 5; r.ev.push({ k: 'lvl', x: r.px, y: r.py }); say(r, `You grow stronger: level ${r.lvl}.`); }
}
function hitPlayer(r: Run, m: Mon) {
  const t = MT[m.t];
  if (rnd(r) < 0.15) { r.ev.push({ k: 'dodge', x: r.px, y: r.py, n: 0 }); return; }
  const dmg = Math.max(1, t.atk + Math.floor(rnd(r) * 3) - 1 - defOf(r)); r.hp -= dmg; r.ev.push({ k: 'hurt', x: r.px, y: r.py, n: dmg });
  if (t.poison && rnd(r) < 0.4 && r.hp > 0) { r.poison = Math.max(r.poison, 6); r.ev.push({ k: 'poison', x: r.px, y: r.py }); say(r, `The ${t.name} bites. You are poisoned.`); }
  if (r.hp <= 0) r.killer = `a ${t.name}`;
}
function endTurn(r: Run) {
  r.turn++; r.floorTurn++;
  if (r.oil > 0) { r.oil--; if (r.oil === 60 || r.oil === 0) say(r, r.oil ? 'Your diya flickers. Oil is running low.' : 'Your diya goes out! The dark bites.'); }
  else if (r.turn % 4 === 0) { r.hp--; r.ev.push({ k: 'dark', x: r.px, y: r.py }); if (r.hp <= 0) r.killer = 'the dark'; }
  if (r.poison > 0) { r.poison--; if (r.turn % 2 === 0) { r.hp--; if (r.hp <= 0) r.killer = 'poison'; } }
  if (r.shield > 0) r.shield--;
  if (r.poison === 0 && r.oil > 0 && r.turn % 10 === 0 && r.hp < r.maxHp && r.hp > 0) r.hp++;
  if (r.hp > 0) {
    const dist = bfs(r.map, r.px, r.py);
    for (const m of [...r.mons]) {
      if (!r.mons.includes(m)) continue; m.en += MT[m.t].spd;
      while (m.en >= 100 && r.hp > 0) { m.en -= 100; monTurn(r, m, dist); }
    }
  }
  if (r.hp <= 0) { r.hp = 0; r.over = 'dead'; r.ev.push({ k: 'dead', x: r.px, y: r.py }); say(r, `You fall to ${r.killer}.`); }
  fov(r);
  for (const m of r.mons) if (!m.awake && r.vis[idx(m.x, m.y)] && rnd(r) < (cheb(m.x, m.y, r.px, r.py) <= 2 ? 0.8 : 0.3)) { m.awake = true; r.ev.push({ k: 'wake', x: m.x, y: m.y, ch: MT[m.t].ch, col: MT[m.t].col }); say(r, MT[m.t].boss ? 'The Naag Raja rises from the water!' : `A ${name(m)} notices you.`); }
}
const free = (r: Run, x: number, y: number, phase: boolean) => inb(x, y) && x > 0 && y > 0 && x < W - 1 && y < H - 1 && (phase || pass(r.map[idx(x, y)])) && !monAt(r, x, y) && !(x === r.px && y === r.py);
function monTurn(r: Run, m: Mon, dist: Int16Array) {
  const t = MT[m.t];
  if (!m.awake) return;
  if (m.flee > 0) {
    m.flee--; let best: [number, number] | null = null, bd = cheb(m.x, m.y, r.px, r.py);
    for (const [dx, dy] of DIRS) { const x = m.x + dx, y = m.y + dy; if (free(r, x, y, !!t.phase) && cheb(x, y, r.px, r.py) > bd) { bd = cheb(x, y, r.px, r.py); best = [x, y]; } }
    if (best) [m.x, m.y] = best; return;
  }
  const d = cheb(m.x, m.y, r.px, r.py);
  if (t.blink) { if (m.cd > 0) m.cd--; else if (d > 3 && rnd(r) < 0.3) {
    const opts = DIRS.map(([dx, dy]) => [r.px + dx, r.py + dy] as [number, number]).filter(([x, y]) => free(r, x, y, false));
    if (opts.length) { [m.x, m.y] = opts[Math.floor(rnd(r) * opts.length)]; m.cd = 8; r.ev.push({ k: 'blink', x: m.x, y: m.y, ch: t.ch, col: t.col }); say(r, 'The vetaal appears right beside you!'); return; } } }
  if (d === 1 && (t.phase || pass(r.map[idx(m.x, m.y)]))) { hitPlayer(r, m); return; }
  if (t.erratic && rnd(r) < t.erratic) { const [dx, dy] = DIRS[Math.floor(rnd(r) * 8)]; if (free(r, m.x + dx, m.y + dy, false)) { m.x += dx; m.y += dy; } return; }
  let best: [number, number] | null = null, bv = Infinity;
  for (const [dx, dy] of DIRS) {
    const x = m.x + dx, y = m.y + dy; if (!free(r, x, y, !!t.phase)) continue;
    const dv = !t.phase && dist[idx(x, y)] >= 0 ? dist[idx(x, y)] : cheb(x, y, r.px, r.py) + (t.phase ? 0 : 50);
    const v = dv + (dx && dy ? 0.01 : 0); if (v < bv) { bv = v; best = [x, y]; }
  }
  const here = !t.phase && dist[idx(m.x, m.y)] >= 0 ? dist[idx(m.x, m.y)] : d + (t.phase ? 0 : 50);
  if (best && bv < here + 0.5) [m.x, m.y] = best;
}

/** a careful player, for tests and tuning: heals, refills, fights what is next to it, explores, then goes down */
export function botAct(r: Run, sloppy = 0, R: () => number = Math.random): Act {
  const has = (k: InvKind) => r.inv[INV.indexOf(k)] > 0, U = (k: InvKind): Act => ({ k: 'use', i: INV.indexOf(k) });
  const adj = r.mons.filter((m) => cheb(m.x, m.y, r.px, r.py) === 1), near = r.mons.filter((m) => r.vis[idx(m.x, m.y)] && m.awake && cheb(m.x, m.y, r.px, r.py) <= 4);
  const careless = R() < sloppy;
  if (!careless) {
    if (r.hp <= r.maxHp * 0.25 && has('amrit')) return U('amrit');
    if ((r.hp <= r.maxHp * 0.4 || (r.poison && r.hp <= r.maxHp * 0.5)) && has('sherbet')) return U('sherbet');
    if (r.hp <= r.maxHp * 0.4 && has('amrit')) return U('amrit');
    if (r.hp <= r.maxHp * 0.3 && adj.length && has('uchhal')) return U('uchhal');
    if (r.hp <= r.maxHp * 0.35 && near.length && has('bhagao')) return U('bhagao');
    if (near.length >= 3 && has('bhagao')) return U('bhagao');
    if (near.some((m) => MT[m.t].hp >= 18) && r.shield === 0 && has('raksha')) return U('raksha');
    if (r.oil < 50 && has('oil')) return U('oil');
  }
  if (adj.length) { const m = adj.reduce((a, b) => (a.hp < b.hp ? a : b)); return { k: 'move', dx: m.x - r.px, dy: m.y - r.py }; }
  if (r.map[idx(r.px, r.py)] === STAIRS && (r.floorTurn > 220 || r.oil < 90 && !has('oil'))) return { k: 'down' };
  const known = (i: number) => r.seen[i] === 1 && pass(r.map[i]);
  const d = bfs(r.map, r.px, r.py, known);
  const goal = (pred: (i: number) => boolean) => { let b = -1; for (let i = 0; i < W * H; i++) if (d[i] > 0 && pred(i) && (b < 0 || d[i] < d[b])) b = i; return b; };
  const stairsKnown = r.seen[idx(...r.stairs)] === 1 && d[idx(...r.stairs)] >= 0;
  let g = -1;
  if (!(r.floorTurn > 220 && stairsKnown)) g = goal((i) => r.items.some((it) => it.seen && idx(it.x, it.y) === i && (it.k !== 'wpn' || it.v > r.wpn) && (it.k !== 'arm' || it.v > r.arm) && (it.k !== 'kalash' || r.hp > r.maxHp * 0.5 || !r.mons.some((m) => MT[m.t].boss)) && (INV.indexOf(it.k as InvKind) < 0 || r.inv[INV.indexOf(it.k as InvKind)] < 9)));
  if (g < 0 && !(r.oil < 90 && stairsKnown) && r.floorTurn <= 220) g = goal((i) => DIRS.some(([dx, dy]) => { const x = (i % W) + dx, y = ((i / W) | 0) + dy; return inb(x, y) && !r.seen[idx(x, y)]; }));
  if (g < 0 && r.depth === MAXD) g = goal((i) => r.items.some((it) => it.k === 'kalash' && idx(it.x, it.y) === i));
  if (g < 0 && stairsKnown) { if (r.px === r.stairs[0] && r.py === r.stairs[1]) return { k: 'down' }; g = idx(...r.stairs); }
  if (g < 0) return { k: 'wait' };
  let c = g; while (d[c] > 1) { const cx = c % W, cy = (c / W) | 0; let nx = c; for (const [dx, dy] of DIRS) { const x = cx + dx, y = cy + dy; if (inb(x, y) && d[idx(x, y)] === d[c] - 1) { nx = idx(x, y); break; } } if (nx === c) break; c = nx; }
  return { k: 'move', dx: (c % W) - r.px, dy: ((c / W) | 0) - r.py };
}
export function runBot(seed: number, sloppy = 0, maxTurns = 6000, R: () => number = Math.random): Run {
  const r = newRun(seed);
  for (let k = 0; k < maxTurns && !r.over; k++) { const a = botAct(r, sloppy, R); if (!act(r, a)) act(r, { k: 'wait' }); }
  return r;
}

/** the daily run: one seed per calendar day, the same for everyone */
export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const dayKey = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
export const dailySeed = (day: number) => (Math.imul(day, 2654435761) >>> 1) | 1;
