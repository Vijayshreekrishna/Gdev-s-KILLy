# Illusion gates

An illusion gate is a set piece where what the player sees is not what the rules say. It is fun only if it is
**fair**: there is a tell that becomes readable before the player must act, the real way through always exists, and
seeing through it is rewarded (+50 points, a flash, a chime, "Illusion read!").

In the sim a gate is `Gate { kind, s, len, truth, opts }`: `opts` are lateral ranges (the ways through) and `truth`
is the index of the real one. `Track.gate()` places it, clears 40 m before it and widens and straightens the course;
`Game.gatesStep()` judges it. The sim never knows what anything looks like; `gateModel()` in `world.ts` draws the
deception. Openings are laid out so that each holds one of the three lanes, so every gate works in both control modes
(a test checks the truth holds a lane).

## The three in the starter

| Gate | Rules | Picture | Tell |
|---|---|---|---|
| fork | the course splits round an island; one branch ends in a bank 1.5 m before its end (`stuck`) | both branches look like water; the fake one is a still mirror (`aStill`) | the real branch flows, with foam and ripples; the fake mirrors the sky |
| chute | a drop across the course with three openings; two land on rocks (`crash`) | three identical chutes between two rocks | mist rising from the one with a plunge pool below |
| curtain | a wall with three arches behind falling water; two are blocked just behind | three identical curtains | light from lamps behind the open one |

Themes restyle them (`THEME.gates`: wall colour, fall tint, plume, what ends the fork) and rename them in the words
(High Pass: frozen lake, snow spray between ice spires, sunlit arch).

## Rules for every illusion

1. **The tell must be visible in the picture, and the robot must model it.** The robot reads a gate only within
   `v * (0.5 + 1.7 * skill) * (0.6..1.4)` m (steer) or `v * (0.15 + 0.75 * skill) * ...` (lanes, where a change is
   quick), otherwise it commits to a guess. If the picture shows the answer earlier, weak players do better in real
   life than in the table; if later, it is unfair.
2. **Clear space around a gate**: no rocks within 3 m, nothing else for 40 m before it.
3. **The oracle never fails a gate** (test it), and weak players fail more often than strong ones (test that too).
4. **Explain it once**: the first time each kind comes near, show a one-line tip and slow time for 2.4 s.
5. **No accidental tells**: same models and colours for real and fake ways, no pickups only on the real way before it
   (pickups after the gate are fine).
6. **Fail kindly**: a wrong way costs soak and slows the hero, then puts it back on the real way, with a call such as
   "Only a puddle!" so the player learns what the tell was.

## More ideas that fit the same pattern

| Idea | Rules | Picture and tell |
|---|---|---|
| Broken bridge | a gap across the course except one way | every way looks like a plank bridge, built in forced perspective from 60 m back; closer up the fake planks drift apart (parallax is the tell) |
| Mirage | a block on every way, only some real | real blocks cast shadows; mirages cast none, shimmer and fade as you get close |
| Painted tunnel | a wall with openings; two are painted on | the painted ones look bright and inviting; the real one is dark but shows lamps at different depths as you move |
| Mirror way | one way is a reflection; its "surface" is a gap | the reflection moves the wrong way when you steer |
| Ames arch | an arch that looks too low to pass, but is not | forced perspective makes it look small from far; it grows as you approach |
| Shadow road | at night only the ways with lamp shadows are solid | follow the shadows of the lanterns |
