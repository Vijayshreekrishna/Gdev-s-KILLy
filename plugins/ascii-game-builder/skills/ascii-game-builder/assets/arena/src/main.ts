/**
 * Akshar Toofan: screens, controls and the loop. The rules live in sim.ts, the drawing in draw.ts.
 * Controls: PC click where to dash, or arrows / WASD (two keys together for diagonals), Space dashes toward the cursor
 * again; phone swipe in any direction, or tap a spot. A first game teaches one idea at a time; one-off tips explain
 * each new letter the first time it comes. A robot plays behind the menus.
 */
import './style.css';
import { A, DT, INFO, MODS, bot, dailyMod, dailySeed, dayKey, dayNumber, newRun, step, type Cmd, type Ev, type FK, type Mod, type Mode, type Run } from './sim.ts';
import { COLOR, Painter, paintIcon } from './draw.ts';
import { Sound } from './audio.ts';
import { C, applyLook } from './paint.ts';

applyLook();

const $ = (id: string) => document.getElementById(id)!;
const KEY = 'akshar-toofan';
const saved = { best: 0, bestWave: 0, bestChain: 0, games: 0, lesson: false, music: true, sfx: true, seen: [] as string[], daily: { last: '', streak: 0, best: 0, score: 0 } };
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(saved, s); saved.daily = { last: '', streak: 0, best: 0, score: 0, ...s.daily }; if (!Array.isArray(saved.seen)) saved.seen = []; } catch { /* fresh start */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private mode */ } };

const touchDev = matchMedia('(pointer: coarse)').matches; if (touchDev) document.body.classList.add('touch');
const isTouch = () => document.body.classList.contains('touch');
const painter = new Painter($('view') as HTMLCanvasElement), sound = new Sound(); sound.music = saved.music; sound.sfx = saved.sfx;
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* no vibration */ } };

type State = 'title' | 'help' | 'play' | 'pause' | 'over';
let state: State = 'title', helpFrom: State = 'title', shownAt = 0;
let r: Run = newRun(77), demo = bot(0.9, 77), driver: ((r: Run) => Cmd) | null = null;
let mode: Mode = 'run', counted = false, acc = 0, stop = 0, overT = 0, pending: { dx: number; dy: number } | null = null, tipT = 0;

const LESSON: [string, string][] = [
  ['Swipe in any direction, or tap a spot, to <b>dash</b>. You only move by dashing.', '<b>Click</b> where you want to dash, or press an <b>arrow key</b> / WASD. You only move by dashing.'],
  ['Dash straight <b>through</b> the o to break it.', 'Dash straight <b>through</b> the o to break it.'],
  ['One dash breaks <b>everything on its line</b>, and every break gives the dash back (the » at the top). Break all three in one go.', 'One dash breaks <b>everything on its line</b>, and every break gives the dash back (the » at the top). Break all three in one go.'],
  ['Now they move. Touching a letter when you are <b>not dashing</b> costs a heart ♥. Break them!', 'Now they move. Touching a letter when you are <b>not dashing</b> costs a heart ♥. Break them!'],
  ['That is all! The storm begins. Keep breaking letters to grow the <b>chain</b>: every 4 adds to the multiplier.', 'That is all! The storm begins. Keep breaking letters to grow the <b>chain</b>: every 4 adds to the multiplier.'],
];
const FIRST: Partial<Record<FK | 'boss', string>> = {
  x: '<b>x</b> aims along a dotted line, then charges. Step aside, or dash through it.',
  '%': '<b>%</b> is a bomb: break it and it blows up every letter around it.',
  y: '<b>y</b> keeps away and shoots pellets •. Dash through them, or stay out of line.',
  S: '<b>S</b> splits into two quick little s when it breaks.',
  H: '<b>H</b> is armoured: the first hit stops your dash and dazes it, the second breaks it.',
  boss: 'A <b>word</b>! Break every letter of it for a big bonus.',
};

