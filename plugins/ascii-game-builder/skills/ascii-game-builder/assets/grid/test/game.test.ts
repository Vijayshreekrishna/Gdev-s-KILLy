import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genFloor, newRun, act, runBot, botAct, bfs, rnd, pass, W, H, MAXD, MT, INV, STAIRS, WALL, OILMAX, OILJAR, score, dailySeed, dayNumber, monAt, type Run } from '../src/sim.ts';

const at = (x: number, y: number) => y * W + x;
const seeded = (s: number) => { const o = { rs: s }; return () => rnd(o); };
/** a quiet test floor: no bhoots, no items */
const quiet = (seed = 5) => { const r = newRun(seed); r.mons = []; r.items = []; return r; };
const stepTo = (r: Run, ok: (x: number, y: number) => boolean) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (ok(r.px + dx, r.py + dy)) return [dx, dy] as const; return null; };

test('every floor is connected: start, stairs, items and bhoots can all be reached', () => {
  for (let s = 1; s <= 80; s++) for (let d = 1; d <= MAXD; d++) {
    const f = genFloor(s, d), dist = bfs(f.map, ...f.start);
    assert.ok(pass(f.map[at(...f.start)]), `start walkable ${s}/${d}`);
    assert.ok(dist[at(...f.stairs)] > 0, `stairs reachable ${s}/${d}`);
    assert.equal(f.map[at(...f.stairs)] === STAIRS, d < MAXD, `stairs only above the bottom ${s}/${d}`);
    for (const it of f.items) assert.ok(dist[at(it.x, it.y)] >= 0, `item reachable ${s}/${d}`);
    for (const m of f.mons) assert.ok(dist[at(m.x, m.y)] >= 0, `bhoot reachable ${s}/${d}`);
    for (let x = 0; x < W; x++) assert.ok(f.map[at(x, 0)] === WALL && f.map[at(x, H - 1)] === WALL, 'closed border');
    if (d === MAXD) { assert.ok(f.items.some((i) => i.k === 'kalash')); assert.ok(f.mons.some((m) => MT[m.t].boss)); }
  }
});

test('a floor depends only on the seed and depth, not on how you played', () => {
  assert.deepEqual(genFloor(42, 3), genFloor(42, 3));
  const a = runBot(42, 0, 400, seeded(1)), b = runBot(42, 0.5, 400, seeded(2));
  if (a.depth === b.depth) assert.deepEqual(a.map, b.map);
  assert.notDeepEqual(genFloor(42, 3).map, genFloor(43, 3).map);
});

test('the same seed and the same choices give the same run', () => {
  const a = runBot(9, 0.1, 3000, seeded(7)), b = runBot(9, 0.1, 3000, seeded(7));
  assert.equal(a.turn, b.turn); assert.equal(score(a), score(b)); assert.equal(a.over, b.over);
});

test('walls block, a bump takes no turn, moving into a bhoot attacks it', () => {
  const r = quiet(); const wall = stepTo(r, (x, y) => r.map[at(x, y)] === WALL);
  if (wall) { const t = r.turn; assert.equal(act(r, { k: 'move', dx: wall[0], dy: wall[1] }), false); assert.equal(r.turn, t); }
  const open = stepTo(r, (x, y) => pass(r.map[at(x, y)]))!;
  r.mons.push({ id: 99, t: 0, x: r.px + open[0], y: r.py + open[1], hp: 50, en: 0, awake: false, flee: 0, cd: 0 });
  const [x0, y0] = [r.px, r.py]; let hits = 0;
  for (let k = 0; k < 10; k++) { act(r, { k: 'move', dx: open[0], dy: open[1] }); hits += r.ev.filter((e) => e.k === 'hit').length; }
  assert.deepEqual([r.px, r.py], [x0, y0], 'stayed put while fighting'); assert.ok(hits >= 6); assert.ok(monAt(r, x0 + open[0], y0 + open[1])!.hp < 50);
});

test('killing a bhoot gives xp, and enough xp levels you up', () => {
  const r = quiet(); const open = stepTo(r, (x, y) => pass(r.map[at(x, y)]))!;
  r.xp = 9; r.mons.push({ id: 99, t: 0, x: r.px + open[0], y: r.py + open[1], hp: 1, en: 0, awake: true, flee: 0, cd: 0 });
  for (let k = 0; k < 5 && r.mons.length; k++) act(r, { k: 'move', dx: open[0], dy: open[1] });
  assert.equal(r.mons.length, 0); assert.equal(r.kills, 1); assert.equal(r.lvl, 2); assert.equal(r.maxHp, 25);
});

