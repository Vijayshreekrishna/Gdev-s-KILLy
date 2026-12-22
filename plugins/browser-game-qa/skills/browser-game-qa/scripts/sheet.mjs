// node sheet.mjs out.jpg cols width img...
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [o, cols, w, ...im] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true }), p = await b.newPage({ viewport: { width: +cols * +w, height: 400 } });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:0;font:14px sans-serif">${im.map((f) => `<img style="width:100%" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}">`).join('')}</body>`);
await p.waitForTimeout(500); await p.screenshot({ path: o, fullPage: true, type: 'jpeg', quality: 82 }); await b.close();
