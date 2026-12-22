// Makes the app icons (an @ in a storm of letters inside an ASCII frame) and the cover picture (a robot game a few
// waves in, mid-chain, with the title in glowing letters beside it).
// Usage: node tools/icons.mjs [--url http://localhost:4207/]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
// the words on the cover picture (colours come from the look)
const COVER = { title: ['AKSHAR', 'TOOFAN'], line: 'A STORM OF LETTERS', small: 'you move only by dashing · every break gives it back' };
const A = process.argv.slice(2), url = A.includes('--url') ? A[A.indexOf('--url') + 1] : 'http://localhost:4207/';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(url); await p.waitForFunction('window.__game && window.__game.state === "title"');
for (const size of [192, 512]) { const png = await p.evaluate((S) => window.__game.icon(S), size); writeFileSync(`public/icon-${size}.png`, Buffer.from(png.split(',')[1], 'base64')); }
// a game a few waves in, with plenty of letters about and a chain going
await p.evaluate(() => { const G = window.__game; G.saved.lesson = true; G.saved.seen = ['x', '%', 'y', 'S', 'H', 'boss']; G.begin('run'); G.driver = G.bot(0.9, 6); });
await p.waitForFunction('(() => { const r = window.__game.r; return r.wave >= 6 && r.foes.filter((f) => f.born <= 0).length >= 7 && r.combo >= 4; })()', null, { timeout: 120000 }).catch(() => {});
await p.evaluate(() => { window.__game.driver = null; });
await p.addStyleTag({ content: '#hud{visibility:hidden!important} #cov{position:fixed;left:22px;top:160px;z-index:9;width:305px;text-align:center;font-family:var(--mono);background:color-mix(in srgb,var(--bg) 90%,transparent);border:1px solid color-mix(in srgb,var(--glow) 60%,transparent);border-radius:6px;padding:28px 18px 22px;box-shadow:0 0 50px color-mix(in srgb,var(--glow) 18%,transparent)} #cov:before{content:"";position:absolute;inset:7px;border:2px dashed color-mix(in srgb,var(--glow) 35%,transparent);border-radius:3px} #cov b{display:block;font:800 46px/1 var(--mono);letter-spacing:.06em;color:var(--glow);text-shadow:0 0 22px color-mix(in srgb,var(--glow) 70%,transparent),0 0 2px var(--hero)} #cov b span{color:var(--pop);text-shadow:0 0 14px color-mix(in srgb,var(--pop) 80%,transparent)} #cov small{display:block;margin-top:16px;font-size:13px;letter-spacing:.28em;color:var(--hint)} #cov i{display:block;margin-top:10px;font-style:normal;font-size:12px;color:var(--soft)}' });
await p.evaluate((c) => { document.body.insertAdjacentHTML('beforeend', `<div id="cov"><b>${c.title[0]}<br><span>${c.title[1]}</span></b><small>${c.line}</small><i>${c.small}</i></div>`); }, COVER);
await p.waitForTimeout(120);
await p.screenshot({ path: 'public/cover.jpg', type: 'jpeg', quality: 88 });
await b.close(); console.log('icons and cover written');
