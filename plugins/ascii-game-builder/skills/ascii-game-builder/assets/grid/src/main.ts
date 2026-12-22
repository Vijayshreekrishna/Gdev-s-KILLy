/**
 * Akshar Gufa: screens (title, what-is-what, pause, the end), taps and swipes on phones, keys and clicks on PC,
 * walking to a tapped spot (stopping the moment anything happens), the bag, first-run tips, saving the run after
 * every turn so it can be continued, the daily stepwell with its streak, and a bot run playing behind the menus.
 */
import './style.css';
import { newRun, act, botAct, bfs, pass, monAt, cheb, score, dailySeed, dayNumber, dayKey, MT, INFO, INV, W, H, WALL, STAIRS, WATER, MOSS, MAXD, WPN, ARM, atkOf, defOf, type Run, type Act, type Ev } from './sim.ts';
import { Painter, paintIcon } from './draw.ts';
import { C, applyLook } from './paint.ts';
import { Sound } from './audio.ts';

applyLook();

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view'), painter = new Painter(canvas), sound = new Sound();
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const KEY = 'akshar-gufa-v1';
type Mode = 'run' | 'daily';
interface Cur { mode: Mode; day: number; practice: boolean; run: Run }
const saved = { best: 0, bestDepth: 0, wins: 0, runs: 0, music: true, sfx: true, seen: [] as string[], daily: { last: '', streak: 0, best: 0, score: 0 }, cur: null as Cur | null };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(saved, s);
  if (!Array.isArray(saved.seen)) saved.seen = []; saved.daily = { last: '', streak: 0, best: 0, score: 0, ...s.daily };
  if (saved.cur && (!saved.cur.run || !Array.isArray(saved.cur.run.map) || saved.cur.run.map.length !== W * H)) saved.cur = null;
} catch { /* fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private mode */ } };
sound.music = saved.music; sound.sfx = saved.sfx;

type Scr = 'title' | 'help' | 'play' | 'pause' | 'over';
let state: Scr = 'title', back: Scr = 'title', mode: Mode = 'run', practice = false, runDay = 0, today = dayNumber();
let r: Run = newRun(1), demo: Run = newRun((Math.random() * 1e9) | 1), demoT = 0, demoEnd = 0;
let travel: { path: number[]; t: number; seen: Set<number> } | null = null, hover: [number, number] | null = null, endT = 0, tipT = 0, last = performance.now();
const dpr = () => Math.min(devicePixelRatio || 1, 2);
const shown = () => (state === 'play' || state === 'pause' || state === 'over' ? r : demo);

function fit() {
  const d = dpr(); canvas.width = Math.round(innerWidth * d); canvas.height = Math.round(innerHeight * d);
  let area = { x: 0, y: 0, w: innerWidth, h: innerHeight };
  if (state === 'play' || state === 'pause' || state === 'over') {
    const top = $('top').getBoundingClientRect(), p = $('panel').getBoundingClientRect(), side = p.top < innerHeight / 2;
    const y0 = top.bottom + 4, x1 = side ? p.left - 4 : innerWidth - 4, y1 = side ? innerHeight - 4 : p.top + 8;
    area = { x: 4, y: y0, w: x1 - 4, h: y1 - y0 };
  }
  const minFs = (touch ? (innerHeight < 520 ? 17 : 21) : 15) * d, maxFs = 34 * d;
  painter.layout({ x: area.x * d, y: area.y * d, w: area.w * d, h: area.h * d }, minFs, maxFs, touch ? 0.8 : 0.64); // wider cells on touch: easier to tap painter.snap(shown());
}
addEventListener('resize', fit);

