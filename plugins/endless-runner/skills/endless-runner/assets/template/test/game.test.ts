import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIR, BOAT_R, Game, LANE, Track, flowBase, type Controls } from '../src/sim.ts';
import { SKILL, ride } from '../tools/robot.ts';

const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// Every rule is checked in both control modes, so a game can switch between steering and lanes at any time.
for (const mode of ['steer', 'lanes'] as Controls[]) {
  test(`[${mode}] the oracle sails 4 km on 6 seeds without a single hit: the course is always fair`, () => {
    for (let seed = 1; seed <= 6; seed++) { const r = ride(seed, SKILL.oracle, 4000, false, mode); assert.equal(r.hurts, 0, `seed ${seed} hurt ${r.hurts} times`); assert.ok(r.dist >= 4000); }
  });

  test(`[${mode}] the first ride teaches one thing at a time, is safe for the oracle, and its first illusion is a fork`, () => {
    const g = new Game(5, true, mode);
    assert.ok(g.track.gates.length === 0);
    g.track.fill(400);
    assert.equal(g.gates[0].kind, 'fork'); assert.ok(g.gates[0].s < 300, `first gate at ${g.gates[0].s}`);
    const r = ride(5, SKILL.oracle, 600, true, mode); assert.equal(r.hurts, 0);
  });

  test(`[${mode}] a player who does nothing sinks before 1500 m`, () => {
    for (const seed of [1, 2, 3]) { const g = new Game(seed, false, mode); while (!g.done && g.s < 1500) { g.step({}); g.ev = []; } assert.ok(g.done, `seed ${seed} drifted to ${g.s.toFixed(0)} m`); }
  });

  test(`[${mode}] better players go further: beginner < normal < expert, and beginners get a fair start`, () => {
    const run = (s: number) => median(Array.from({ length: 8 }, (_, i) => ride(i + 1, s, 6000, false, mode).dist));
    const b = run(SKILL.beginner), n = run(SKILL.normal), e = run(SKILL.expert);
    assert.ok(b > 400, `beginner median ${b}`); assert.ok(b < n && n < e, `${b} < ${n} < ${e}`);
  });

  test(`[${mode}] illusions fool weaker players more often than strong ones`, () => {
    const rate = (s: number) => { let f = 0, gates = 0; for (let i = 1; i <= 10; i++) { const r = ride(i, s, 3500, false, mode); f += r.fooled; gates += r.fooled + r.seen; } return f / Math.max(1, gates); };
    const weak = rate(SKILL.beginner), strong = rate(SKILL.expert);
    assert.ok(weak > strong, `beginners fooled ${(weak * 100).toFixed(0)}%, experts ${(strong * 100).toFixed(0)}%`);
    assert.equal(rate(SKILL.oracle), 0);
  });

  test(`[${mode}] every illusion is fair: one true way, inside the course, with no rock on it`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = new Track(seed, false, mode); t.fill(5000);
      for (const q of t.gates) {
        const [a, b] = q.opts[q.truth], W = t.width(q.s + 0.1);
        assert.ok(b - a > 2 * BOAT_R + 0.1, `${q.kind} truth too narrow`); assert.ok(Math.abs(a) <= W / 2 + 0.01 && Math.abs(b) <= W / 2 + 0.01, `${q.kind} truth outside the course (W ${W.toFixed(2)})`);
        assert.ok(!t.things.some((x) => x.kind === 'rock' && x.s > q.s - 3 && x.s < q.s + q.len + 3), `rock beside the ${q.kind} at ${q.s.toFixed(0)}`);
        if (mode === 'lanes') assert.ok([-1, 0, 1].some((i) => i * LANE > a + BOAT_R * 0.4 && i * LANE < b - BOAT_R * 0.4), `${q.kind} truth holds no lane`);
      }
    }
  });

  test(`[${mode}] barriers right across the course leave time to land before the next one`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = new Track(seed, false, mode); t.fill(5000);
      const full = t.things.filter((x) => x.kind === 'twig' && x.r * 2 >= t.width(x.s) - 0.05);
      for (let i = 1; i < full.length; i++) assert.ok(full[i].s - full[i - 1].s >= flowBase(full[i].s) * (AIR + 0.6), `barriers at ${full[i - 1].s.toFixed(1)} and ${full[i].s.toFixed(1)}`);
    }
  });

  test(`[${mode}] the same seed gives the same ride`, () => {
    const a = ride(7, SKILL.normal, 2000, false, mode), b = ride(7, SKILL.normal, 2000, false, mode);
    assert.deepEqual(a, b);
  });
}

test('[lanes] rocks, pickups and whirlpools sit on the three lanes, and one press moves exactly one lane', () => {
  const t = new Track(3, false, 'lanes'); t.fill(3000);
  for (const x of t.things) if (['rock', 'petal', 'fold', 'pool'].includes(x.kind)) assert.ok([-1, 0, 1].some((i) => Math.abs(x.x - i * LANE) < 0.05), `${x.kind} at x ${x.x.toFixed(2)}`);
  const g = new Game(3, false, 'lanes'); g.step({ lane: 1 }); for (let i = 0; i < 30; i++) g.step({});
  assert.equal(g.lane, 1); assert.ok(Math.abs(g.x - LANE) < 1e-6, `x ${g.x}`);
  g.step({ lane: 1 }); assert.equal(g.lane, 1, 'stays in the last lane');
});
