import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, LEVELS, PER, WORLDS } from '../src/levels.ts';
import { Game } from '../src/sim.ts';
import { SKILL, play } from '../tools/robot.ts';

test('levels are grouped into worlds', () => { assert.equal(LEVELS.length, WORLDS.length * PER); LEVELS.forEach((l, i) => assert.equal(l.world, Math.floor(i / PER))); assert.equal(LESSONS.length, WORLDS.length); });
LEVELS.forEach((lv, i) => test(`level ${i + 1} ${lv.name}: a good player wins, standing still loses`, () => {
  let wins = 0; for (let k = 0; k < 10; k++) if (play(lv, 100 + k, SKILL.expert).won) wins++; assert.ok(wins >= 7, `expert won ${wins}/10`);
  const idle = new Game(lv); let n = 0; while (!idle.done && n++ < 60 * 300) idle.step(0); assert.equal(idle.won, false);
}));
test('same seed, same game', () => { const a = play(LEVELS[2], 7, 0.6), b = play(LEVELS[2], 7, 0.6); assert.equal(a.caught, b.caught); assert.equal(a.t, b.t); });
test('every first task can be done', () => { for (const L of LESSONS) { const g = new Game(L.lv); let caught = false; for (let n = 0; n < 60 * 60; n++) { const t = g.items.filter((it) => !it.rock && !it.done).sort((a, b) => b.y - a.y)[0]; g.step(0, t ? t.x : 5); if (g.caught >= 3) caught = true; } assert.ok(caught, L.name); } });