// ----- screens
const SCREENS = ['title', 'help', 'pause', 'over'];
function show(id: string | null) {
  for (const s of SCREENS) $(s).hidden = s !== id;
  $('hud').hidden = !['play', 'pause', 'over'].includes(state);
  document.body.classList.toggle('modal', id === 'pause' || id === 'over' || (id === 'help' && back === 'pause'));
  if (id) { const btns = [...$(id).querySelectorAll('button')]; btns.forEach((b) => (b.disabled = true)); setTimeout(() => { btns.forEach((b) => (b.disabled = false)); btns.find((b) => !b.hidden)?.focus({ preventScroll: true }); }, id === 'over' ? 600 : 60); }
  fit();
}
function toggles() {
  for (const [m, s] of [['tMusic', 'tSfx'], ['pMusic', 'pSfx']]) { $(m).textContent = `Music: ${saved.music ? 'on' : 'off'}`; $(s).textContent = `Sound: ${saved.sfx ? 'on' : 'off'}`; }
  $('keys').textContent = touch ? 'Tap where to go · swipe for one step · tap a bhoot next to you to fight' : 'Arrows / WASD move · Q E Z C diagonals · click to walk · Space wait · Enter go down · 1-7 use · P pause';
  $('bestLine').textContent = saved.runs ? `best ${saved.best} · deepest floor ${saved.bestDepth}${saved.wins ? ` · ${saved.wins} won` : ''}` : 'a new stepwell every time';
  today = dayNumber(); const d = saved.daily, done = d.last === dayKey(today), alive = done || d.last === dayKey(today - 1);
  $('dLine').textContent = done ? `done ✓ ${d.score} · ${d.streak}-day streak · practice` : alive && d.streak ? `${d.streak}-day streak · one try` : 'same for everyone · one try';
  const c = saved.cur; $('bContinue').hidden = !c; if (c) $('cLine').textContent = `${c.mode === 'daily' ? (c.practice ? 'daily practice' : 'daily') : 'run'} · floor ${c.run.depth} · ♥ ${c.run.hp}/${c.run.maxHp}`;
}
function home() { state = 'title'; travel = null; toggles(); show('title'); }
function legend() {
  const L = $('legend'), row = (ch: string, col: string, nm: string, what: string) => `<div class="lg"><b style="color:${col}">${ch}</b><span><em>${nm}</em> ${what}</span></div>`;
  L.innerHTML = '<h3>the stepwell</h3>' + row('@', C.hero, 'you', 'with your diya') + row('#', C.wall, 'wall', '') + row('.', C.floor, 'floor', '') + row('"', C.plant, 'moss', 'walkable') + row('~', C.water, 'water', 'cannot be crossed (look for bridges)') + row('>', C.exit, 'stairs', 'down to the next floor')
    + '<h3>things</h3>' + (Object.keys(INFO) as (keyof typeof INFO)[]).map((k) => row(INFO[k].ch, INFO[k].col, INFO[k].name, INFO[k].does)).join('')
    + '<h3>bhoots</h3>' + MT.map((t) => row(t.ch, t.col, t.name, [t.boss ? 'guards the Kalash' : `floors ${t.from}-${Math.min(t.to, MAXD)}`, t.spd > 100 ? 'fast' : t.spd < 100 ? 'slow' : '', t.poison ? 'poison bite' : '', t.phase ? 'drifts through walls' : '', t.erratic ? 'flits about' : '', t.blink ? 'appears beside you' : ''].filter(Boolean).join(', '))).join('');
}
function help(from: Scr) { back = from; legend(); if (from === 'title') state = 'help'; show('help'); }

