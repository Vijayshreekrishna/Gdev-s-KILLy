import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, LEVELS, NO_DAY, PER, WORLDS, dailyLevel, markDaily, streakOn } from '../src/levels.ts';
import { Game } from '../src/sim.ts';
import { SKILL, play } from '../tools/robot.ts';

test('levels are grouped into worlds', () => { assert.equal(LEVELS.length, WORLDS.length * PER); LEVELS.forEach((l, i) => assert.equal(l.world, Math.floor(i / PER))); assert.equal(LESSONS.length, WORLDS.length); });
LEVELS.forEach((lv, i) => test(`level ${i + 1} ${lv.name}: a good player wins, standing still loses`, () => {
  let wins = 0; for (let k = 0; k < 10; k++) if (play(lv, 100 + k, SKILL.expert).won) wins++; assert.ok(wins >= 7, `expert won ${wins}/10`);
  const idle = new Game(lv); let n = 0; while (!idle.done && n++ < 60 * 300) idle.step(0); assert.equal(idle.won, false);
}));
test('same seed, same game', () => { const a = play(LEVELS[2], 7, 0.6), b = play(LEVELS[2], 7, 0.6); assert.equal(a.caught, b.caught); assert.equal(a.t, b.t); });
test('every first task can be done', () => { for (const L of LESSONS) { const g = new Game(L.lv); let caught = false; for (let n = 0; n < 60 * 60; n++) { const t = g.items.filter((it) => !it.rock && !it.done).sort((a, b) => b.y - a.y)[0]; g.step(0, t ? t.x : 5); if (g.caught >= 3) caught = true; } assert.ok(caught, L.name); } });

test('pace: the first catch comes quickly and there is never long to wait', () => {
  for (let w = 0; w < WORLDS.length; w++) {
    const runs = Array.from({ length: 10 }, (_, k) => play(LEVELS[w * PER], 300 + k, SKILL.normal)), first = runs.reduce((a, g) => a + g.firstReward, 0) / runs.length;
    assert.ok(runs.every((g) => g.firstReward >= 0), 'every run catches something'); assert.ok(first <= 8, `world ${w + 1}: first catch after ${first.toFixed(1)} s`);
    assert.ok(runs.every((g) => g.longestWait <= 2), `world ${w + 1}: a wait of ${Math.max(...runs.map((g) => g.longestWait)).toFixed(1)} s`);
  }
});
test("today's run: one per date, fair for a normal player", () => {
  assert.deepEqual(dailyLevel('2027-03-01'), dailyLevel('2027-03-01')); assert.notDeepEqual(dailyLevel('2027-03-01'), dailyLevel('2027-03-02'));
  let wins = 0, games = 0; for (let d = 1; d <= 12; d++) { const lv = dailyLevel(`2027-03-${String(d).padStart(2, '0')}`); for (let k = 0; k < 5; k++, games++) if (play(lv, k + 1, SKILL.normal).won) wins++; assert.ok(play(lv, 9, SKILL.expert).won || play(lv, 10, SKILL.expert).won, `day ${d}: the expert cannot win`); }
  assert.ok(wins / games >= 0.35 && wins / games <= 0.95, `normal player wins ${Math.round((wins / games) * 100)}% of daily runs`);
});
test('streak: counts days, forgives one missed day, restarts after two', () => {
  const d = { ...NO_DAY };
  assert.equal(markDaily(d, '2027-03-01', 2), false); assert.equal(d.streak, 1);
  markDaily(d, '2027-03-01', 3); assert.equal(d.streak, 1); assert.equal(d.stars, 3);    // twice on a day counts once
  markDaily(d, '2027-03-02', 1); assert.equal(d.streak, 2);
  assert.equal(markDaily(d, '2027-03-04', 1), true); assert.equal(d.streak, 3);           // one missed day kept
  assert.equal(streakOn(d, '2027-03-06'), 3); assert.equal(streakOn(d, '2027-03-07'), 0);
  markDaily(d, '2027-03-08', 1); assert.equal(d.streak, 1); assert.equal(d.best, 3);
  markDaily(d, '2027-03-31', 1); markDaily(d, '2027-04-01', 1); assert.equal(d.streak, 2);  // across a month
});
