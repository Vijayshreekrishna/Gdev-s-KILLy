---
name: session-cost-report
description: Work out how many API requests, tokens and dollars a piece of work in a Claude Code session used, by reading the session transcript, and report it in plain words. Use this whenever the user asks what something cost ("how much API did that take?", "count the requests", "what did this game cost to build?"), wants costs tracked per task, or has asked earlier in the session to be told the cost after each job.
---

# Session cost report

Claude Code saves every session as a JSON-lines transcript under `~/.claude/projects/<folder-slug>/<session-id>.jsonl`.
Each assistant reply has a `usage` block (input, cache writes, cache reads, output tokens). Adding these up for the
replies since the user's request gives an exact count, far better than a guess.

## Count it

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/session-cost-report/scripts/cost.mjs --since "a few words from the user's request" [--until "words from a later request"] [--prices 4,5,8,0.2,20]
```

- Run it from the project folder (it finds the newest transcript for that folder), or pass `--session <file>`.
- `--since` starts at the most recent user message containing those words. Pick words unique to that message;
  add `--first` to use the earliest match instead.
- `--until` stops before a later message, so you can price one finished job.
- `--prices` are dollars per million tokens: input, 5-minute cache write, 1-hour cache write, cache read, output.
  The defaults were Claude Opus 5.5 list prices in Nov 2026. Look up the current prices for the model in use and pass them.
- `--json` prints machine-readable totals.

The script keeps only the last streamed copy of each reply (they share a message id), so requests aren't double counted.

## Report it

Give one short line the user can act on, with the number of requests and the dollar total, and say the price basis:

> **API use:** 23 requests, about **$5.85** at list prices.

If the report is made before the final reply is written, add an estimate for that reply (usually one more request
and a few cents to a few tens of cents). Mention when large parts of the cost came from re-sending long files or
long test runs, and suggest cheaper options next time when that is true.

Notes:

- Cache reads dominate long sessions: every request re-reads the conversation. Long sessions cost more per step.
- Work done by subagents is in their own transcripts (`subagents/` beside the session file); include them if asked
  for the full cost.
- Subscription plans may not bill per token; then the dollar figure is what the same usage would cost at list
  prices, and the report should say so.