// ----- screens
function show(s: State) {
  state = s; shownAt = performance.now();
  for (const id of ['title', 'help', 'pause', 'over']) $(id).hidden = id !== s;
  $('hud').hidden = s === 'title' || s === 'help';
  const f = { title: 'bPlay', help: 'hBack', pause: 'pResume', over: 'oAgain' }[s as string]; if (f) ($(f) as HTMLButtonElement).focus({ preventScroll: true });
  if (s !== 'play') pending = null;
  sound.pause(s === 'pause');
  layout();
}
function tip(html: string, secs = 0) { const t = $('tip'); t.hidden = !html; t.innerHTML = html; tipT = secs; }
function labels() {
  const m = (on: boolean, a: string) => `${a} ${on ? 'on' : 'off'}`;
  for (const id of ['tMusic', 'pMusic']) $(id).textContent = m(saved.music, 'Music'); for (const id of ['tSfx', 'pSfx']) $(id).textContent = m(saved.sfx, 'Sounds');
  $('bestLine').textContent = saved.best ? `best ${saved.best} · wave ${saved.bestWave} · chain ${saved.bestChain}` : saved.lesson ? 'endless waves' : 'starts with a short lesson';
  const day = dayNumber(), d = saved.daily, done = d.last === dayKey(day), mod = MODS[dailyMod(day) as Exclude<Mod, ''>].split(':')[0];
  $('dLine').textContent = !saved.lesson ? 'opens after your first game' : done ? `done ✓ ${d.score} · ${d.streak}-day streak · practice` : `today: ${mod.toLowerCase()}${d.streak && d.last === dayKey(day - 1) ? ` · ${d.streak}-day streak` : ' · one try'}`;
  $('tKeys').textContent = isTouch() ? 'swipe or tap to dash' : 'click or arrows / WASD to dash · Space dashes again · P pause · F full screen';
  $('keys').textContent = 'click or arrows / WASD: dash · Space: dash toward the cursor · P pause · ? help';
}
function helpPage() {
  $('how').innerHTML = `<p>You are the <b>@</b>, and you move only by <b>dashing</b>: ${isTouch() ? 'swipe in any direction, or tap a spot' : 'click where to go, or press arrows / WASD (two together for diagonals); Space dashes toward the cursor'}. You have three dashes (») that refill over time.</p>
    <p>A dash breaks <b>every letter on its line</b>, and each break gives a dash back, so a good line chains into the next. While dashing you are safe; touching a letter when you are not costs a heart.</p>
    <p>Breaks in a row make a <b>chain</b>: every 4 adds to the multiplier (up to x8). Three or more in one dash is a bonus. A chain ends if you are hit or wait too long. Every fifth wave brings a word snake.</p>
    <p><b>Daily storm:</b> the same storm for everyone each day, with a twist. One try counts toward your streak; after that it is practice.</p>`;
  const rows = (Object.keys(INFO) as Exclude<FK, 'p'>[]).map((k) => `<div class="lg"><b style="color:${COLOR[k]}">${k === 'B' ? 'W' : k}</b><span><em>${INFO[k].name}</em>: ${INFO[k].text} · ${INFO[k].pts}</span></div>`);
  rows.push(`<div class="lg"><b style="color:${COLOR.p}">•</b><span><em>pellet</em>: hurts on touch, breaks under a dash</span></div>`, `<div class="lg"><b style="color:${C.pink}">♥</b><span><em>heart</em>: one back (after even waves)</span></div>`, `<div class="lg"><b style="color:${C.gold}">$</b><span><em>coin</em>: 100 points</span></div>`);
  $('legend').innerHTML = rows.join('');
}
function help(from: State) { if (state === 'play') from = 'pause'; helpFrom = from; helpPage(); show('help'); }