test('the diya burns oil every turn; with no oil the dark bites', () => {
  const r = quiet(); const o = r.oil; act(r, { k: 'wait' }); assert.equal(r.oil, o - 1);
  r.oil = 0; const hp = r.hp; for (let k = 0; k < 8; k++) act(r, { k: 'wait' }); assert.equal(r.hp, hp - 2);
  r.inv[INV.indexOf('oil')] = 1; act(r, { k: 'use', i: INV.indexOf('oil') }); assert.ok(r.oil >= OILJAR - 1 && r.oil <= OILMAX);
});

test('sherbet heals and cures, Prakash shows the floor, Uchhal jumps away; empty slots do nothing', () => {
  const r = quiet(); r.hp = 5; r.poison = 6; r.inv[0] = 1;
  assert.equal(act(r, { k: 'use', i: 0 }), true); assert.ok(r.hp >= 16); assert.equal(r.poison, 0); assert.equal(r.inv[0], 0);
  assert.equal(act(r, { k: 'use', i: 0 }), false, 'no sherbet left');
  r.inv[INV.indexOf('prakash')] = 1; act(r, { k: 'use', i: INV.indexOf('prakash') }); assert.ok(r.seen.every((v) => v === 1));
  const [x, y] = [r.px, r.py]; r.inv[INV.indexOf('uchhal')] = 1; act(r, { k: 'use', i: INV.indexOf('uchhal') }); assert.ok(Math.max(Math.abs(r.px - x), Math.abs(r.py - y)) > 3);
  assert.ok(pass(r.map[at(r.px, r.py)]));
});

test('stairs lead down only when you stand on them; the Kalash wins; falling ends the run', () => {
  const r = quiet(); assert.equal(act(r, { k: 'down' }), false);
  [r.px, r.py] = r.stairs; assert.equal(act(r, { k: 'down' }), true); assert.equal(r.depth, 2); assert.equal(r.maxDepth, 2);
  const w = newRun(3); while (w.depth < MAXD) { [w.px, w.py] = w.stairs; act(w, { k: 'down' }); }
  const k = w.items.find((i) => i.k === 'kalash')!; w.mons = []; [w.px, w.py] = [k.x, k.y];
  const open = stepTo(w, (x, y) => pass(w.map[at(x, y)]))!; w.px -= open[0]; w.py -= open[1];
  act(w, { k: 'move', dx: open[0], dy: open[1] }); assert.equal(w.over, 'won'); assert.ok(score(w) >= 1000 + 50 * 9);
  const d = quiet(); d.hp = 1; d.oil = 0; for (let n = 0; n < 8 && !d.over; n++) act(d, { k: 'wait' }); assert.equal(d.over, 'dead'); assert.equal(d.killer, 'the dark');
});

test('a run survives being saved as JSON and loaded again', () => {
  const a = runBot(17, 0, 300, seeded(3)), b: Run = JSON.parse(JSON.stringify(a));
  const R1 = seeded(11), R2 = seeded(11);
  for (let k = 0; k < 300 && !a.over; k++) { act(a, botAct(a, 0, R1)); act(b, botAct(b, 0, R2)); }
  assert.equal(a.turn, b.turn); assert.equal(a.hp, b.hp); assert.deepEqual([a.px, a.py, a.depth], [b.px, b.py, b.depth]);
});

test('difficulty: a careful bot wins some runs but not most, and usually gets past floor 5', () => {
  let won = 0, depth = 0; const N = 40;
  for (let s = 1; s <= N; s++) { const r = runBot(s * 13 + 1, 0, 8000, seeded(s)); if (r.over === 'won') won++; depth += r.maxDepth; assert.ok(r.over, `run ${s} ends`); }
  assert.ok(won / N >= 0.08 && won / N <= 0.5, `win rate ${won / N}`); assert.ok(depth / N >= 5.5, `average depth ${depth / N}`);
});

test('the daily seed is fixed for a day and changes the next day', () => {
  const d = dayNumber(new Date(2026, 11, 9));
  assert.equal(dailySeed(d), dailySeed(d)); assert.notEqual(dailySeed(d), dailySeed(d + 1)); assert.ok(dailySeed(d) > 0);
});
