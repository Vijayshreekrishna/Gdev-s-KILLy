import { test } from 'node:test';
import assert from 'node:assert/strict';
import { A, DASH_LEN, DT, MODS, newRun, runBot, step, startWave, dailyMod, dailySeed, dayKey, dayNumber, mult, type Foe, type Run } from '../src/sim.ts';

/** Puts a letter straight into the arena, already awake. */
function put(r: Run, k: Foe['k'], x: number, y: number, extra: Partial<Foe> = {}) {
  const f: Foe = { id: r.nextId++, k, x, y, vx: 0, vy: 0, r: k === 'H' ? 0.65 : 0.5, hp: k === 'H' ? 2 : 1, st: 0, t: 99, born: 0, ch: k, still: true, ax: 0, ay: 0, ...extra };
  r.foes.push(f); return f;
}
/** A quiet arena: no waves will start while the test runs. */
function quiet() { const r = newRun(1); r.phase = 'wave'; r.wave = 1; r.queue = [{ k: 'o', at: 1e9 }]; return r; }
const run = (r: Run, secs: number) => { for (let i = 0; i < secs / DT; i++) step(r); };

test('a dash moves the @ a fixed distance, spends a charge and the charge comes back with time', () => {
  const r = quiet(); step(r, { dash: { dx: 1, dy: 0 } }); run(r, 0.2);
  assert.ok(Math.abs(r.p.x - (A / 2 + DASH_LEN)) < 1e-6, `x ${r.p.x}`); assert.equal(r.p.charges, 2);
  run(r, 1.2); assert.equal(r.p.charges, 3);
});

test('the @ never leaves the arena', () => {
  const r = quiet(); for (let i = 0; i < 6; i++) { step(r, { dash: { dx: -1, dy: -0.3 } }); run(r, 0.4); }
  assert.ok(r.p.x >= 0 && r.p.y >= 0 && r.p.x <= A && r.p.y <= A, `${r.p.x}, ${r.p.y}`);
});

test('a dash breaks every letter on its line and hands the charge back for each', () => {
  const r = quiet(); for (let i = 1; i <= 3; i++) put(r, 'o', A / 2 + i * 2, A / 2);
  step(r, { dash: { dx: 1, dy: 0 } }); run(r, 0.3);
  assert.equal(r.foes.length, 0); assert.equal(r.kills, 3); assert.equal(r.p.charges, 3, 'refunded');
  assert.equal(r.combo, 3); assert.ok(r.score > 30, 'multi-break bonus');
});

test('touching a letter outside a dash costs a heart, breaks the combo, and gives a moment of safety', () => {
  const r = quiet(); r.combo = 7; r.comboT = 2; put(r, 'o', A / 2 + 0.6, A / 2); step(r);
  assert.equal(r.p.hp, 2); assert.equal(r.combo, 0); step(r); assert.equal(r.p.hp, 2, 'no second hit straight away');
});

test('combo multiplier grows every four breaks and caps at x8', () => {
  assert.equal(mult(0), 1); assert.equal(mult(3), 1); assert.equal(mult(4), 2); assert.equal(mult(30), 8);
});

test('the armoured haathi stops the first dash, is harmless while dazed, and breaks on the second', () => {
  const r = quiet(); const h = put(r, 'H', A / 2 + 3, A / 2, { still: false });
  step(r, { dash: { dx: 1, dy: 0 } }); run(r, 0.25);
  assert.equal(h.hp, 1); assert.equal(r.p.dash, null); assert.equal(r.p.hp, 3, 'dazed haathi does not hurt');
  run(r, 0.3); const dx = h.x - r.p.x, dy = h.y - r.p.y; step(r, { dash: { dx, dy } }); run(r, 0.3);
  assert.ok(!r.foes.includes(h), 'second hit breaks it');
});

test('a patakha bomb blows up the letters around it', () => {
  const r = quiet(); put(r, '%', A / 2 + 3, A / 2); put(r, 'o', A / 2 + 3, A / 2 + 3); put(r, 'x', A / 2 + 5, A / 2 - 3); const far = put(r, 'o', 3, 3);
  step(r, { dash: { dx: 1, dy: 0 } }); run(r, 0.05);
  assert.deepEqual(r.foes.map((f) => f.id), [far.id]); assert.equal(r.kills, 3);
});