// ----- starting and ending
function begin(m: Mode) {
  const lesson = !saved.lesson, day = dayNumber();
  mode = lesson ? 'run' : m; counted = false;
  let seed = (Date.now() % 1e6) + 1, mod: Mod = '';
  if (mode === 'daily') {
    const k = dayKey(day), d = saved.daily; seed = dailySeed(day); mod = dailyMod(day); counted = d.last !== k;
    if (counted) { d.streak = d.last === dayKey(day - 1) ? d.streak + 1 : 1; d.best = Math.max(d.best, d.streak); d.last = k; d.score = 0; save(); }
  }
  r = newRun(seed, lesson ? 'lesson' : mode, mod); painter.clearFx(); acc = 0; overT = 0; pending = null; stop = 0; tip('');
  show('play'); sound.start(); sound.heat = 0;
  const ev = r.ev; r.ev = []; for (const e of ev) hear(e);
  if (mode === 'daily') tip(`<b>Daily storm</b> · ${MODS[mod as Exclude<Mod, ''>]}${counted ? '' : ' · practice'}`, 4);
  if (isTouch()) document.documentElement.requestFullscreen?.().catch(() => {});
}
function gameOver() {
  saved.games++; const rec = r.score > saved.best;
  saved.best = Math.max(saved.best, r.score); saved.bestWave = Math.max(saved.bestWave, r.wave); saved.bestChain = Math.max(saved.bestChain, r.bestCombo);
  let text = '';
  if (mode === 'daily') { if (counted) { saved.daily.score = r.score; text = `Daily storm: ${saved.daily.streak}-day streak (best ${saved.daily.best}). A new storm opens tomorrow.`; } else text = 'Practice: this one did not count. A new storm opens tomorrow.'; }
  save();
  const li = (k: string, v: string | number) => `<li>${k} <b>${v}</b></li>`, s = Math.floor(r.t);
  $('oScore').textContent = String(r.score);
  $('oStats').innerHTML = li('Wave', r.wave) + li('Best chain', r.bestCombo) + li('Letters broken', r.kills) + li('Time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`) + (rec ? '<li class="new">New best!</li>' : '');
  $('oText').textContent = text; $('oText').hidden = !text;
  show('over'); labels();
}
function home() { r = newRun((Date.now() % 1e5) + 3); demo = bot(0.9, r.seed); painter.clearFx(); tip(''); labels(); show('title'); }

// ----- what the game did
function hear(e: Ev) {
  painter.hear(e, r);
  if (state !== 'play') return;
  switch (e.k) {
    case 'dash': sound.dash(); break;
    case 'kill': sound.kill(e.c ?? 0); buzz(10); break;
    case 'refund': sound.refund(); break;
    case 'pellet': sound.pellet(); break;
    case 'multi': sound.multi(e.n ?? 3); stop = 0.07; buzz(30); break;
    case 'boom': sound.boom(); stop = Math.max(stop, 0.05); buzz(40); break;
    case 'hurt': sound.hurt(); buzz([60, 40, 90]); break;
    case 'armor': sound.armor(); buzz(20); break;
    case 'shoot': sound.shoot(); break;
    case 'spawn': sound.spawn(); if (e.s && FIRST[e.s as FK] && !saved.seen.includes(e.s)) { saved.seen.push(e.s); save(); tip(FIRST[e.s as FK]!, 6); } break;
    case 'pick': sound.pick(e.ch === '+'); break;
    case 'wave': sound.wave(false); sound.heat = Math.min(1, (e.n ?? 1) / 14); break;
    case 'boss': sound.wave(true); if (!saved.seen.includes('boss')) { saved.seen.push('boss'); save(); tip(FIRST.boss!, 6); } break;
    case 'clear': sound.clear(); break;
    case 'spell': sound.spell(); buzz([30, 30, 60]); break;
    case 'over': sound.over(); buzz(200); break;
    case 'lesson': {
      const n = e.n ?? 0; if (n > 0) sound.lesson();
      tip(LESSON[n][isTouch() ? 0 : 1], n === 4 ? 6 : 0);
      if (n === 4) { saved.lesson = true; save(); labels(); }
      break;
    }
  }
}

// ----- the loop
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
  if (state === 'play') {
    if (stop > 0) stop -= dt;
    else if (!r.over) {
      acc += dt;
      while (acc >= DT && !r.over) { acc -= DT; const cmd: Cmd = driver ? driver(r) : {}; if (pending) { cmd.dash = pending; pending = null; } step(r, cmd); const ev = r.ev; r.ev = []; for (const e of ev) hear(e); }
    }
    if (r.over && (overT += dt) > 1.3) gameOver();
    if (tipT > 0 && (tipT -= dt) <= 0) tip('');
  } else if (state === 'title' || state === 'help') {
    acc += dt;
    while (acc >= DT) { acc -= DT; step(r, demo(r)); const ev = r.ev; r.ev = []; for (const e of ev) painter.hear(e, r); if (r.over || r.t > 200) { r = newRun((Date.now() % 1e5) + 3); demo = bot(0.9, r.seed); } }
  }
  painter.dim = state !== 'play'; painter.frame(r, state === 'pause' ? 0 : dt);
  if (state === 'play' || state === 'pause' || state === 'over') hud();
  requestAnimationFrame(frame);
}
let hudKey = '';
function hud() {
  const p = r.p, key = `${r.score}|${r.wave}|${p.hp}|${p.charges}|${Math.round((p.regenT / p.regen) * 20)}|${r.phase}`; if (key === hudKey) return; hudKey = key;
  $('hPts').textContent = String(r.score);
  $('hBest').textContent = mode === 'daily' ? `daily${counted ? '' : ' · practice'}` : saved.best ? `best ${saved.best}` : '';
  $('hWave').innerHTML = r.phase === 'lesson' ? '<small>lesson</small>' : `<small>wave</small> <b>${Math.max(1, r.wave)}</b>`;
  $('hHp').innerHTML = '♥'.repeat(Math.max(0, p.hp)) + `<i>${'♥'.repeat(Math.max(0, p.maxHp - p.hp))}</i>`; $('hHp').classList.toggle('low', p.hp === 1 && p.maxHp > 1);
  $('hDash').innerHTML = '»'.repeat(p.charges) + `<i>${'»'.repeat(p.max - p.charges)}</i><span class="re" style="width:${p.charges < p.max ? Math.round((p.regenT / p.regen) * 100) : 0}%"></span>`;
}
function layout() {
  const wideShort = matchMedia('(min-aspect-ratio: 3/2) and (max-height: 620px)').matches;
  if (wideShort) painter.resize(6, 6, 158, 208); else painter.resize(56, isTouch() ? 80 : 58);
}

