// Makes the app icons (a glowing @ in a lit corridor) and the cover picture (a run a few floors down, with the title in
// glowing letters beside it).
// Usage: node tools/icons.mjs [--url http://localhost:4205/]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
// the words on the cover picture (colours come from the look)
const COVER = { title: ['AKSHAR', 'GUFA'], line: 'A ROGUELIKE IN LETTERS', small: 'ten floors down · one diya · bhoots made of letters' };
const A = process.argv.slice(2), url = A.includes('--url') ? A[A.indexOf('--url') + 1] : 'http://localhost:4205/';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(url); await p.waitForFunction('window.__game');
for (const size of [192, 512]) { const png = await p.evaluate((S) => window.__game.icon(S), size); writeFileSync(`public/icon-${size}.png`, Buffer.from(png.split(',')[1], 'base64')); }
// a run that has got a few floors down, with bhoots awake in the light
await p.evaluate(async () => {
  const G = window.__game; G.saved.seen.push('move', 'mon', 'item', 'oil', 'stairs', 'bottom');
  for (let seed = 11; seed < 400; seed++) {
    G.begin('run', null);
    for (let k = 0; k < 4000 && !G.r.over; k++) {
      if (!G.act(G.bot())) G.act({ k: 'wait' });
      const v = G.r.mons.filter((m) => G.r.vis[m.y * 40 + m.x] && m.awake).length;
      if (G.r.depth >= 4 && v >= 2 && G.r.hp > G.r.maxHp * 0.5) { G.r.oil = 360; G.act({ k: "wait" }); return; }
    }
  }
});
await p.waitForTimeout(2600); // let the effects of the played turns fade
await p.addStyleTag({ content: '#top,#panel{visibility:hidden!important} #cov{position:fixed;right:40px;top:150px;z-index:9;width:420px;text-align:center;font-family:var(--mono);background:color-mix(in srgb,var(--bg) 90%,transparent);border:1px solid color-mix(in srgb,var(--glow) 60%,transparent);border-radius:6px;padding:28px 18px 22px;box-shadow:0 0 50px color-mix(in srgb,var(--glow) 18%,transparent)} #cov:before{content:"";position:absolute;inset:7px;border:2px dashed color-mix(in srgb,var(--glow) 35%,transparent);border-radius:3px} #cov b{display:block;font:800 60px/1 var(--mono);letter-spacing:.06em;color:var(--glow);text-shadow:0 0 22px color-mix(in srgb,var(--glow) 70%,transparent),0 0 2px var(--hero)} #cov b span{color:var(--pop);text-shadow:0 0 14px color-mix(in srgb,var(--pop) 80%,transparent)} #cov small{display:block;margin-top:16px;font-size:13px;letter-spacing:.28em;color:var(--hint)} #cov i{display:block;margin-top:10px;font-style:normal;font-size:12px;color:var(--soft)}' });
await p.evaluate((c) => { document.body.insertAdjacentHTML('beforeend', `<div id="cov"><b>${c.title[0]}<br><span>${c.title[1]}</span></b><small>${c.line}</small><i>${c.small}</i></div>`); }, COVER);
await p.waitForTimeout(200);
await p.screenshot({ path: 'public/cover.jpg', type: 'jpeg', quality: 88 });
await b.close(); console.log('icons and cover written');
