const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const path = require('node:path')
const { analyze, fromFile } = require('..')
const record = (at, payload) =>
  JSON.stringify({ type: 'response_item', timestamp: new Date(at).toISOString(), payload })
function fromRanges(ranges, end) {
  const lines = [record(0, {}), record(end, {})]
  for (const [i, [a, b]] of ranges.entries()) {
    lines.push(record(a, { type: 'function_call', name: 'Bash', call_id: String(i) }))
    if (b !== null) lines.push(record(b, { type: 'function_call_output', call_id: String(i) }))
  }
  return analyze(lines.join('\n'))
}
test('a triple overlap occupies one interval and contributes two extra durations', () => {
  const r = fromRanges(
    [
      [1, 11],
      [3, 7],
      [3, 7],
    ],
    13,
  )
  assert.deepEqual([r.serial, r.parallel, r.peak, r.unattributed, r.overlap], [6, 4, 3, 3, 8])
  assert.deepEqual(
    r.items.map((c) => c.solo),
    [6, 0, 0],
  )
  assert.equal(r.counts.Shell.solo, 6)
  assert.deepEqual(r.longestGap, { start: 11, duration: 2 })
})
test('adjacent calls do not overlap and open or instant calls do not block a gap', () => {
  const r = fromRanges(
    [
      [1, 5],
      [5, 11],
      [13, 13],
      [14, null],
    ],
    20,
  )
  assert.deepEqual([r.peak, r.parallel, r.serial], [1, 0, 10])
  assert.deepEqual(
    r.items.map((c) => c.solo),
    [4, 6, 0, null],
  )
  assert.deepEqual(r.longestGap, { start: 11, duration: 9 })
})
test('empty session, all gaps and no positive duration', () => {
  const r = fromRanges([], 43)
  assert.deepEqual([r.peak, r.serial, r.parallel, r.unattributed], [0, 0, 0, 43])
  assert.deepEqual(r.longestGap, { start: 0, duration: 43 })
  assert.equal(fromRanges([], 0).longestGap.duration, 0)
})
test('compare the sweep with an independent time-by-time count on 320 varied schedules', () => {
  let seed = 42
  const int = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((n * seed) / 0x100000000)
  }
  for (let i = 0; i < 320; i++) {
    const spans = Array.from({ length: int(23) }, () => {
      const a = int(64)
      return [a, int(9) ? a + int(65 - a) : null]
    })
    spans.sort(([a], [b]) => a - b)
    const r = fromRanges(spans, 64),
      solo = spans.map(([, b]) => (b === null ? null : 0))
    let peak = 0,
      parallel = 0,
      serial = 0,
      idle = 0,
      max = 0,
      streak = 0
    for (let t = 0; t < 64; t++) {
      const active = spans
        .map(([a, b], i) => (a <= t && b !== null && t < b ? i : -1))
        .filter((i) => i >= 0)
      peak = Math.max(peak, active.length)
      if (!active.length) {
        idle++
        streak++
        max = Math.max(max, streak)
      } else {
        streak = 0
        if (active.length > 1) parallel++
        else {
          serial++
          solo[active[0]]++
        }
      }
    }
    assert.deepEqual(
      [r.peak, r.parallel, r.serial, r.unattributed, r.longestGap.duration],
      [peak, parallel, serial, idle, max],
    )
    assert.equal(r.busy, r.serial + r.parallel)
    assert.deepEqual(
      r.items.map((c) => c.solo),
      solo,
    )
  }
})
const cli = (...args) =>
  spawnSync(process.execPath, ['cli.js', ...args], {
    encoding: 'utf8',
    cwd: path.resolve(__dirname, '..'),
  })
test('compare two example files and omit names in the printable output', () => {
  const files = ['examples/run.jsonl', 'examples/candidate.jsonl']
  const result = cli(...files)
  assert.equal(result.status, 0, result.stderr)
  const data = JSON.parse(result.stdout)
  assert.equal(data.delta.elapsed, -42000)
  assert.equal(data.delta.calls, -4)
  assert.equal(data.delta.errors, -1)
  assert.equal(data.baseline.parallel, 57000)
  const svg = cli('--svg', ...files)
  assert.match(svg.stdout, /-28% elapsed/)
  assert.doesNotMatch(svg.stdout, /examples|run.jsonl|exec_command|apply_patch/)
})
test('reject two stdin streams and a missing file', () => {
  assert.equal(cli('-', '-').status, 2)
  assert.equal(cli('examples/no-such-file').status, 2)
})
test('invalid UTF-8 is reported instead of replacing data during a browser read', async () => {
  await assert.rejects(
    fromFile(new Blob([record(1, {}), '\n', new Uint8Array([0xff])])),
    /utf-8|encoded data/i,
  )
})
