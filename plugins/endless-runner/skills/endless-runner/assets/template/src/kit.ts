/** Small helpers every screen uses: saving, phone extras, menus by keyboard, stars. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export function store<T extends object>(key: string, base: T) {
  let data: T = base; try { data = { ...base, ...JSON.parse(localStorage.getItem(key) ?? '{}') }; } catch { /* storage blocked */ }
  return { data, save: () => { try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* storage blocked, play on */ } } };
}
export const isTouch = () => document.body.classList.contains('touch');
let lock: { release: () => Promise<void> } | null = null;
export function awake(on: boolean) { const n = (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock; if (!on) { void lock?.release().catch(() => {}); lock = null; } else if (n && !lock) n.request('screen').then((l) => { lock = l; }).catch(() => {}); }
export const forget = () => { lock = null; };
export const buzz = (ms: number | number[]) => { if (isTouch() && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); };
export async function full(landscape = false) {
  if (!isTouch()) return; awake(true);
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* not allowed */ }
  if (landscape) try { await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape'); } catch { /* fine */ }
}
export function fullKey() { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => {}); }
/** Arrow keys in menus: go to the nearest button that way. */
export function move(code: string, click: () => void) {
  const box = [...document.querySelectorAll<HTMLElement>('.screen, .pop')].find((e) => !e.hidden); if (!box) return;
  const all = [...box.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled && !b.hidden && b.offsetParent), cur = all.find((b) => b === document.activeElement); if (!cur) { all[0]?.focus(); return; }
  const c = (b: HTMLElement) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(cur), dx = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0, dy = code === 'ArrowUp' ? -1 : code === 'ArrowDown' ? 1 : 0;
  let best: HTMLElement | null = null, d = 1e9; for (const b of all) { if (b === cur) continue; const [bx, by] = c(b), f = (bx - x) * dx + (by - y) * dy, s = Math.abs((bx - x) * dy) + Math.abs((by - y) * dx); if (f > 8 && f + s * 2.2 < d) { d = f + s * 2.2; best = b; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); click(); }
}
export const stars = (n: number) => { const f = document.createDocumentFragment(); for (let i = 0; i < 3; i++) { const e = document.createElement(i < n ? 'b' : 'span'); e.textContent = '★'; f.append(e); } return f; };
export function keycaps(el: HTMLElement, list: [string[], string][]) { el.replaceChildren(...list.map(([ks, t]) => { const s = document.createElement('span'); for (const c of ks) { const k = document.createElement('kbd'); k.textContent = c; s.append(k); } s.append(t); return s; })); }
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
/** A level picker: rows of worlds, each with a practice button and its levels (up to 5 per row). */
export function levelMap(box: HTMLElement, worlds: { name: string; blurb: string }[], per: number, info: (i: number) => { tag: string; name: string; sub: string; open: boolean; stars: number; next: boolean }, play: (i: number) => void, practice: (w: number) => void) {
  box.replaceChildren(...worlds.map((wd, w) => {
    const s = el('section', 'world'), h = el('h3', '', wd.name), sm = el('small', '', wd.blurb), pr = el('button', 'prac', 'Practice'), g = el('div', 'levels'); g.style.setProperty('--per', String(Math.min(per, 5))); pr.type = 'button'; pr.setAttribute('aria-label', `Practice: ${wd.name}`); pr.addEventListener('click', () => practice(w)); h.append(sm, pr);
    for (let i = w * per; i < w * per + per; i++) { const d = info(i), b = el('button', `lvl${d.next ? ' next' : ''}`), st = el('i'); b.type = 'button'; b.disabled = !d.open; st.append(stars(d.stars)); b.append(...(d.tag ? [el('em', '', d.tag)] : []), el('strong', '', d.name), el('span', '', d.sub), st); b.setAttribute('aria-label', `${d.name}${d.open ? '' : ', locked'}`); b.addEventListener('click', () => play(i)); g.append(b); }
    s.append(h, g); return s;
  }));
}