test('saanp splits in two little sapola that do not die in the same instant', () => {
  const r = quiet(); put(r, 'S', A / 2 + 4, A / 2); step(r, { dash: { dx: 1, dy: 0 } }); run(r, 0.05);
  assert.equal(r.foes.filter((f) => f.k === 's').length, 2);
});

test('a pellet hurts on touch but breaks under a dash', () => {
  const r = quiet(); put(r, 'p', A / 2 + 2, A / 2, { r: 0.22, still: false, t: 5 });
  step(r, { dash: { dx: 1, dy: 0 } }); run(r, 0.2); assert.equal(r.foes.length, 0); assert.equal(r.p.hp, 3);
});

test('waves follow each other, a word snake comes every fifth wave, and spelling it out pays', () => {
  const r = newRun(3); run(r, 1.4); assert.equal(r.wave, 1);
  r.foes = []; r.queue = []; run(r, 0.1); assert.equal(r.phase, 'break'); run(r, 1.8); assert.equal(r.wave, 2);
  startWave(r, 5); assert.ok(r.boss); const word = r.boss!.word; assert.equal(r.foes.filter((f) => f.k === 'B').length, word.length);
  r.p.inv = 99; const before = r.score;
  for (let i = 0; i < 200 && r.boss; i++) { const f = r.foes.find((q) => q.k === 'B' && q.born <= 0); if (f && !r.p.dash) step(r, { dash: { dx: f.x - r.p.x, dy: f.y - r.p.y } }); else step(r); }
  assert.equal(r.boss, null, 'the word is broken'); assert.ok(r.score - before >= 60 * word.length);
});

test('the first game teaches one thing at a time and then becomes a real run', () => {
  const r = newRun(1, 'lesson'); assert.equal(r.lesson, 0);
  const aim = () => { const f = r.foes.find((q) => q.born <= 0 && q.k !== 'p'); return f ? { dx: f.x - r.p.x, dy: f.y - r.p.y } : null; };
  step(r, { dash: { dx: 0, dy: 1 } }); run(r, 0.3); assert.equal(r.lesson, 1);
  for (let i = 0; i < 1500 && r.lesson < 4; i++) { const a = !r.p.dash && r.p.charges > 0 ? aim() : null; if (a && i % 10 === 0) step(r, { dash: a }); else step(r); r.p.inv = 9; }
  assert.equal(r.lesson, 4); assert.equal(r.mode, 'run'); run(r, 1.6); assert.equal(r.wave, 1);
});

test('the same seed and the same robot give the same game', () => {
  const a = runBot(9, 0.6, 120), b = runBot(9, 0.6, 120);
  assert.equal(a.score, b.score); assert.equal(a.t, b.t); assert.equal(a.wave, b.wave);
});

test('standing still loses fast; a careful robot gets through several waves; a sloppy one does worse than a sharp one', () => {
  const idle = newRun(4); while (!idle.over && idle.t < 120) step(idle); assert.ok(idle.over && idle.t < 40, `idle lasted ${idle.t}`);
  const waves = (skill: number) => { const w = [1, 2, 3, 4, 5, 6].map((s) => runBot(s, skill, 300).wave).sort((a, b) => a - b); return w[3]; };
  const lo = waves(0.3), hi = waves(1);
  assert.ok(lo >= 4, `sloppy robot median wave ${lo}`); assert.ok(hi >= lo, `sharp ${hi} vs sloppy ${lo}`);
});

test('daily storm: one seed and one twist per day, the same for everyone', () => {
  const d = dayNumber(new Date(2026, 11, 9)); assert.equal(dayKey(d), '2026-12-09');
  assert.equal(dailySeed(d), dailySeed(d)); assert.notEqual(dailySeed(d), dailySeed(d + 1));
  const mods = new Set([0, 1, 2, 3, 4].map((i) => dailyMod(d + i))); assert.equal(mods.size, 5);
  for (const m of mods) assert.ok(MODS[m as keyof typeof MODS]);
  assert.equal(newRun(1, 'daily', 'glass').p.maxHp, 1); assert.equal(newRun(1, 'daily', 'two').p.max, 2);
});
