#!/usr/bin/env node
// Replaces the icon() function in a game's src/main.ts with the body in a file: node set-icon.mjs <game folder> <icon.js>
// The file holds the drawing statements; `x` is the 2D context, `n` the size, `s = n / 512`, and it must not return.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const [dir, file] = process.argv.slice(2), p = path.join(dir, 'src/main.ts'); let s = readFileSync(p, 'utf8');
const a = s.indexOf('function icon(n: number) {'), b = s.indexOf('\n}\n', a);
if (a < 0 || b < 0) { console.error('icon() not found'); process.exit(1); }
s = s.slice(0, a) + 'function icon(n: number) {\n  const c = document.createElement(\'canvas\'); c.width = c.height = n; const x = c.getContext(\'2d\')!, s = n / 512;\n' + readFileSync(file, 'utf8').trim() + '\n  return c;' + s.slice(b);
writeFileSync(p, s); console.log('icon set');
