'use strict'
const { test } = require('node:test')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const core = require('../docs/core')
const data = require('../docs/timing/runs')
const revisions = require('../experiments/ten/revisions.json')
const runs = data.rows.map((row) => data.decode(row, core))
const median = (limit, metric) => data.median(runs.filter((r) => r.limit === limit).map(metric))

test('18 trace downloads reconstruct the measured JSONL files in capture order', () => {
  const digest = createHash('sha256')
  assert.equal(runs.length, 18)
  for (const { body } of runs) digest.update(body)
  assert.equal(
    digest.digest('hex'),
    '864a6a3e35483e4d99279a45131f8f732e1df1d7e8f41971a76cd868e7cfb23b',
  )
})

test('nine paired schedules alternate order over the same ten suites', () => {
  assert.deepEqual([...data.jobs].sort(), Object.keys(revisions).sort())
  assert.ok(Object.values(revisions).every((s) => /^[0-9a-f]{40}$/.test(s)))
  assert.equal(
    data.tests.reduce((a, b) => a + b),
    186,
  )
  for (let i = 1; i <= 9; i++) {
    const pair = runs.filter((r) => r.round === i)
    assert.deepEqual(
      pair.map((r) => r.limit),
      i % 2 ? [1, 4] : [4, 1],
    )
  }
  for (const { body, stats } of runs) {
    assert.equal(stats.calls, 10)
    assert.equal(stats.open + stats.errors + stats.unmatched + stats.unknownTime + stats.invalid, 0)
    const records = body
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    const ids = records
      .filter((r) => r.payload.type === 'function_call')
      .map((r) => r.payload.call_id)
    assert.deepEqual(
      ids,
      data.jobs.map((_, i) => String(i + 1)),
    )
  }
})

test('each active interval agrees with an independent millisecond count', () => {
  for (const { stats: s, sum, limit } of runs) {
    const hist = Array.from(
      { length: s.elapsed },
      (_, ms) =>
        s.items.filter((item) => item.start <= ms && ms < item.start + item.duration).length,
    )
    assert.equal(Math.max(...hist), limit)
    assert.equal(s.peak, limit)
    assert.equal(hist.filter((n) => n === 1).length, s.serial)
    assert.equal(hist.filter((n) => n > 1).length, s.parallel)
    assert.equal(hist.filter((n) => n === 0).length, s.unattributed)
    assert.equal(
      hist.reduce((a, b) => a + b, 0),
      sum,
    )
    assert.equal(
      hist.reduce((a, b) => a + Math.max(0, b - 1), 0),
      s.overlap,
    )
    assert.equal(sum - s.overlap, s.busy)
  }
})

test('elapsed and added durations are separate medians', () => {
  assert.deepEqual(
    [1, 4].map((n) => median(n, (r) => r.stats.elapsed)),
    [955, 382],
  )
  assert.deepEqual(
    [1, 4].map((n) => median(n, (r) => r.sum)),
    [955, 1300],
  )
  const { stats: s, sum } = runs.find((r) => r.round === 5 && r.limit === 4)
  assert.deepEqual([s.elapsed, sum, s.overlap, s.serial, s.parallel], [358, 1241, 883, 51, 307])
  assert.equal(
    s.items.filter((item) => item.start <= 179 && 179 < item.start + item.duration).length,
    4,
  )
})

test('CSV contains one numeric line per capture, with byte-stable line endings', () => {
  const lines = data.table(runs).trim().split('\r\n')

  const file = (name) =>
    require('node:fs')
      .readFileSync(require.resolve('../experiments/ten/' + name + '.csv'), 'utf8')
      .trim()
      .split(/\r?\n/)
  assert.deepEqual(lines, file('first'))
  const second = file('repeat')
    .slice(1)
    .map((row) => row.split(',').map(Number))
  assert.equal(second.length, 18)
  for (const [
    round,
    pool,
    tests,
    elapsed,
    sum,
    active,
    solo,
    parallel,
    overlap,
    gap,
    peak,
  ] of second) {
    assert.ok(round >= 1 && round <= 9)
    assert.equal(pool, peak)
    assert.equal(tests, 186)
    assert.equal(sum - overlap, active)
    assert.equal(solo + parallel + gap, elapsed)
  }
  const mids = [1, 4].flatMap((n) =>
    [3, 4].map((i) => data.median(second.filter((r) => r[1] === n).map((r) => r[i]))),
  )
  assert.deepEqual(mids, [1025, 1024, 390, 1374])
  assert.equal(lines.length, 19)
  assert.equal(lines[0].split(',').length, 11)
  assert.ok(lines.slice(1).every((row) => /^\d+(,\d+){10}$/.test(row)))
  assert.ok(lines.includes('5,4,186,358,1241,358,51,307,883,0,4'))
})
