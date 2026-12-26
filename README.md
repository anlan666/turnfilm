# Turnfilm

**Where did the time go on that coding agent run?** Compare two Codex or Claude Code sessions without putting a transcript, command or project path in the report.

[Open the interactive demo](https://anlan666.github.io/turnfilm/) · [中文说明](README.zh-CN.md) · [Example input](examples/run.jsonl) · [MIT](LICENSE)

**[Try a measured trace](https://anlan666.github.io/turnfilm/timing/?lang=en&round=5&pool=4&ms=179)** · Ten test suites finished in 358 ms. Their durations added up to 1,241 ms. Scrub the timeline, download any of nine pairs or [repeat the experiment](experiments/ten). Timings are from local Node.js processes.

![Turnfilm timeline of 22 synthetic tool calls with one flagged error](media/timeline.svg)

The sample lasts 150 seconds. Add up every call and you get 194 seconds. Merge the overlapping intervals and tools account for **129 seconds** of wall time. Of those, **72 seconds** have a single active call and **57 seconds** have two or more. The other 21 seconds may include model work, waiting or a user break.

## See where two runs differ

Drop [run.jsonl](examples/run.jsonl) and [candidate.jsonl](examples/candidate.jsonl) together, or open the demo. B finishes 42 seconds earlier. **Swap A/B** changes the baseline. Under **Call log**, sort by **Most solo time** to find calls that ran without another completed tool call alongside them. This helps pick a place to investigate. It cannot predict the speedup from removing a call.

![Two synthetic sessions compared on elapsed time, tool activity, tail latency, errors and reported tokens](media/compare.svg)

**Timeline PNG** and **Compare PNG** produce double-resolution images in the browser. Use the SVG versions for a scalable copy. All four reports use the same restricted fields.

## Run it locally

Download the [ZIP](https://github.com/anlan666/turnfilm/archive/refs/heads/main.zip), extract it and open `docs/index.html`. No build, network service or API key. Use one session per file. Open one file, then choose **Compare +** for a second run. The first file is A when opening two together. The run chips switch between reports.

For a local CLI, use Node 20 or newer. No install step.

```sh
git clone https://github.com/anlan666/turnfilm.git
cd turnfilm
node cli.js examples/run.jsonl --svg > timeline.svg
node cli.js examples/run.jsonl > summary.json
node cli.js examples/run.jsonl examples/candidate.jsonl --svg > compare.svg
node cli.js examples/run.jsonl examples/candidate.jsonl > comparison.json
cat examples/run.jsonl | node cli.js -
node --test
```

## What gets counted

| Field | Interpretation |
|---|---|
| In tools | Union of intervals from call to matching return. Open calls do not contribute. |
| Solo | Time during which a specific completed call ran alone. All calls’ solo times sum to the one-call band. |
| Concurrent | Time when at least two completed calls were active. Each millisecond counts once. |
| Overlap | Sum of completed durations minus their union. A second with three callers adds two seconds of overlap and one second of concurrent time. |
| Peak | Maximum simultaneous positive-duration completed calls. Endpoints are half-open. |
| Longest gap | Longest stretch with no completed tool call, including the beginning and end of the recording. |
| P50 / P95 | Nearest rank, completed calls only. The log retains millisecond values. |
| Flagged | An explicit tool error, failure status or recognized nonzero process-exit line near the start of the output. Returned does not imply success. |
| Tokens | Largest cumulative Codex total, or Claude message usage including cache fields, taking the largest record for each message ID. Missing usage stays unknown. Not billing data. |

Codex `response_item` function and custom calls are joined by `call_id`. Claude `tool_use` and `tool_result` blocks are joined by tool-use ID. Use chronological UTF-8 JSONL with ISO timestamps, one run per file. Unknown event kinds only affect the time span. Malformed records, missing timestamps and unmatched returns have separate counters. Empty timelines are possible. The browser streams the input. Both readers limit each line to 33,554,432 UTF-16 code units and retain per-call records. Two-file CLI output contains `baseline`, `candidate` and `delta` (B minus A), with times in milliseconds. An unknown metric stays null. Strip density is rounded to 812 columns.

## Privacy boundary

The same [projection](docs/core.js) powers both views. Tool names collapse to seven fixed categories. Reports contain counts, relative timings, categories and status flags. They exclude free-form fields, absolute dates and identifiers. Timing patterns may still identify a run. Inspect the output before publishing and **never attach real session logs to issues**. For sensitive work, open a reviewed local copy offline.

To contribute, add a minimal synthetic JSONL case and a regression test in [test](test). A useful next case is a new tool-result shape with explicit status and a timestamp.

<!-- portable -->

## Carry a single HTML file

Open the demo in [English](https://anlan666.github.io/turnfilm/?lang=en) or [简体中文](https://anlan666.github.io/turnfilm/?lang=zh). Switch languages from the header. With Node.js 20+ you can also turn a reviewed checkout into one self-contained file. Keep it on a USB drive or use it on a machine without internet access.

```sh
node scripts/standalone.js > turnfilm.html
node --test
```

Open `turnfilm.html` in a modern desktop browser. Each script, the stylesheet, the icon and the MIT license are included. The builder reads the checked-in files only. It has no access to a browser session. Documentation links still need a network connection.

<!-- related -->

## Related tools

Use [SSE Tape](https://github.com/anlan666/sse-tape) to reproduce a stream interruption in an AI client. [Browse all ten demos](https://anlan666.github.io/anlan3422/).