// ----- runs
function begin(m: Mode, cont: Cur | null) {
  sound.start(); travel = null; endT = 0; painter.reset();
  if (cont) { mode = cont.mode; practice = cont.practice; runDay = cont.day; r = cont.run; }
  else {
    mode = m; today = dayNumber(); runDay = today; practice = m === 'daily' && saved.daily.last === dayKey(today);
    r = newRun(m === 'daily' ? dailySeed(today) : (Date.now() ^ (Math.random() * 1e9)) & 0x7fffffff | 1);
    saved.cur = { mode, day: runDay, practice, run: r }; save();
  }
  sound.heat = Math.min(1, r.depth / MAXD); // a groove gets busier deeper down
  state = 'play'; show(null); $('tip').hidden = true; tipT = 0; painter.snap(r); hud();
  if (!saved.seen.includes('move')) tip('move', touch ? 'Tap where you want to go, or swipe to take one step. Walk into a bhoot to fight it.' : 'Move with the arrow keys or WASD (Q E Z C for diagonals), or click where you want to go. Walk into a bhoot to fight it.');
  else if (mode === 'daily' && !cont) say(practice ? 'Daily practice: you already played today, so this run does not count.' : 'The daily stepwell: the same for everyone today. You get one try.');
  painter.scramble();
}
function say(s: string) { r.log.push(s); hud(); }
function tip(key: string, text: string, secs = 8) { if (saved.seen.includes(key)) return; saved.seen.push(key); save(); const t = $('tip'); t.textContent = text; t.hidden = false; tipT = secs; fit(); }
function hideTip() { if (!$('tip').hidden) { $('tip').hidden = true; fit(); } }
function hud() {
  const lowHp = r.hp <= r.maxHp * 0.3;
  $('hFloor').innerHTML = `<small>floor</small><b>${r.depth}</b><small>/${MAXD}</small>`;
  const hp = $('hHp'); hp.className = `chip grow${r.poison ? ' poison' : ''}${lowHp ? ' lowhp' : ''}`;
  hp.innerHTML = `<small>${r.poison ? 'poison' : '♥'}</small><span class="hpbar"><i style="width:${Math.max(0, (r.hp / r.maxHp) * 100)}%"></i></span><b>${r.hp}/${r.maxHp}</b>`;
  const oil = $('hOil'); oil.className = `chip${r.oil === 0 ? ' dark' : r.oil <= 60 ? ' lowoil' : ''}`; oil.innerHTML = `<small>diya</small><b>${r.oil === 0 ? 'out' : r.oil}</b>`;
  $('log').innerHTML = r.log.slice(innerWidth > innerHeight * 1.2 && innerWidth >= 640 ? -12 : -3).map((s) => `<div>${s.replace(/</g, '&lt;')}</div>`).join('');
  $('stats').textContent = `lvl ${r.lvl} · ${WPN[r.wpn][0]} ${atkOf(r)} · ${ARM[r.arm][0]} ${defOf(r)}${r.shield ? ' (raksha)' : ''} · $${r.coins}`;
  const inv = $('inv'); inv.innerHTML = '';
  INV.forEach((k, i) => {
    if (!r.inv[i]) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'it'; b.dataset.i = String(i);
    b.innerHTML = `<b style="color:${INFO[k].col}">${INFO[k].ch}</b>${INFO[k].name.replace(' mantra', '')}${r.inv[i] > 1 ? ` <i>×${r.inv[i]}</i>` : ''}${touch ? '' : ` <kbd>${i + 1}</kbd>`}`;
    b.title = `${INFO[k].name}: ${INFO[k].does}`; b.setAttribute('aria-label', `Use ${INFO[k].name} (${r.inv[i]})`);
    press(b, () => doAct({ k: 'use', i })); inv.append(b);
  });
  if (!inv.children.length) inv.innerHTML = '<span style="opacity:.45;font-size:12px;align-self:center">your bag is empty</span>';
  $('bDown').hidden = r.map[r.py * W + r.px] !== STAIRS || !!r.over;
}
const visibleMons = () => r.mons.filter((m) => r.vis[m.y * W + m.x] && m.awake);
function doAct(a: Act): boolean {
  if (state !== 'play' || r.over) return false;
  const ok = act(r, a);
  if (!ok) { if (r.ev.some((e) => e.k === 'bump')) sound.bump(); if (a.k === 'use') say(r.log.at(-1) ?? ''); hud(); return false; }
  react(r.ev, r, false); hud();
  saved.cur = r.over ? null : { mode, day: runDay, practice, run: { ...r, ev: [] } }; save();
  if (r.ev.some((e) => e.k === 'wake')) tip('mon', `Bhoots are letters (${touch ? 'tap ?' : 'hover one, or press /'} to see which is which). Low on health? Use a sherbet (!) from your bag.`);
  if (r.ev.some((e) => e.k === 'pick' && INV.includes(e.what as never))) tip('item', touch ? 'Your bag is at the bottom. Tap a thing to use it.' : 'Your bag is in the panel: click a thing, or press its number, to use it.');
  if (r.oil <= 150 && r.oil > 0) tip('oil', 'Your diya is burning down. Pick up oil jars (o) and use them before it goes dark: the dark hurts.');
  if (r.seen[r.stairs[1] * W + r.stairs[0]] && r.depth < MAXD) tip('stairs', `> is the way down. Stand on it and press Go down${touch ? '' : ' (or Enter)'}.`);
  if (r.depth === MAXD) tip('bottom', 'The bottom floor. Find the Jal Kalash (*) and pick it up to win. Its guardian is strong: be ready.');
  if (r.over) { endT = 0.01; travel = null; }
  return true;
}
/** sounds and effects for what just happened */
function react(evs: Ev[], run: Run, quiet: boolean) {
  painter.events(evs, run); if (quiet) return;
  let any = false;
  for (const e of evs) {
    any = any || e.k !== 'step';
    if (e.k === 'hit') sound.hit(e.n); else if (e.k === 'miss' || e.k === 'dodge') sound.miss(); else if (e.k === 'hurt') { sound.hurt(e.n); if (touch) navigator.vibrate?.(30); }
    else if (e.k === 'kill') sound.kill(); else if (e.k === 'wake') sound.wake(); else if (e.k === 'blink') sound.blink();
    else if (e.k === 'pick') sound.pick(e.what === 'coins' || e.what === 'kalash' || e.what === 'wpn' || e.what === 'arm');
    else if (e.k === 'use') { if (e.what === 'sherbet' || e.what === 'amrit') sound.drink(); else if (e.what === 'oil') sound.oil(); else sound.mantra(); }
    else if (e.k === 'lvl') sound.lvl(); else if (e.k === 'down') { sound.down(); sound.heat = Math.min(1, r.depth / MAXD); } else if (e.k === 'dark') sound.dark(); else if (e.k === 'poison') sound.poison();
    else if (e.k === 'won') { sound.won(); if (touch) navigator.vibrate?.([40, 60, 120]); } else if (e.k === 'dead') { sound.dead(); if (touch) navigator.vibrate?.([80, 50, 160]); }
  }
  if (!any && evs.some((e) => e.k === 'step')) sound.step();
}

