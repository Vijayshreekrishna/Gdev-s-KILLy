# Finished-game checklist

**Original**
- [ ] Own name, characters, setting, art and music; nothing copied from the game it was inspired by

**Play**
- [ ] Every level can be won (robot test), and doing nothing loses
- [ ] Each world adds something new; later levels are clearly harder; the last ones need skill (or upgrades)
- [ ] First level of each world open; first task runs the first time a world is entered; practice button on the map
- [ ] Stars mean something (win; win well; win perfectly) and are explained in the info card
- [ ] The player controls everything; nothing plays itself

**Feel** (see game-feel.md)
- [ ] First action within 3 s of Play, first reward within 8 s, no dead waits (measured with the robot)
- [ ] A few words on screen at a time during play; no paragraphs outside the info card
- [ ] HUD text 11-16 px on phones, `text-size-adjust: 100%`; live info readable at a glance
- [ ] Positional actions happen where the finger touches; thumb buttons say what they do now; every role playable

**PC**
- [ ] Keyboard works for everything, including menus (arrows, Enter, Esc); P, I, R, F where sensible
- [ ] Mouse works where it makes sense; on-screen key hints show only what works now

**Phone**
- [ ] On-screen controls big enough for thumbs, multi-touch where needed
- [ ] Fits 360×640, 390×844, 667×375, 844×390, 932×430, 820×1180; nothing off screen or overlapping
- [ ] Full screen, stays awake, vibration, sound comes back after a call; installable (manifest, icons, service worker)

**Screens**
- [ ] One screen at a time; Back from the level list goes to the title; result card is not skipped by a late key press

**Quality**
- [ ] `npm test` and `npm run build` pass; browser check passes with no console errors; screenshots looked at
- [ ] README explains how to run, test and what each file does
- [ ] Report says what was and was not tested, and the API cost if the user tracks it; ask before pushing
