import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './kit.css';
import './style.css';
import { DT, Game, STRETCHES, type Cmd, type Ev, type GateKind } from './sim.ts';
import { World } from './world.ts';
import { Sound } from './audio.ts';
import { loadAssets } from './assets.ts';
import { robot } from '../tools/robot.ts';
import { $, awake, buzz, el, forget, full, fullKey, isTouch, keycaps, move, store, wait } from './kit.ts';
import { CONFIG } from './config.ts';

/**
 * Screens and controls. States: title (a robot sails behind it) -> play (pause / info) -> over.
 * CONFIG.controls 'steer': analog steering, drag anywhere on a phone (further = harder), hold ← → on a keyboard.
 * CONFIG.controls 'lanes': swipe left or right (or press ← →) to move one lane.
 * In both, a swipe up, a quick tap or Space hops the boat over a twig. The first ride is the lesson; each illusion
 * explains itself the first time, with the stream slowed down for a moment.
 */
const LANES = CONFIG.controls === 'lanes';
const TIPS: Record<GateKind, string> = {
  fork: 'The stream splits. One branch is only a <b>still puddle</b> mirroring the sky. Follow the water that <b>moves</b>.',
  chute: 'Three chutes over a fall. Only one drops into a pool: pick the one with <b>mist rising</b> from it.',
  curtain: 'Water pours over three arches. Two are <b>walled in</b> just behind. Steer for the one with <b>light</b> showing through.',
};
const LESSON: [number, string, string][] = [
  LANES ? [5, '<b>Swipe left or right</b> to change lane.', 'Press <b>← →</b> or <b>A D</b> to change lane.'] : [5, 'Drag <b>left or right</b> to steer the boat.', 'Hold <b>← →</b> or <b>A D</b> to steer.'],
  [27, 'Rocks soak the paper. Thread the gap and gather <b>marigolds</b>.', 'Rocks soak the paper. Thread the gap and gather <b>marigolds</b>.'],
  [70, 'A twig! <b>Swipe up</b> or tap to catch a gust and hop over.', 'A twig! Press <b>Space</b> or <b>↑</b> to catch a gust and hop over.'],
  [97, '<b>Whirlpools</b> pull you in and soak you. Steer wide.', '<b>Whirlpools</b> pull you in and soak you. Steer wide.'],
  [121, 'Small falls are fine. Hold on.', 'Small falls are fine. Hold on.'],
];