// ----- walking where you tap
function tapCell(x: number, y: number) {
  travel = null; hideTipSoon();
  if (x === r.px && y === r.py) { if (r.map[y * W + x] === STAIRS) doAct({ k: 'down' }); else doAct({ k: 'wait' }); return; }
  const d = cheb(x, y, r.px, r.py);
  if (d === 1) { doAct({ k: 'move', dx: x - r.px, dy: y - r.py }); return; }
  const known = (i: number) => r.seen[i] === 1 && pass(r.map[i]), dist = bfs(r.map, r.px, r.py, known), t = y * W + x;
  if (dist[t] > 0) {
    const path: number[] = []; let c = t;
    while (dist[c] > 0) { path.unshift(c); const cx = c % W, cy = (c / W) | 0; let nx = -1; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const qx = cx + dx, qy = cy + dy; if (nx < 0 && qx >= 0 && qy >= 0 && qx < W && qy < H && dist[qy * W + qx] === dist[c] - 1) nx = qy * W + qx; } if (nx < 0) break; c = nx; }
    travel = { path, t: 0, seen: new Set(visibleMons().map((m) => m.id)) }; walk();
  } else doAct({ k: 'move', dx: Math.sign(x - r.px), dy: Math.sign(y - r.py) });
}
function walk() {
  if (!travel || state !== 'play' || r.over) { travel = null; return; }
  const next = travel.path.shift(); if (next === undefined) { travel = null; return; }
  const nx = next % W, ny = (next / W) | 0;
  if (cheb(nx, ny, r.px, r.py) !== 1 || monAt(r, nx, ny)) { travel = null; return; }
  const hp = r.hp; doAct({ k: 'move', dx: nx - r.px, dy: ny - r.py });
  const fresh = visibleMons().some((m) => !travel!.seen.has(m.id)), adj = r.mons.some((m) => m.awake && cheb(m.x, m.y, r.px, r.py) <= 1);
  if (r.hp < hp || fresh || adj || r.ev.some((e) => e.k === 'pick' || e.k === 'wake' || e.k === 'blink') || !travel.path.length) travel = null;
}
function hideTipSoon() { if (tipT > 2) tipT = 2; }