// ----- input
function dashToward(x: number, y: number) { if (state !== 'play' || r.over) return; const dx = x - r.p.x, dy = y - r.p.y; if (Math.hypot(dx, dy) > 0.3) pending = { dx, dy }; }
function dashDir(dx: number, dy: number) { if (state !== 'play' || r.over || (!dx && !dy)) return; pending = { dx, dy }; }
const cv = $('view');
let drag: { id: number; x: number; y: number; ax: number; ay: number; t: number; swiped: boolean; dx: number; dy: number } | null = null;
cv.addEventListener('pointerdown', (e) => {
  sound.start();
  if (e.pointerType === 'mouse') { if (e.button !== 0) return; const w = painter.toWorld(e.clientX, e.clientY); dashToward(w.x, w.y); return; }
  if (!isTouch()) { document.body.classList.add('touch'); labels(); layout(); }
  painter.aim = null; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, t: performance.now(), swiped: false, dx: 0, dy: 0 };
  try { cv.setPointerCapture(e.pointerId); } catch { /* fine */ }
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { painter.aim = state === 'play' ? painter.toWorld(e.clientX, e.clientY) : null; return; }
  if (!drag || e.pointerId !== drag.id) return;
  // a swipe dashes as soon as it is long enough; turning while still touching (a zigzag) dashes again the new way
  const dx = e.clientX - drag.ax, dy = e.clientY - drag.ay, l = Math.hypot(dx, dy), need = Math.max(20, painter.u * 1.4);
  if (!drag.swiped ? l >= need : l >= need * 1.5 && (dx * drag.dx + dy * drag.dy) / (l * Math.hypot(drag.dx, drag.dy)) < 0.75) { dashDir(dx, dy); drag.swiped = true; drag.dx = dx; drag.dy = dy; drag.ax = e.clientX; drag.ay = e.clientY; }
  else if (drag.swiped && l > need * 4) { drag.ax = e.clientX - dx * 0.5; drag.ay = e.clientY - dy * 0.5; } // a long straight stroke stays one dash
});
const lift = (e: PointerEvent) => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
  if (e.type === 'pointerup' && !d.swiped && performance.now() - d.t < 350 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14) { const w = painter.toWorld(e.clientX, e.clientY); dashToward(w.x, w.y); }
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
const held = new Set<string>(), chord = new Set<string>(); let keyTimer = 0;
const DIR: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
function keyDash() { keyTimer = 0; let x = 0, y = 0; for (const k of new Set([...held, ...chord])) { const d = DIR[k]; if (d) { x += d[0]; y += d[1]; } } chord.clear(); dashDir(x, y); }
addEventListener('keydown', (e) => {
  if (state === 'play' && DIR[e.code]) {
    e.preventDefault(); if (e.repeat) return; held.add(e.code); chord.add(e.code); painter.aim = null;
    // wait a moment for a second key, so two keys pressed together make a diagonal
    if (!keyTimer) keyTimer = window.setTimeout(keyDash, 45); return;
  }
  if (e.repeat) return;
  if (state === 'play' && e.code === 'Space') { e.preventDefault(); if (painter.aim) dashToward(painter.aim.x, painter.aim.y); else dashDir(r.p.lx, r.p.ly); return; }
  if (e.code === 'KeyF' && !isTouch()) { if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') show('pause'); else if (state === 'pause') show('play'); else if (state === 'help') $('hBack').click(); else if (state === 'over' && e.code === 'Escape') home(); }
  if ((e.key === '?' || e.code === 'Slash' || e.code === 'KeyH') && (state === 'play' || state === 'title')) help(state);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
const on = (id: string, fn: () => void) => $(id).addEventListener('click', (e) => { if (e.detail === 0 && performance.now() - shownAt < 450) return; sound.start(); sound.click(); fn(); });
on('bPlay', () => begin('run')); on('bDaily', () => begin('daily')); on('bGuide', () => help('title')); on('hBack', () => show(helpFrom));
on('bPause', () => { if (state === 'play') show('pause'); }); on('bHelp', () => help('play'));
on('pResume', () => show('play')); on('pHelp', () => help('pause')); on('pRestart', () => begin(mode)); on('pMenu', home);
on('oAgain', () => begin(mode)); on('oMenu', home);
const music = () => { saved.music = !saved.music; sound.setMusic(saved.music); save(); labels(); }, sfx = () => { saved.sfx = !saved.sfx; sound.setSfx(saved.sfx); save(); labels(); };
on('tMusic', music); on('pMusic', music); on('tSfx', sfx); on('pSfx', sfx);
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') show('pause'); });
addEventListener('resize', layout);

// the title flickers: one letter at a time turns into a random glyph
const logo = $('logo'), base = logo.innerHTML;
setInterval(() => { if (state !== 'title') return; let n = -1; const k = Math.floor(Math.random() * 12); logo.innerHTML = base.replace(/[A-Z]/g, (c) => (++n === k ? `<span class="j">${'#%@&$*?!/|'[Math.floor(Math.random() * 10)]}</span>` : c)); setTimeout(() => { logo.innerHTML = base; }, 120); }, 700);

labels(); layout(); show('title'); requestAnimationFrame(frame);
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
Object.assign(window, { __game: { get state() { return state; }, get r() { return r; }, saved, begin, home, bot, painter, A, set driver(f: ((r: Run) => Cmd) | null) { driver = f; }, icon: (n: number) => paintIcon(n).toDataURL('image/png') } });