async function boot() {
  const touch = matchMedia('(pointer: coarse)').matches; if (touch) document.body.classList.add('touch');
  const bar = $('loadBar');
  const assets = await loadAssets('./assets/', (f) => { bar.style.width = `${Math.round(f * 100)}%`; }, touch);
  const world = new World($('game'), touch, assets);
  await document.fonts.load('400 40px "Instrument Serif"').catch(() => {});
  $('loading').hidden = true;
  const S = store('my-journey', { best: 0, far: 0, rides: 0, lesson: false, tips: {} as Record<string, number>, music: true, sfx: true, calm: false }), saved = S.data, save = S.save;
  const sound = new Sound(); sound.sfx = saved.sfx; sound.music = saved.music; world.calm = saved.calm ? 0.25 : 1; world.onThunder = () => sound.thunder();
  type State = 'title' | 'play' | 'pause' | 'info' | 'over';
  let state: State = 'title', g = new Game(9), bot = robot(0.8, 9), busy = false, shownAt = 0, ended = 0, acc = 0, slow = 0, tipLeft = 0, lessonStep = 0;
  let steerKey = 0, steerTouch = 0, hop = false, laneQ = 0; const keys = new Set<string>(); let driver: ((g: Game) => Cmd) | null = null;
  addEventListener('pointerdown', () => sound.start(), { capture: true });
  function show(s: State) {
    state = s; shownAt = performance.now();
    for (const id of ['title', 'pause', 'info', 'over']) $(id).hidden = id !== s;
    $('hud').hidden = s === 'title'; $('hud').classList.toggle('still', s !== 'play');
    const f = { title: 'play', pause: 'resume', info: 'iClose', over: 'again' }[s as string]; if (f) $(f).focus({ preventScroll: true });
    if (s !== 'play') { keys.clear(); steerKey = steerTouch = laneQ = 0; hop = false; }
  }
  async function via(fn: () => void) { if (busy) return; busy = true; $('wipe').classList.add('shut'); await wait(330); fn(); await wait(60); $('wipe').classList.remove('shut'); await wait(260); busy = false; }
  const start = () => void via(() => { g = new Game((Date.now() % 100000) + 1, !saved.lesson); world.reset(); ended = 0; acc = 0; slow = 0; lessonStep = 0; tip(''); $('call').className = ''; hud(); show('play'); void full(); });
  const home = () => void via(() => { awake(false); attract(); show('title'); title(); });
  function attract() { g = new Game(9 + (Date.now() % 50)); bot = robot(0.8, g.seed); world.reset(); }
  function hud() { $('hDist').textContent = `${Math.floor(g.s)} m`; $('hPetal').textContent = String(g.petals); const p = Math.round(g.soak); $('hSoak').style.setProperty('--soak', `${p}%`); $('hSoakN').textContent = `${p}%`; $('soak').classList.toggle('danger', p >= 70); }
  function call(s: string, kind = '') { const c = $('call'); c.className = ''; void c.offsetWidth; c.textContent = s; c.className = `on${kind ? ' ' + kind : ''}`; }
  function tip(html: string, secs = 4.5) { const t = $('tip'); t.hidden = !html; t.innerHTML = html; tipLeft = html ? secs : 0; }
  function title() { $('best').textContent = saved.best ? `Best: ${saved.best} points · farthest ${saved.far} m` : ''; }
  function info() {
    if (state !== 'play' || busy) return; const li = (s: string) => { const e = el('li'); e.innerHTML = s; return e; };
    const how = LANES ? (isTouch() ? 'Swipe left or right to change lane. Swipe up or tap to hop.' : 'Press ← → or A D to change lane. Space, ↑ or W hops. P pauses, R restarts.')
      : isTouch() ? 'Drag left or right anywhere to steer: the further you drag, the harder you turn. Swipe up or tap to hop.' : 'Hold ← → or A D to steer. Space, ↑ or W hops. P pauses, R restarts.';
    $('iList').replaceChildren(li(how), li('Rocks, twigs and whirlpools soak the paper. At 100% the boat sinks. A folded paper scrap dries it a little.'), li('Marigolds are 10 points each. Every metre is a point.'), ...Object.values(TIPS).map(li), li('Each illusion you read right is worth 50 points.'));
    show('info');
  }
  function result() {
    const score = g.score, dist = Math.floor(g.s), newBest = score > saved.best; saved.best = Math.max(saved.best, score); saved.far = Math.max(saved.far, dist); saved.rides++; save();
    buzz(160); $('oScore').textContent = `${score} points`;
    const stat = (k: string, v: string | number) => { const e = el('li'); e.innerHTML = `${k} <b>${v}</b>`; return e; };
    $('oStats').replaceChildren(stat('Distance', `${dist} m`), stat('Marigolds', g.petals), stat('Illusions read', g.seen), stat('Best', saved.best), ...(newBest ? [el('li', 'new', 'New best voyage!')] : []));
    show('over');
  }
  const pause = (on: boolean) => { if (on && (state !== 'play' || busy)) return; show(on ? 'pause' : 'play'); };
  // ----- controls
  const steerKeys = () => { steerKey = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0); };
  addEventListener('keydown', (e) => {
    if (state === 'play') {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) { e.preventDefault(); keys.add(e.code); steerKeys(); if (LANES && !e.repeat) laneQ += e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1; }
      if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) { e.preventDefault(); if (!e.repeat) hop = true; }
      if (e.code === 'KeyR' && !e.repeat) start();
    } else if (/^Arrow/.test(e.code)) { e.preventDefault(); move(e.code, () => sound.fx('click')); }
    if (e.repeat) return;
    if (e.code === 'KeyF' && !isTouch()) fullKey();
    if (e.code === 'KeyI') { if (state === 'play') info(); else if (state === 'info') $('iClose').click(); }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(true); else if (state === 'pause') pause(false); else if (state === 'info') $('iClose').click(); else if (state === 'over' && e.code === 'Escape') home(); }
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); steerKeys(); });
  let drag: { id: number; x: number; y: number; t: number; hopped: boolean; moved: boolean; lx: number } | null = null;
  const surface = $('game');
  surface.addEventListener('pointerdown', (e) => { if (state !== 'play') return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), hopped: false, moved: false, lx: e.clientX }; try { surface.setPointerCapture(e.pointerId); } catch { /* fine */ } });
  surface.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, unit = Math.max(40, Math.min(innerWidth, innerHeight) * 0.12);
    if (Math.abs(dx) > 6) drag.moved = true;
    // lanes: every swipe of about half a unit sideways moves one lane, so one long swipe can cross two
    if (LANES) { const ld = e.clientX - drag.lx; if (Math.abs(ld) > unit * 0.5 && Math.abs(ld) > Math.abs(dy)) { laneQ += Math.sign(ld); drag.lx = e.clientX; } }
    else steerTouch = Math.max(-1, Math.min(1, dx / unit));
    if (!drag.hopped && -dy > unit * 0.55 && -dy > Math.abs(dx) * 1.3 && performance.now() - drag.t < 400) { hop = true; drag.hopped = true; }
  });
  const lift = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.id) return; if (!drag.moved && !drag.hopped && performance.now() - drag.t < 260 && e.type === 'pointerup') hop = true; drag = null; steerTouch = 0; };
  surface.addEventListener('pointerup', lift); surface.addEventListener('pointercancel', lift);
  const on = (id: string, fn: () => void) => $(id).addEventListener('click', (e) => { if (e.detail === 0 && id === 'again' && performance.now() - shownAt < 600) return; sound.start(); sound.fx('click'); fn(); });
  on('play', start); on('again', start); on('pRetry', start); on('pHome', home); on('oHome', home); on('resume', () => { void full(); pause(false); }); on('bPause', () => pause(true)); on('bInfo', info); on('iClose', () => show('play'));
  const label = () => {
    $('tMusic').textContent = saved.music ? 'Music on' : 'Music off'; $('tSfx').textContent = saved.sfx ? 'Sounds on' : 'Sounds off'; $('tCalm').textContent = saved.calm ? 'Calm camera' : 'Full effects';
    for (const [id, off] of [['tMusic', !saved.music], ['tSfx', !saved.sfx], ['tCalm', saved.calm]] as const) $(id).classList.toggle('off', off);
    $('how').textContent = LANES ? (isTouch() ? 'Swipe to change lane, swipe up or tap to hop.' : '← → lane · Space hop · P pause') : isTouch() ? 'Drag to steer, swipe up or tap to hop.' : '← → steer · Space hop · P pause';
    keycaps($('keys'), [[['←', '→'], LANES ? 'lane' : 'steer'], [['Space'], 'hop'], [['P'], 'pause']]);
  };
  on('tMusic', () => { saved.music = !saved.music; sound.setMusic(saved.music); save(); label(); }); on('tSfx', () => { saved.sfx = !saved.sfx; sound.sfx = saved.sfx; save(); label(); });
  on('tCalm', () => { saved.calm = !saved.calm; world.calm = saved.calm ? 0.25 : 1; save(); label(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { forget(); pause(true); sound.pause(true); } else sound.pause(false); });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !isTouch()) { document.body.classList.add('touch'); label(); } }, { capture: true });
  addEventListener('resize', () => world.resize());
  function hear(e: Ev) {
    world.hear(e); sound.fx(e.k);
    if (state !== 'play') return;
    if (e.k === 'petal' || e.k === 'fold') hud();
    if (e.k === 'hit') { buzz(90); call('Soaked!', 'bad'); hud(); }
    if (e.k === 'twig') { buzz(70); call('Snagged!', 'bad'); hud(); }
    if (e.k === 'stuck') { buzz([60, 40, 120]); call('Only a puddle!', 'bad'); hud(); }
    if (e.k === 'crash') { buzz([60, 40, 120]); call(e.gate === 'chute' ? 'Onto the rocks!' : 'Walled in!', 'bad'); hud(); }
    if (e.k === 'gate') call('Illusion read! +50');
    if (e.k === 'fold') call('Dried a little');
    if (e.k === 'stretch' && e.n !== undefined) call(STRETCHES[e.n].name, 'big');
    if (e.k === 'near' && e.gate && !saved.tips[e.gate]) { saved.tips[e.gate] = 1; save(); tip(TIPS[e.gate], 6); slow = 2.4; }
  }
  // ----- the loop: fixed-step rules, real-time drawing, slow motion while a new illusion explains itself
  let prev = performance.now(), frames = 0, slowFrames = 0, quality = world.quality, steer = 0;
  const frame = (now: number) => {
    const ms = Math.max(0, now - prev); prev = Math.max(prev, now); const dt = Math.min(0.05, ms / 1000);
    if (state === 'play' && !busy) {
      if (!g.done) {
        slow = Math.max(0, slow - dt); const scale = slow > 0 ? 0.45 : 1; acc += dt * scale;
        const want = steerTouch || steerKey; steer += (want - steer) * Math.min(1, dt * (steerKey ? 12 : 30));
        while (acc >= DT && !g.done) { acc -= DT; const cmd: Cmd = driver ? driver(g) : LANES ? {} : { steer }; if (hop) { cmd.hop = true; hop = false; } if (laneQ && !driver) { cmd.lane = Math.sign(laneQ); laneQ -= cmd.lane; } g.step(cmd); }
        if (g.tutorial && lessonStep < LESSON.length && g.s >= LESSON[lessonStep][0]) { tip(isTouch() ? LESSON[lessonStep][1] : LESSON[lessonStep][2], 5); lessonStep++; }
        if (g.tutorial && !saved.lesson && g.gates.some((q) => q.done)) { saved.lesson = true; save(); }
      } else { ended += dt; if (ended > 1.6) result(); }
      const ev = g.ev; g.ev = []; for (const e of ev) hear(e);
      if (frames % 6 === 0) hud();
      frames++; if (ms > 26) slowFrames++; if (frames % 90 === 0) { if (slowFrames > 30 && quality > 0.75) { quality = Math.max(0.7, quality - 0.15); world.setQuality(quality); } slowFrames = 0; }
    }
    if (state === 'title') { acc += dt; while (acc >= DT) { acc -= DT; g.step(bot(g)); g.soak = Math.min(g.soak, 40); if (g.done) attract(); } g.ev = []; }
    if (tipLeft > 0 && state === 'play') { tipLeft -= dt; if (tipLeft <= 0) tip(''); }
    sound.ride(state === 'play' || state === 'title' ? g.speed : 0, world.rainAmount);
    world.frame(g, state === 'pause' || state === 'info' ? 0 : dt);
    requestAnimationFrame(frame);
  };
  label(); title(); attract(); show('title');
  if (import.meta.env.DEV) Object.assign(window, { __game: { get g() { return g; }, get state() { return state; }, get busy() { return busy; }, saved, start, world, icon, robot, set driver(f: ((g: Game) => Cmd) | null) { driver = f; } } });
  requestAnimationFrame(frame);
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

