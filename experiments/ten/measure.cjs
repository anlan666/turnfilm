/*
  MIT License · anlan666
  node measure.cjs /path/to/source-trees /path/to/new-results-folder
  Review the code in those trees first. This runs their tests with Node.
*/
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { performance } = require('node:perf_hooks')

const names = [
  'turnfilm',
  'mask-repeat',
  'sse-tape',
  'lora-shapecheck',
  'pausecut-edl',
  'mcp-schemadiff',
  'har-postcard',
  'subpin',
  'locale-stencil',
  'rowpair',
]
const counts = [20, 20, 23, 16, 17, 20, 14, 16, 20, 20]
const trials = 9
const epoch = Date.UTC(2000, 0, 1)
const [rootArg, outputArg] = process.argv.slice(2)
if (!rootArg || !outputArg) {
  console.error('Usage: node measure.cjs path/to/source-trees path/to/new-results-directory')
  process.exit(2)
}
const root = path.resolve(rootArg)
const output = path.resolve(outputArg)
for (const name of names) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, name, 'package.json'), 'utf8'))
  assert.equal(pkg.name, '@anlan666/' + name)
  assert.equal(pkg.version, '1.0.0')
}
fs.mkdirSync(output) // Never replace earlier measurements.
const { analyze } = require(path.join(root, 'turnfilm', 'docs', 'core.js'))
const now = () => performance.now()
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const asJSON = (x) => JSON.stringify(x, null, 2) + '\n'
const save = (file, data) => fs.writeFileSync(path.join(output, file), data, { flag: 'wx' })
function checkTap(tap, i) {
  for (const [field, value] of Object.entries({
    tests: counts[i],
    pass: counts[i],
    fail: 0,
    skipped: 0,
    cancelled: 0,
    todo: 0,
  })) {
    assert.equal(
      tap.split(/\r?\n/).filter((line) => line === '# ' + field + ' ' + value).length,
      1,
      names[i] + ' / ' + field,
    )
  }
}
async function suiteRun(limit, round) {
  const events = [],
    checks = [],
    durations = []
  let next = 0
  const start = now()
  const tick = () => Math.round(now() - start)
  function add(t, type, payload) {
    events.push({ timestamp: new Date(epoch + t).toISOString(), type, payload })
  }
  add(0, 'session_meta', {})
  async function worker() {
    while (next < names.length) {
      const i = next++,
        id = String(i + 1),
        name = names[i]
      const begin = tick()
      add(begin, 'response_item', { type: 'function_call', call_id: id, name: 'exec_command' })
      const job = spawn(process.execPath, ['--test', '--test-reporter=tap'], {
        cwd: path.join(root, name),
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 60000,
        env: { ...process.env, NODE_OPTIONS: '', FORCE_COLOR: '0' },
      })
      let text = ''
      job.stdout.setEncoding('utf8')
      job.stdout.on('data', (chunk) => {
        text += chunk
      })
      const status = await new Promise((resolve, reject) => {
        job.on('error', reject)
        job.on('close', resolve)
      })
      const end = tick()
      add(end, 'response_item', {
        type: 'function_call_output',
        call_id: id,
        output: 'Exit code: ' + status,
      })
      assert.equal(status, 0, 'Test process failed in ' + name)
      checks[i] = text
      durations[i] = { name, start: begin, end }
    }
  }
  await Promise.all(Array.from({ length: limit }, worker))
  const elapsed = tick()
  add(elapsed, 'event_msg', { type: 'task_complete' })
  // No paths, commands, host names, current dates or test stdout in captured files.
  // Validate results and compute statistics only after stopping the timer.
  checks.forEach(checkTap)
  const body = events.map((row) => JSON.stringify(row)).join('\n') + '\n'
  const r = analyze(body)
  const sum = durations.reduce((v, e) => v + e.end - e.start, 0)
  assert.equal(r.calls, 10)
  assert.equal(r.open + r.errors + r.invalid + r.unmatched, 0)
  assert.ok(r.peak <= limit)
  assert.equal(r.elapsed, elapsed)
  assert.equal(r.serial + r.parallel + r.unattributed, elapsed)
  assert.equal(r.overlap + r.busy, sum)
  const file = 'round-' + String(round).padStart(2, '0') + '-p' + limit + '.jsonl'
  if (round) save(file, body)
  return {
    file,
    round,
    limit,
    elapsed,
    sum,
    busy: r.busy,
    overlap: r.overlap,
    alone: r.serial,
    parallel: r.parallel,
    unattributed: r.unattributed,
    peak: r.peak,
    pass: counts.reduce((a, b) => a + b),
    jobs: durations,
  }
}
async function main() {
  for (const n of [1, 4]) await suiteRun(n, 0)
  const runs = []
  for (let round = 1; round <= trials; round++) {
    for (const n of round % 2 ? [1, 4] : [4, 1]) {
      const result = await suiteRun(n, round)
      runs.push(result)
      console.log(result.file, result.pass, 'pass,', result.elapsed, 'ms,', result.sum, 'ms added')
    }
  }
  const data = {
    node: process.version,
    unit: 'ms',
    trials,
    excludedWarmups: 2,
    counts,
    jobs: names,
    elapsedMedians: [1, 4].map((n) =>
      median(runs.filter((r) => r.limit === n).map((r) => r.elapsed)),
    ),
    runs,
  }
  save('summary.json', asJSON(data))
  console.log('Median elapsed (1 / 4 slots):', data.elapsedMedians)
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
