# 186 tests, two schedules

[Interactive traces](https://anlan666.github.io/turnfilm/timing/?lang=en) · [中文时间线](https://anlan666.github.io/turnfilm/timing/?lang=zh) · [测量方法](#测量方法) · [Source revisions](revisions.json)

The slowest-looking job in [round five](https://anlan666.github.io/turnfilm/timing/?lang=en&round=5&pool=4&ms=179) lasted 284 ms. It ran alongside at least one other job the entire time. A 96 ms job accounted for the final 51 ms alone. A long duration is a reason to investigate, but it does not tell you what would happen if you made that job faster.

[![Measured round five with four active suites at the 179 ms mark](../../docs/timing/cover.png)](https://anlan666.github.io/turnfilm/timing/?lang=en&round=5&pool=4&ms=179)

## All runs

Times are in milliseconds. The sum is the arithmetic total of ten process durations. Elapsed time starts before the first spawn and ends when all suites close. Each cell in the last row is a separate median.

| Round | First schedule | Serial elapsed | Pool 4 elapsed | Serial sum | Pool 4 sum |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 1 | Serial | 1065 | 487 | 1064 | 1772 |
| 2 | Pool 4 | 969 | 382 | 969 | 1335 |
| 3 | Serial | 942 | 364 | 942 | 1246 |
| 4 | Pool 4 | 1010 | 391 | 1010 | 1325 |
| 5 | Serial | 927 | 358 | 927 | 1241 |
| 6 | Pool 4 | 987 | 385 | 987 | 1300 |
| 7 | Serial | 955 | 401 | 955 | 1380 |
| 8 | Pool 4 | 931 | 354 | 930 | 1239 |
| 9 | Serial | 925 | 362 | 925 | 1270 |
| **Median** | | **955** | **382** | **955** | **1300** |

Median elapsed time fell by 60%. The median sum rose by 36.1%. Adding overlapping durations counts the same millisecond more than once. It cannot tell us how much CPU time the tests used. The increase in individual durations may reflect contention or scheduling overhead. The experiment does not isolate a cause.

[All first-series results](first.csv) · [Independent repeat on the same machine](repeat.csv)

A second series of nine pairs with fresh warm-ups gave 1,025 ms versus 390 ms median elapsed time, and 1,024 ms versus 1,374 ms median sum. Both series are available separately. Only the first series appears in the interactive trace.

## Check the recordings without running the benchmark

Download two traces for any round on the interactive page. Load both in [Turnfilm](https://anlan666.github.io/turnfilm/?lang=en) or pass them to `node cli.js round-05-p1.jsonl round-05-p4.jsonl` from the repository root. The chart rescales to the selected run. The CSV button exports all eighteen measurements.

[Compact event data](../../docs/timing/runs.js) retains the original order including ties. The generator restores the exact 18 JSONL files. The fixed date is a reference point for relative offsets. The events use the shape of Codex tool calls for interoperability. The times are from actual local test processes. No coding agent was timed. No log files from users were involved.

From this checkout, `node --test test/timing.test.js` checks the digest of the restored files, reconstructs the active processes millisecond by millisecond and checks the medians.

## Reproduce the experiment

Use a clean directory for the ten **v1.0.0** source trees. The current main branch includes this experiment and extra tests. The ten exact revisions are in [revisions.json](revisions.json). With Git and Node.js 24.24.0, run these commands from the current Turnfilm repository root. Review the sources before you run their tests.

```sh
mkdir ../timing-suites &&
for name in turnfilm mask-repeat sse-tape lora-shapecheck pausecut-edl mcp-schemadiff har-postcard subpin locale-stencil rowpair
do
  git clone --quiet --depth 1 --branch v1.0.0 "https://github.com/anlan666/$name.git" "../timing-suites/$name" || break
done
```

Verify each checkout, then review [measure.cjs](measure.cjs) and the test suites. Run the second command only after all ten revisions match.

```sh
node -e 'const run=require("node:child_process").execFileSync; for(const [name,sha] of Object.entries(require("./experiments/ten/revisions.json"))){ const got=run("git",["-C","../timing-suites/"+name,"rev-parse","HEAD"],{encoding:"utf8"}).trim(); if(got!==sha) throw Error(name); console.log(name,got) }'
```

```sh
node experiments/ten/measure.cjs ../timing-suites ../timing-results
node cli.js ../timing-results/round-05-p1.jsonl ../timing-results/round-05-p4.jsonl
```

Use a new output path each time. The script writes 18 JSONL files and `summary.json`. No package installation is needed. SSE Tape tests use an ephemeral loopback port. A test suite may start its own child processes.

The runner invokes `node --test --test-reporter=tap` in each repository and checks the exit status, expected test counts, zero failures and zero skipped tests. It first warms up each schedule once. The nine measured pairs alternate order. The next suite starts as soon as a slot is free. The clock is `performance.now()` rounded to milliseconds, covering process creation, work and close. Parsing reports and checking individual TAP counts occur outside the timed interval.

Results come from one Mac. Background load, cores, caches and process startup costs can all change the timing. Comparisons here describe only this workload. They do not predict model speed, cost or a particular user's results.

## 测量方法

在同一台 Mac 上用 Node.js 24.24.0 跑十个开源项目的 v1.0.0 测试，共 186 项。用同一份项目列表安排两种执行方式，一种顺序执行，另一种同时最多跑四组，有空位就启动下一组。四组只限制顶层测试套件。各套件内部仍可能启动子进程。

每种方式先预热一次。正式测量九轮，每轮都跑两种方式，每轮调换先后顺序。所有记录均通过了 186 项测试。用单调时钟计时，包含进程启动、执行、等待和退出，四舍五入至毫秒。每个指标独立取中位数。

[第 5 轮第 179 毫秒](https://anlan666.github.io/turnfilm/timing/?lang=zh&round=5&pool=4&ms=179)有四组测试同时运行。这一毫秒在总和里算四次，秒表只走了一毫秒。整轮累计 1,241 毫秒，扣掉重复计入的 883 毫秒，实际经过 358 毫秒。其中 307 毫秒有多组任务并行，51 毫秒只有一组任务在跑。

[第一组的完整结果](first.csv)和[第二组复测](repeat.csv)独立列出。复测同样先预热，用时中位数为串行 1,025 毫秒、并行 390 毫秒。各组耗时相加的中位数分别为 1,024 和 1,374 毫秒。交互图使用第一组数据。

记录按兼容的事件格式封装，日期固定，保留实测的相对起止时间。原始任务为本机测试进程，未使用用户的 AI 会话。运行时间包含等待，不能据此推算 CPU 用量、AI 提速幅度或账单。机器负载和缓存也会影响结果。

按上面的步骤准备十份指定版本的源码，检查版本和代码后运行测量脚本。也可以直接在页面下载任一轮的两个 JSONL 文件，一起拖进 Turnfilm。用当前仓库的 `node --test test/timing.test.js` 可校验全部记录。
