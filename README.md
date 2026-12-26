# Turnfilm

**Where did the time go on that coding agent run?** Compare two Codex or Claude Code sessions without putting a transcript, command or project path in the report.

[Open the interactive demo](https://anlan666.github.io/turnfilm/) · [中文说明](README.zh-CN.md) · [Example input](examples/run.jsonl) · [MIT](LICENSE)

![Turnfilm timeline of 22 synthetic tool calls with one flagged error](media/timeline.svg)

The sample lasts 150 seconds. Add up every call and you get 194 seconds. Merge the overlapping intervals and tools account for **129 seconds** of wall time. The other 21 seconds may include model work, waiting or a user break.

## Run it locally

Download the [ZIP](https://github.com/anlan666/turnfilm/archive/refs/heads/main.zip), extract it and open `docs/index.html`. No build, network service or API key. Open a **single session** file and choose **Compare +** for a baseline and candidate. Select **Compare SVG** to share six baseline and candidate metrics side by side. Click the run chips to switch, filter errors or sort by duration.

For a local CLI, use Node 20 or newer. No install step.

```sh
git clone https://github.com/anlan666/turnfilm.git
cd turnfilm
node cli.js examples/run.jsonl --svg > timeline.svg
node cli.js examples/run.jsonl > summary.json
cat examples/run.jsonl | node cli.js -
node --test
```

## What gets counted

| Field | Interpretation |
|---|---|
| In tools | Union of intervals from call to matching return. Open calls do not contribute. |
| Overlap | Sum of completed durations minus their union. This is concurrency, not a speed-up estimate. |
| P50 / P95 | Nearest rank, completed calls only. The log retains millisecond values. |
| Flagged | An explicit tool error, failure status or recognized nonzero process-exit line near the start of the output. Returned does not imply success. |
| Tokens | Largest cumulative Codex total, or Claude message usage including cache fields, taking the largest record for each message ID. Missing usage stays unknown. Not billing data. |

Codex `response_item` function and custom calls are joined by `call_id`. Claude `tool_use` and `tool_result` blocks are joined by tool-use ID. Use chronological UTF-8 JSONL with ISO timestamps, one run per file. Unknown event kinds only affect the time span. Unsupported records, missing timestamps and unmatched returns have separate counters. Empty timelines are possible. The browser streams the input, limits individual lines to 32 MiB and retains per-call records. Strip density is rounded to 812 columns.

## Privacy boundary

The same [projection](docs/core.js) powers both views. Tool names collapse to seven fixed categories. Reports contain counts, relative timings, categories and status flags. They exclude free-form fields, absolute dates and identifiers. Timing patterns may still identify a run. Inspect the output before publishing and **never attach real session logs to issues**. For sensitive work, open a reviewed local copy offline.

To contribute, add a minimal synthetic JSONL case and a regression test in [test](test). A useful next case is a new tool-result shape with explicit status and a timestamp.
