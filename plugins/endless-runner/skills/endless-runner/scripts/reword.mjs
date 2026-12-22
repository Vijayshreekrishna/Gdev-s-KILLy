#!/usr/bin/env node
// Applies a table of wording and style changes to a game made from the starter: node reword.mjs <game folder> <table.json>
// The table maps file paths (relative to the game) to [from, to] pairs; every pair must match or the script says so.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const [dir, table] = process.argv.slice(2); const T = JSON.parse(readFileSync(table, 'utf8')); let bad = 0;
for (const [file, pairs] of Object.entries(T)) {
  const p = path.join(dir, file); let s = readFileSync(p, 'utf8');
  for (const [a, b] of pairs) { if (!s.includes(a)) { console.error(`not found in ${file}: ${a.slice(0, 80)}`); bad++; continue; } s = s.split(a).join(b); }
  writeFileSync(p, s);
}
console.log(bad ? `${bad} changes did not match` : 'all changes applied'); process.exitCode = bad ? 1 : 0;