// ----- buttons
function press(btn: HTMLElement, fn: () => void) {
  let downAt = 0;
  btn.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; e.preventDefault(); e.stopPropagation(); downAt = performance.now(); fn(); });
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() - downAt > 600) fn(); });
}
$('bNew').onclick = () => { sound.start(); sound.click(); if (saved.cur && !saved.cur.run.over && !confirmLose()) return; begin('run', null); };
$('bContinue').onclick = () => { sound.start(); sound.click(); if (saved.cur) begin(saved.cur.mode, saved.cur); };
$('bDaily').onclick = () => { sound.start(); sound.click(); if (saved.cur && !saved.cur.run.over && !confirmLose()) return; begin('daily', null); };
$('bGuide').onclick = () => { sound.start(); sound.click(); help('title'); };
$('hBack').onclick = () => { sound.click(); if (back === 'pause') { state = 'pause'; show('pause'); } else home(); };
$('pResume').onclick = () => resume();
$('pHelp').onclick = () => { sound.click(); help('pause'); };
$('pMenu').onclick = () => { sound.click(); home(); };
$('pQuit').onclick = () => { sound.click(); r.over = 'dead'; r.killer = 'giving up'; r.log.push('You climb back out into the daylight.'); saved.cur = null; finish(); };
$('oNew').onclick = () => { sound.click(); begin(mode === 'daily' ? 'run' : mode, null); };
$('oMenu').onclick = () => { sound.click(); home(); };
for (const id of ['tMusic', 'pMusic']) $(id).onclick = () => { saved.music = !saved.music; sound.start(); sound.setMusic(saved.music); save(); toggles(); };
for (const id of ['tSfx', 'pSfx']) $(id).onclick = () => { saved.sfx = !saved.sfx; sound.start(); sound.setSfx(saved.sfx); save(); toggles(); };
press($('bPause'), () => { sound.click(); pause(); });
press($('bHelp'), () => { sound.click(); pause(); help('pause'); });
press($('bWait'), () => { travel = null; doAct({ k: 'wait' }); });
press($('bDown'), () => { travel = null; doAct({ k: 'down' }); });
/** starting over loses the run in progress: the saved one is replaced */
let armed = 0;
function confirmLose() { if (performance.now() - armed < 4000) return true; armed = performance.now(); const c = saved.cur!; $('cLine').textContent = `tap again to give up this run (floor ${c.run.depth})`; return false; }
function pause() { if (state !== 'play') return; travel = null; state = 'pause'; toggles(); show('pause'); }
function resume() { if (state !== 'pause') return; state = 'play'; show(null); last = performance.now(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else if (sound.ctx) void sound.ctx.resume(); });

