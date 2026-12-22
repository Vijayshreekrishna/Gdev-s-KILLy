#!/usr/bin/env node
// Counts API requests, tokens and cost in a Claude Code session transcript.
// Usage: node cost.mjs [--session <file.jsonl>] [--project <working dir>] [--since "<words from the user message where counting starts>"]
//                      [--until "<words from a later user message>"] [--prices in,write5m,write1h,read,out] [--json]
// With no --session it uses the newest transcript for the project (default: the current directory).
// --since counts from the most recent user message containing the words (add --first for the earliest).
// Prices are US dollars per million tokens: input, cache write 5 min, cache write 1 hour, cache read, output.
// Default 4,5,8,0.2,20 was the list price used for Claude Opus 5.5 in Nov 2026. Check the current price list and pass --prices.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf(n); return i >= 0 ? A[i + 1] : d; };
const project = path.resolve(opt('--project', process.cwd())), since = opt('--since'), until = opt('--until');
const [pIn, pW5, pW1, pRead, pOut] = opt('--prices', '4,5,8,0.2,20').split(',').map(Number);
let file = opt('--session');
if (!file) {
  const slug = project.replace(/[:\\/._ ]/g, '-'), base = path.join(os.homedir(), '.claude', 'projects'), dirs = existsSync(base) ? readdirSync(base) : [];
  const dir = dirs.find((d) => d.toLowerCase() === slug.toLowerCase()) ?? dirs.find((d) => d.toLowerCase().endsWith(path.basename(project).toLowerCase()));
  if (!dir) { console.error(`No transcripts found for ${project} under ${base}. Pass --session <file.jsonl>.`); process.exit(1); }
  const files = readdirSync(path.join(base, dir)).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(base, dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  file = files[0];
}
const text = (m) => (typeof m?.content === 'string' ? m.content : (m?.content ?? []).map((c) => c.text ?? '').join(' '));
const recs = readFileSync(file, 'utf8').split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const isUser = (d, w) => d.type === 'user' && !d.isMeta && !d.isCompactSummary && text(d.message).includes(w);
let start = 0;
if (since) { const hits = recs.flatMap((d, i) => (isUser(d, since) ? [i] : [])); start = hits.length ? (A.includes('--first') ? hits[0] : hits[hits.length - 1]) : -1; }
const on = start >= 0; let stop = false, tools = 0; const seen = new Map();
for (const [i, d] of recs.entries()) {
  if (!on || i < start) continue;
  if (until && i > start && isUser(d, until)) stop = true;
  if (stop || d.type !== 'assistant' || !d.message?.usage) continue;
  const m = d.message, u = m.usage; for (const b of m.content ?? []) if (b.type === 'tool_use') tools++;
  const prev = seen.get(m.id); if (!prev || (u.output_tokens ?? 0) >= (prev.output_tokens ?? 0)) seen.set(m.id, u); // streamed copies of one reply: keep the last
}
if (since && !on) { console.error(`Could not find a user message containing "${since}".`); process.exit(1); }
const s = { input: 0, write5m: 0, write1h: 0, read: 0, output: 0 };
for (const u of seen.values()) { s.input += u.input_tokens ?? 0; s.read += u.cache_read_input_tokens ?? 0; s.output += u.output_tokens ?? 0; const c = u.cache_creation ?? {}; const w1 = c.ephemeral_1h_input_tokens ?? 0, w5 = c.ephemeral_5m_input_tokens ?? ((u.cache_creation_input_tokens ?? 0) - w1); s.write1h += w1; s.write5m += Math.max(0, w5); }
const cost = { input: (s.input * pIn) / 1e6, write5m: (s.write5m * pW5) / 1e6, write1h: (s.write1h * pW1) / 1e6, read: (s.read * pRead) / 1e6, output: (s.output * pOut) / 1e6 };
const total = Object.values(cost).reduce((a, b) => a + b, 0);
if (A.includes('--json')) console.log(JSON.stringify({ file, requests: seen.size, toolCalls: tools, tokens: s, cost, total }, null, 2));
else {
  console.log(`Transcript: ${file}`);
  console.log(`Requests: ${seen.size}   Tool calls: ${tools}`);
  for (const k of Object.keys(s)) console.log(`  ${k.padEnd(8)} ${String(s[k]).padStart(11)} tokens   $${cost[k].toFixed(2)}`);
  console.log(`Total: $${total.toFixed(2)} (at ${pIn}/${pW5}/${pW1}/${pRead}/${pOut} $ per million tokens)`);
}
