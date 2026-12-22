import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './kit.css';
import './style.css';
import { Application } from 'pixi.js';
import { LESSONS, LEVELS, NO_DAY, PER, WORLDS, dailyLevel, dayKey, markDaily, streakOn } from './levels.ts';
import { DT, Game, type Ev, type Level } from './sim.ts';
import { Stage, icon } from './stage.ts';
import { Sound } from './audio.ts';
import { $, awake, buzz, el, forget, full, fullKey, isTouch, keycaps, levelMap, move, stars, store, wait } from './kit.ts';

/**
 * Screens and controls. States: title -> map -> play (pause / info) -> win. One screen shows at a time.
 * The first level of every world is open; the rest open when the one before is won.
 * The first time a world is entered, its first task (lesson) runs instead.
 */
async function boot() {
  const app = new Application();
  await app.init({ preference: 'webgl', resizeTo: window, background: '#22324a', antialias: true, autoDensity: true, resolution: Math.min(devicePixelRatio || 1, 1.5), autoStart: false, sharedTicker: false });
  $('game').append(app.canvas);
  await document.fonts.load('700 40px Fredoka').catch(() => {});
  const S = store('my-game', { stars: [] as number[], lessons: [] as number[], music: true, sfx: true, day: { ...NO_DAY } }), saved = S.data, save = S.save;
  const sound = new Sound(); sound.sfx = saved.sfx; sound.music = saved.music;
  const stage = new Stage(); stage.calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1; app.stage.addChild(stage.root);
  type State = 'title' | 'map' | 'play' | 'pause' | 'info' | 'win';
  let state: State = 'title', level = 0, lesson = -1, daily = false, did: boolean[] = [], g!: Game, acc = 0, busy = false, shownAt = 0, ended = 0, lessonEnd = 0, moved = false, dodged = 0;
  addEventListener('pointerdown', () => sound.start(), { capture: true });
  const LAST = LEVELS.length - 1;
  const isOpen = (i: number) => i % PER === 0 || (saved.stars[i - 1] ?? 0) > 0;
  const nextUp = () => { let n = 0; while (n < LAST && saved.stars[n]) n++; return n; };
  function show(s: State) {
    state = s; shownAt = performance.now();
    for (const id of ['title', 'map', 'pause', 'info', 'win']) $(id).hidden = id !== s;
    $('hud').hidden = s === 'title' || s === 'map'; $('hud').classList.toggle('still', s !== 'play');
    const f = { title: 'play', pause: 'resume', info: 'iClose', win: 'next' }[s as string];
    if (s === 'map') document.querySelector<HTMLElement>('.lvl.next:not(:disabled), .lvl:not(:disabled)')?.focus({ preventScroll: true }); else if (f) $(f).focus({ preventScroll: true });
    if (s !== 'play') release();
  }
  async function via(fn: () => void) { if (busy) return; busy = true; $('wipe').classList.add('shut'); await wait(330); fn(); await wait(60); $('wipe').classList.remove('shut'); await wait(260); busy = false; }
  function begin(lv: Level) { $('call').className = ''; g = new Game(lv); stage.set(g); acc = 0; ended = 0; lessonEnd = 0; moved = false; dodged = 0; tasks(); hud(); }
  const go = (i: number) => void via(() => { level = i; lesson = -1; daily = false; const w = Math.floor(i / PER); if (i % PER === 0 && !saved.lessons[w]) { lesson = w; did = LESSONS[w].tasks.map(() => false); begin(LESSONS[w].lv); } else begin(LEVELS[i]); show('play'); });
  const practice = (w: number) => void via(() => { level = w * PER; lesson = w; daily = false; did = LESSONS[w].tasks.map(() => false); begin(LESSONS[w].lv); show('play'); });
  /** Today's run: one level a day, the same for everyone; clearing it keeps the streak going. */
  const playDaily = () => void via(() => { lesson = -1; daily = true; begin(dailyLevel(dayKey())); show('play'); });
  const again = () => { if (daily) playDaily(); else if (lesson >= 0) practice(lesson); else go(level); };
  const toMap = () => void via(() => { awake(false); lesson = -1; drawMap(); show('map'); });
  function endLesson() { saved.lessons[lesson] = 1; save(); const w = lesson; lesson = -1; go(w * PER); }
  function tasks() {
    $('tasks').hidden = lesson < 0; $('hud').classList.toggle('lesson', lesson >= 0); if (lesson < 0) return;
    const L = LESSONS[lesson], now = did.indexOf(false); $('tkT').textContent = now < 0 ? 'Well done!' : `First task: ${L.name}`;
    $('tkL').replaceChildren(...L.tasks.map((t, i) => el('li', did[i] ? 'done' : i === now ? 'now' : '', isTouch() && t.touch ? t.touch : t.text)));
  }
  function hud() { $('hGoal').textContent = g.lv.lesson ? 'Practice' : `${g.caught} / ${g.lv.goal} · ${Math.ceil(g.left)} s`; $('hHearts').replaceChildren(...[0, 1, 2].map((i) => el('span', i < g.hearts ? '' : 'gone', '♥'))); }
  function call(s: string, bad = false) { const c = $('call'); c.className = ''; void c.offsetWidth; c.textContent = s; c.className = `on${bad ? ' bad' : ''}`; }
  function drawMap() { const top = nextUp(); $('total').textContent = `${saved.stars.reduce((a, b) => a + (b || 0), 0)} / ${LEVELS.length * 3} ★`; levelMap($('worlds'), WORLDS, PER, (i) => ({ tag: '', name: LEVELS[i].name, sub: `${LEVELS[i].goal} lanterns`, open: isOpen(i), stars: saved.stars[i] ?? 0, next: i === top }), (i) => { sound.fx('click'); void full(); go(i); }, (w) => { sound.fx('click'); void full(); practice(w); }); }
  function info() {
    if (state !== 'play' || busy || lesson >= 0) return; const li = (s: string) => el('li', '', s);
    $('iT').textContent = g.lv.name; $('iGoal').textContent = `Catch ${g.lv.goal} lanterns in ${g.lv.time} seconds. Rocks cost a heart.`;
    $('iList').replaceChildren(li(isTouch() ? 'Slide your finger to move, or use the buttons.' : '← → or A D to move, or follow the mouse.'), li('Stars: win, then keep your hearts.')); show('info');
  }
  function result() {
    const won = g.won, st = g.stars(); sound.fx(won ? 'win' : 'lose'); buzz(won ? [40, 60, 90] : 150);
    if (daily) {
      const today = dayKey(), kept = won && markDaily(saved.day, today, st), n = saved.day.streak, left = g.lv.goal - g.caught;
      $('wT').textContent = won ? "Today's run cleared!" : left <= 2 ? 'So close!' : "Today's run"; $('wS').replaceChildren(...(won ? [stars(st)] : []));
      $('wP').textContent = won ? (kept ? `You missed a day, but we kept your streak. 🔥 ${n} days` : `🔥 ${n}-day streak! A new run tomorrow.`) : `${left} lantern${left === 1 ? '' : 's'} short. One more try?`;
      $('next').textContent = won ? 'Done' : 'Try again'; $('wRetry').hidden = !won; save(); show('win'); return;
    }
    if (won) saved.stars[level] = Math.max(saved.stars[level] ?? 0, st);
    $('wT').textContent = won ? (level === LAST ? 'You beat the game!' : 'Level clear!') : 'Out of hearts'; $('wS').replaceChildren(...(won ? [stars(st)] : []));
    $('wP').textContent = `${g.caught} lanterns in ${g.t.toFixed(0)} s.`; $('next').textContent = won ? (level < LAST ? 'Next level' : 'All levels') : 'Try again'; $('wRetry').hidden = !won; save(); show('win');
  }
  const pause = (on: boolean) => { if (on && (state !== 'play' || busy)) return; show(on ? 'pause' : 'play'); };
  // ----- controls: keys, mouse follow, touch slide, on-screen buttons
  const keys = { l: false, r: false }, pads = { l: false, r: false }; let aim: number | null = null;
  function release() { keys.l = keys.r = pads.l = pads.r = false; aim = null; document.querySelectorAll('.pad.on').forEach((e) => e.classList.remove('on')); }
  const toWorld = (cx: number) => { const s = Math.min(app.screen.width / 10, app.screen.height / 11); return (cx - (app.screen.width - 10 * s) / 2) / s; };
  app.canvas.addEventListener('pointerdown', (e) => { if (state === 'play') { aim = toWorld(e.clientX); try { app.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } } });
  addEventListener('pointermove', (e) => { if (state !== 'play') return; if (e.pointerType === 'mouse' && !isTouch()) aim = toWorld(e.clientX); else if (e.buttons) aim = toWorld(e.clientX); });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') aim = null; });
  const KEYS: Record<string, 'l' | 'r'> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code];
    if (state === 'play') { if (k) { e.preventDefault(); keys[k] = true; aim = null; } if (e.code === 'KeyR' && !e.repeat) again(); } else if (/^Arrow/.test(e.code)) { e.preventDefault(); move(e.code, () => sound.fx('click')); }
    if (e.repeat) return;
    if (e.code === 'KeyF' && !isTouch()) fullKey();
    if (e.code === 'KeyI') { if (state === 'play') info(); else if (state === 'info') $('iClose').click(); }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(true); else if (state === 'pause') pause(false); else if (state === 'info') $('iClose').click(); else if (state === 'map' && e.code === 'Escape') $('mapBack').click(); else if (state === 'win' && e.code === 'Escape') toMap(); }
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) keys[k] = false; }); addEventListener('blur', release);
  for (const [id, k] of [['pL', 'l'], ['pR', 'r']] as const) { const b = $(id), ids = new Set<number>(), upd = () => { pads[k] = ids.size > 0; b.classList.toggle('on', ids.size > 0); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* fine */ } ids.add(e.pointerId); aim = null; upd(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(n, (e) => { ids.delete(e.pointerId); upd(); }); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
  // a keyboard press that ends a level must not also skip the result card
  const on = (id: string, fn: () => void) => $(id).addEventListener('click', (e) => { if (e.detail === 0 && id === 'next' && performance.now() - shownAt < 450) return; sound.start(); sound.fx('click'); fn(); });
  on('play', toMap); on('daily', () => { void full(); playDaily(); }); on('mapBack', () => void via(() => { home(); label(); show('title'); })); on('resume', () => { void full(); pause(false); }); on('pMap', toMap); on('wMap', toMap); on('pRetry', again); on('wRetry', again); on('bPause', () => pause(true)); on('bInfo', info); on('iClose', () => show('play'));
  on('next', () => { void full(); if (daily) { if (g.won) void via(() => { daily = false; home(); label(); show('title'); }); else playDaily(); } else if (!g.won) go(level); else if (level < LAST) go(level + 1); else toMap(); });
  on('tkSkip', () => { if (lesson >= 0 && state === 'play' && !busy) endLesson(); });
  const label = () => { $('tMusic').textContent = saved.music ? 'Music on' : 'Music off'; $('tSfx').textContent = saved.sfx ? 'Sounds on' : 'Sounds off'; $('tMusic').classList.toggle('off', !saved.music); $('tSfx').classList.toggle('off', !saved.sfx); $('how').textContent = isTouch() ? 'Slide your finger to move.' : '← → or A D to move, or use the mouse. P pauses.'; keycaps($('keys'), [[['←', '→'], 'move'], [['P'], 'pause'], [['R'], 'restart']]);
    const today = dayKey(), n = streakOn(saved.day, today); $('daily').textContent = `Today's run${saved.day.last === today ? ' ✓' : ''}${n ? ` · 🔥 ${n}` : ''}`; };
  on('tMusic', () => { saved.music = !saved.music; sound.setMusic(saved.music); save(); label(); }); on('tSfx', () => { saved.sfx = !saved.sfx; sound.sfx = saved.sfx; save(); label(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { forget(); pause(true); sound.pause(true); } else sound.pause(false); });
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !isTouch()) { document.body.classList.add('touch'); label(); if (g && lesson >= 0) tasks(); } }, { capture: true });
  function hear(e: Ev) { stage.hear(e); sound.fx(e.k === 'catch' ? 'catch' : e.k === 'hit' ? 'hit' : ''); if (e.k === 'hit') { buzz(80); if (!g.lv.lesson) call('Ouch!', true); } hud(); }
  let prev = performance.now();
  const frame = (now: number) => {
    const ms = Math.max(0, now - prev); prev = Math.max(prev, now); const dt = Math.min(0.05, ms / 1000);
    if (state === 'play' && !busy) {
      const dir = (keys.r || pads.r ? 1 : 0) - (keys.l || pads.l ? 1 : 0); if (dir || aim !== null) moved = true;
      if (!g.done) { acc += dt; while (acc >= DT && !g.done) { acc -= DT; const before = g.items.filter((it) => it.rock && it.y < 11).length; g.step(dir, dir ? undefined : aim ?? undefined); if (g.lv.lesson) dodged += Math.max(0, before - g.items.filter((it) => it.rock && it.y < 11).length); } }
      const ev = g.ev; g.ev = []; for (const e of ev) hear(e);
      if (lesson >= 0) { const n = did.indexOf(false); if (n >= 0 && LESSONS[lesson].tasks[n].ok({ caught: g.caught, moved, dodged })) { did[n] = true; sound.fx('task'); tasks(); if (did.every(Boolean)) lessonEnd = 1.4; } if (lessonEnd > 0) { lessonEnd -= dt; if (lessonEnd <= 0) endLesson(); } }
      else if (g.done) { ended += dt; if (ended > 0.9) result(); }
    }
    if (state === 'title' || state === 'map') { acc += dt; while (acc >= DT) { acc -= DT; const t = g.items.find((it) => !it.rock && !it.done); g.step(0, t ? t.x : 5); } g.ev = []; if (g.done) home(); }
    stage.draw(state === 'pause' || state === 'info' ? 0 : dt, app.screen.width, app.screen.height);
    app.render(); requestAnimationFrame(frame);
  };
  function home() { begin({ ...LEVELS[0], lesson: true }); }
  label(); home(); show('title');
  // test hook, development builds only
  if (import.meta.env.DEV) Object.assign(window, { __game: { get g() { return g; }, get state() { return state; }, get level() { return level; }, get lesson() { return lesson; }, get busy() { return busy; }, saved, go, practice, daily: playDaily, app, icon, keys } });
  requestAnimationFrame(frame);
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot().catch((e) => { console.error(e); const p = document.createElement('p'); p.style.cssText = 'position:fixed;inset:0;margin:auto;height:4em;text-align:center;font-size:24px;color:#fff'; p.textContent = 'The game could not start. Your browser needs WebGL turned on.'; document.body.append(p); });