// ----- pointer: tap a spot to walk there, swipe for one step, hover to see what something is
let downP: { x: number; y: number; id: number } | null = null;
addEventListener('pointerdown', (e) => { sound.start(); if (state !== 'play' || (e.target as HTMLElement).closest('button, a, .card, #panel, #top')) return; downP = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
addEventListener('pointerup', (e) => {
  const p = downP; downP = null; if (!p || p.id !== e.pointerId || state !== 'play') return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (Math.hypot(dx, dy) > 28) { travel = null; const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], [mx, my] = dirs[(a + 8) % 8]; doAct({ k: 'move', dx: mx, dy: my }); return; }
  const d = dpr(), c = painter.cellAt(e.clientX * d, e.clientY * d); if (c) tapCell(c[0], c[1]);
});
addEventListener('pointercancel', () => { downP = null; });
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const d = dpr(); hover = state === 'play' && !(e.target as HTMLElement).closest('#panel, #top') ? painter.cellAt(e.clientX * d, e.clientY * d) : null; });
function describe(x: number, y: number): string {
  const i = y * W + x; if (!r.seen[i]) return '';
  if (x === r.px && y === r.py) return `you · ♥ ${r.hp}/${r.maxHp}`;
  const m = r.vis[i] ? monAt(r, x, y) : undefined; if (m) { const t = MT[m.t]; return `${t.name}${m.awake ? '' : ' (asleep)'} · ♥ ${m.hp}/${t.hp}`; }
  const it = r.items.find((q) => q.x === x && q.y === y && q.seen); if (it) return INFO[it.k].name + (it.k === 'wpn' ? `: ${WPN[it.v][0]}` : it.k === 'arm' ? `: ${ARM[it.v][0]}` : '');
  const t = r.map[i]; return t === WALL ? 'wall' : t === STAIRS ? 'stairs down' : t === WATER ? 'water' : t === MOSS ? 'moss' : '';
}

// ----- keys
const MOVES: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1], KeyK: [0, -1], KeyJ: [0, 1], KeyH: [-1, 0], KeyL: [1, 0], KeyY: [-1, -1], KeyU: [1, -1], KeyB: [-1, 1], KeyN: [1, 1],
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0], Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};
let lastKey = 0;
addEventListener('keydown', (e) => {
  sound.start();
  if (e.code === 'KeyF') { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); else document.documentElement.requestFullscreen?.().catch(() => {}); return; }
  if (state !== 'play') {
    if ((e.code === 'KeyP' || e.code === 'Escape') && state === 'pause') resume();
    else if (e.code === 'Escape' && state === 'help') $('hBack').click();
    else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { const vis = [...document.querySelectorAll<HTMLButtonElement>('.screen:not([hidden]) button:not(:disabled):not([hidden]), .pop:not([hidden]) button:not(:disabled):not([hidden])')]; if (vis.length) { const i = vis.indexOf(document.activeElement as HTMLButtonElement), d = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1; vis[(i + d + vis.length) % vis.length].focus(); e.preventDefault(); } }
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') { pause(); return; }
  if (e.code === 'Slash' || e.code === 'F1') { e.preventDefault(); pause(); help('pause'); return; }
  if (e.repeat && performance.now() - lastKey < 70) { e.preventDefault(); return; }
  const mv = MOVES[e.code];
  if (mv) { e.preventDefault(); travel = null; lastKey = performance.now(); hideTipSoon(); doAct({ k: 'move', dx: mv[0], dy: mv[1] }); return; }
  if (e.code === 'Space' || e.code === 'Period' && !e.shiftKey || e.code === 'Numpad5') { e.preventDefault(); travel = null; lastKey = performance.now(); doAct({ k: 'wait' }); return; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Period' && e.shiftKey) { e.preventDefault(); travel = null; doAct({ k: 'down' }); return; }
  const dig = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'].indexOf(e.code);
  if (dig >= 0) { travel = null; doAct({ k: 'use', i: dig }); }
});

// ----- the end
function finish() {
  state = 'over'; travel = null; const sc = score(r), won = r.over === 'won';
  saved.runs++; if (won) saved.wins++; const isBest = sc > saved.best; saved.best = Math.max(saved.best, sc); saved.bestDepth = Math.max(saved.bestDepth, r.maxDepth); saved.cur = null;
  let extra = '';
  if (mode === 'daily' && !practice && runDay === dayNumber()) {
    const d = saved.daily, k = dayKey(runDay);
    if (d.last !== k) { d.streak = d.last === dayKey(runDay - 1) ? d.streak + 1 : 1; d.best = Math.max(d.best, d.streak); d.last = k; d.score = sc; }
    extra = ` Daily stepwell: ${d.streak}-day streak (best ${d.best}). A new one opens tomorrow.`;
  }
  save();
  $('oHead').textContent = won ? 'The Jal Kalash is yours!' : r.killer === 'giving up' ? 'Back to the daylight' : 'The stepwell keeps you';
  $('oScore').textContent = String(sc);
  $('oText').textContent = (won ? `You reached the bottom in ${r.turn} turns.` : `Floor ${r.maxDepth}, ${r.turn} turns.`) + (isBest && saved.runs > 1 ? ' A new best!' : ` Best: ${saved.best}.`) + extra;
  const line = (s: string) => `| ${s.padEnd(22).slice(0, 22)} |`;
  $('oTomb').textContent = [' ________________________', line(won ? 'carried the kalash up' : r.killer === 'giving up' ? 'climbed back out' : 'fell to'), line(won ? `on turn ${r.turn}` : r.killer === 'giving up' ? `from floor ${r.depth}` : r.killer), line(`floor ${r.maxDepth} of ${MAXD}`), line(`${r.kills} bhoots banished`), line(`$${r.coins}, level ${r.lvl}`), ' ------------------------'].join('\n');
  $('oNew').textContent = 'New run';
  show('over');
}

// ----- loop
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state === 'play') {
    if (travel && (travel.t += dt) >= 0.075) { travel.t = 0; walk(); }
    if (r.over && endT > 0 && (endT += dt) > (r.over === 'won' ? 1.6 : 1.3) && !painter.busy()) { endT = 0; finish(); }
    if (tipT > 0 && (tipT -= dt) <= 0) hideTip();
  } else if (state === 'title' || state === 'help') {
    if (demo.over) { if ((demoEnd += dt) > 1.5) { demo = newRun((Math.random() * 1e9) | 1); demoEnd = 0; painter.reset(); painter.snap(demo); } }
    else if ((demoT -= dt) <= 0) { demoT = 0.13; const a = botAct(demo); if (!act(demo, a)) act(demo, { k: 'wait' }); painter.events(demo.ev, demo); }
  }
  const run = shown(); painter.update(dt, run);
  const h = state === 'play' && hover ? hover : null;
  painter.draw(run, { hover: h, label: h ? describe(h[0], h[1]) : '', dim: state === 'title' || state === 'help' });
}