/** The app icon: a newspaper boat on dark monsoon water with rain. */
function icon(n: number) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, s = n / 512;
  const sky = x.createLinearGradient(0, 0, 0, n); sky.addColorStop(0, '#5d6d68'); sky.addColorStop(0.55, '#8c9a92'); sky.addColorStop(0.56, '#2c3a33'); sky.addColorStop(1, '#16201b'); x.fillStyle = sky; x.fillRect(0, 0, n, n);
  x.strokeStyle = 'rgba(220,235,230,0.35)'; x.lineWidth = 2 * s; for (let i = 0; i < 40; i++) { const px = (i * 97) % 512, py = (i * 53) % 260; x.beginPath(); x.moveTo(px * s, py * s); x.lineTo((px - 8) * s, (py + 34) * s); x.stroke(); }
  x.strokeStyle = 'rgba(200,220,215,0.25)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse((120 + i * 70) * s, (390 + (i % 2) * 40) * s, 30 * s, 8 * s, 0, 0, 6.28); x.stroke(); }
  x.fillStyle = '#e9e2d0'; x.beginPath(); x.moveTo(110 * s, 300 * s); x.lineTo(402 * s, 300 * s); x.lineTo(340 * s, 362 * s); x.lineTo(172 * s, 362 * s); x.closePath(); x.fill();
  x.fillStyle = '#d6cdb8'; x.beginPath(); x.moveTo(170 * s, 300 * s); x.lineTo(256 * s, 150 * s); x.lineTo(342 * s, 300 * s); x.closePath(); x.fill();
  x.fillStyle = 'rgba(40,36,34,0.55)'; for (let r = 0; r < 6; r++) x.fillRect((200 + (r % 2) * 10) * s, (220 + r * 12) * s, (110 - r * 8) * s, 4 * s);
  x.fillStyle = '#ff8f12'; x.beginPath(); x.arc(380 * s, 392 * s, 16 * s, 0, 6.28); x.fill();
  return c;
}
boot().catch((e) => { console.error(e); const p = document.createElement('p'); p.style.cssText = 'position:fixed;inset:0;margin:auto;height:4em;text-align:center;font-size:22px;color:#fff;padding:0 16px'; p.textContent = 'The game could not start. Your browser needs WebGL turned on.'; document.body.append(p); });
