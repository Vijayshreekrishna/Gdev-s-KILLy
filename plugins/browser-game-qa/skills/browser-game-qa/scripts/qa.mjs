#!/usr/bin/env node
// Plays a web game in a real browser on a desktop and six phone/tablet sizes and reports layout and input problems.
// Works with games that follow the pixi-game-builder screens: #title #map #pause #info #win, .lvl buttons, #play, #mapBack,
// #bPause/#resume, #bInfo/#iClose, and a dev hook window.<hook> with { state, busy, saved, icon? }.
//
// Usage: node qa.mjs --dir <game folder> [--hook __game] [--out <screenshot dir>] [--sizes 360x640,844x390] [--icons] [--cover] [--browser msedge|chrome]
//        node qa.mjs --url http://localhost:5173/ ...
// Needs playwright-core (npm i -D playwright-core in the game folder or the folder you run from) and Edge or Chrome installed.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf(n); return i >= 0 ? A[i + 1] : d; }, has = (n) => A.includes(n);
const dir = opt('--dir'), hook = opt('--hook', '__game'), out = path.resolve(opt('--out', 'qa-shots')), port = Number(opt('--port', '5399'));
const sizes = (opt('--sizes', '360x640,390x844,667x375,844x390,932x430,820x1180')).split(',').map((s) => s.split('x').map(Number));
let pw; for (const base of [process.cwd(), dir && path.resolve(dir), path.dirname(fileURLToPath(import.meta.url))].filter(Boolean)) { try { const m = await import(pathToFileURL(createRequire(path.join(base, 'x.js')).resolve('playwright-core')).href); pw = m.chromium ? m : m.default; break; } catch { /* try next */ } }
if (!pw) { console.error('playwright-core not found. Run: npm i -D playwright-core'); process.exit(1); }
mkdirSync(out, { recursive: true });
const server = dir ? spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { cwd: path.resolve(dir), stdio: 'ignore' }) : null;
const url = opt('--url', `http://127.0.0.1:${port}/`), problems = [], errors = [];
try {
  if (server) await new Promise((r) => setTimeout(r, 6000));
  let browser; for (const channel of [opt('--browser'), 'msedge', 'chrome'].filter(Boolean)) { try { browser = await pw.chromium.launch({ channel, headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--mute-audio', '--ignore-gpu-blocklist'] }); break; } catch { /* next */ } }
  if (!browser) browser = await pw.chromium.launch({ headless: true });
  const H = `window.${hook}`;
  const open = async (W, Ht, touch) => { const c = await browser.newContext({ viewport: { width: W, height: Ht }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 }), p = await c.newPage(); p.on('pageerror', (e) => errors.push(`${W}x${Ht}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error') errors.push(`${W}x${Ht}: ${m.text().slice(0, 160)}`); }); await p.goto(url); await p.waitForFunction(H, null, { timeout: 60000 }); await p.waitForTimeout(700); return { c, p }; };
  const visible = (p) => p.evaluate(() => ['title', 'map', 'pause', 'info', 'win'].concat([...document.querySelectorAll('.pop')].map((e) => e.id)).filter((id, i, a) => a.indexOf(id) === i && document.getElementById(id) && !document.getElementById(id).hidden));
  const fits = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return 'missing'; const a = e.getBoundingClientRect(), scroller = e.closest('.screen'); const bad = []; if (a.left < -1 || a.right > innerWidth + 1) bad.push('off screen sideways'); if (!scroller && (a.top < -1 || a.bottom > innerHeight + 1)) bad.push('off screen vertically'); if (e.scrollWidth > e.clientWidth + 1) bad.push('content wider than its box'); if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page scrolls sideways'); return bad.join(', '); }, sel);
  const hudOverlap = (p) => p.evaluate(() => { const els = [...document.querySelectorAll('#hud > *')].filter((e) => !e.hidden && !['call', 'tasks', 'keys', 'tip'].includes(e.id) && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0); const r = els.map((e) => [e.id || e.className, e.getBoundingClientRect()]), o = []; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i][1], b = r[j][1]; if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) o.push(`${r[i][0]} / ${r[j][0]}`); } return o; });
  // what a player has to read: visible text sizes and word count (canvas text is not seen). data-qa-big marks numbers meant to be big.
  const reading = (p) => p.evaluate(() => {
    const big = new Set(), small = new Set(); let words = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent.trim(), e = n.parentElement; if (!t || !e || e.closest('[hidden], script, style, noscript, [aria-hidden="true"]')) continue;
      const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width < 1 || r.height < 1 || s.visibility === 'hidden' || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      let o = 1; for (let a = e; a; a = a.parentElement) o *= Number(getComputedStyle(a).opacity); if (o < 0.2) continue;
      const px = parseFloat(s.fontSize), name = `"${t.slice(0, 18)}" ${Math.round(px)}px`;
      if (/[\p{L}\p{N}]/u.test(t)) words += t.split(/\s+/).length;
      if (px > 20.5 && /[\p{L}\p{N}]/u.test(t) && e.closest('#hud') && !e.closest('[data-qa-big]')) big.add(name);
      if (px < 10.5 && /\p{L}/u.test(t)) small.add(name);
    }
    return { big: [...big], small: [...small], words };
  });
  const idle = (p) => p.waitForFunction(`!${H}.busy`, null, { timeout: 10000 }).catch(() => {});
  const run = async (label, W, Ht, touch) => {
    const { c, p } = await open(W, Ht, touch), bad = (m) => problems.push(`${label}: ${m}`), shot = (n) => p.screenshot({ path: path.join(out, `${label}-${n}.jpg`), type: 'jpeg', quality: 72 });
    const press = async (sel) => { if (touch) await p.tap(sel); else await p.click(sel); await idle(p); await p.waitForTimeout(450); };
    let f = await fits(p, '#title .card, #title > *'); if (f) bad(`title: ${f}`); await shot('title');
    if (touch) { const t = await reading(p); if (t.small.length) bad(`title: text under 11px is hard to read on a phone: ${t.small.slice(0, 4).join(', ')}`); if (t.words > 80) bad(`title: ${t.words} words on screen; keep the title short and move rules to the info card`); }
    await p.evaluate(`${H}.saved && (${H}.saved.lessons = [1,1,1,1,1,1,1,1])`);
    if (!touch) { await p.keyboard.press('Enter'); await idle(p); await p.waitForTimeout(450); } else await press('#play');
    // games with a level list go title -> map; endless games go straight to play
    const hasMap = !!(await p.$('#map')), after = await p.evaluate(`${H}.state`);
    if (hasMap && after !== 'map') bad(`Play did not open the level list (state ${after})`);
    if (!hasMap && after !== 'play') bad(`Play did not start the game (state ${after})`);
    if (hasMap) { f = await fits(p, '#map .card, #map > *'); if (f) bad(`level list: ${f}`); await shot('map'); }
    const v1 = await visible(p); if (hasMap && v1.length !== 1) bad(`more than one screen visible on the level list: ${v1}`); if (!hasMap && v1.length) bad(`a menu is still showing during play: ${v1}`);
    if (touch) { const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && !b.closest('[hidden]') && (r.height < 36 || r.width < 36); }).map((b) => `${b.id || b.className || b.textContent.trim().slice(0, 12)} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`)); if (small.length) bad(`buttons too small to tap (under 36px): ${[...new Set(small)].slice(0, 6).join(', ')}`); }
    if (hasMap) {
      await press('#mapBack'); const v2 = await visible(p); if (v2.join() !== 'title') bad(`Back from the level list shows "${v2}" instead of the title`);
      if (!(await visible(p)).includes('map')) await press('#play'); const lvl = p.locator('.lvl:not([disabled])').first(); if (touch) await lvl.tap(); else await lvl.click(); await idle(p); await p.waitForTimeout(500);
      if ((await p.evaluate(`${H}.state`)) !== 'play') bad('first level did not start');
    }
    const o = await hudOverlap(p); if (o.length) bad(`HUD items overlap: ${o.join(', ')}`); await shot('play');
    if (touch) { await p.waitForTimeout(1500); const t = await reading(p); if (t.big.length) bad(`HUD text over 20px (aim for 11-16px; mark meant-to-be-big numbers data-qa-big): ${t.big.slice(0, 4).join(', ')}`); if (t.small.length) bad(`text under 11px during play: ${t.small.slice(0, 4).join(', ')}`); if (t.words > 30) bad(`${t.words} words on screen during play; show, don't tell (icons, short labels)`); if (label === '390x844') console.log(`  reading during play: ${t.words} words, largest HUD text ${t.big[0] ?? 'ok'}`); }
    for (const [open, close, id] of [['#bPause', '#resume', 'pause'], ['#bInfo', '#iClose', 'info']]) { if (!(await p.$(open))) continue; await press(open); f = await fits(p, `#${id}`); if (f) bad(`${id} card: ${f}`); const v = await visible(p); if (v.length !== 1) bad(`${id} shows together with ${v}`); if (touch && (await p.evaluate(() => [...document.querySelectorAll('.pad, .pad *')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden' && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e; })))) bad(`touch pads can still be pressed while the ${id} card is open`); await press(close); }
    console.log(`${label.padEnd(16)} ${problems.filter((x) => x.startsWith(label + ':')).length ? 'PROBLEMS' : 'ok'}${touch ? `   full screen ${await p.evaluate('!!document.fullscreenElement')}` : ''}`);
    if (has('--icons') && label === 'desktop') { const ok = await p.evaluate(`typeof ${H}.icon === 'function'`); if (ok && dir) for (const n of [192, 512]) writeFileSync(path.join(path.resolve(dir), 'public', `icon-${n}.png`), Buffer.from((await p.evaluate((k) => window[k[0]].icon(k[1]).toDataURL('image/png'), [hook, n])).split(',')[1], 'base64')); console.log(!ok ? 'no icon() on the hook, icons skipped' : dir ? 'icons written to public/' : 'icons skipped: pass --dir <game folder> to save them'); }
    await c.close();
  };
  const safe = async (label, ...a) => { try { await run(label, ...a); } catch (e) { problems.push(`${label}: the check could not continue (${String(e.message).split(/\r?\n/)[0]})`); console.log(`${label.padEnd(16)} STOPPED`); } };
  await safe('desktop', 1280, 720, false);
  for (const [W, Ht] of sizes) await safe(`${W}x${Ht}`, W, Ht, true);
  if (has('--cover') && !dir) console.log('cover skipped: pass --dir <game folder> to save it');
  if (has('--cover') && dir) { const { c, p } = await open(800, 450, false); await p.addStyleTag({ content: '#hud, #wipe, .screen, .pop { visibility: hidden !important; }' }); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(path.resolve(dir), 'public', 'cover.jpg'), type: 'jpeg', quality: 86 }); await c.close(); console.log('cover written to public/cover.jpg'); }
  await browser.close();
} finally { server?.kill(); }
console.log(`\n${problems.length ? `${problems.length} problem(s):\n- ${problems.join('\n- ')}` : 'No layout or screen problems found.'}`);
console.log(`Console errors: ${errors.length ? `\n- ${[...new Set(errors)].slice(0, 10).join('\n- ')}` : 'none'}`);
console.log(`Screenshots: ${out}`);
process.exitCode = problems.length || errors.length ? 1 : 0;