(window as unknown as { __game: unknown }).__game = {
  get state() { return state; }, get r() { return r; }, get mode() { return mode; }, get saved() { return saved; }, get travel() { return travel; }, get practice() { return practice; },
  begin, home, save, act: doAct, tap: tapCell, bot: () => botAct(r), finish,
  /** screen position (CSS px) of the middle of map cell (x, y) */
  cell(x: number, y: number) { const d = dpr(), [px, py] = painter.cellCenter(x, y); return [px / d, py / d]; },
  fs() { return painter.fs / dpr(); }, cw() { return painter.cw / dpr(); }, full() { return painter.full; },
  icon(size: number) { const cv = document.createElement('canvas'); cv.width = cv.height = size; paintIcon(cv.getContext('2d')!, size); return cv.toDataURL('image/png'); },
};
// a little flicker in the title: one letter at a time turns into a random glyph and back
const logo = $('logo'), word = (logo.getAttribute('aria-label') ?? logo.textContent ?? '').toUpperCase();
setInterval(() => { if (state !== 'title') return; const k = Math.floor(Math.random() * word.length); if (word[k] === ' ') return; logo.innerHTML = [...word].map((c, i) => (i === k ? `<span class="g">${'#%@&$*?!'[Math.floor(Math.random() * 8)]}</span>` : c)).join(''); setTimeout(() => { logo.textContent = word; }, 140); }, 700);
toggles(); fit(); painter.snap(demo); show('title'); requestAnimationFrame(frame);
