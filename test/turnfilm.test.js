const test = require('node:test')
const assert = require('node:assert/strict')
const { analyze, svg, format, fromFile } = require('..')
function record(t, payload, type = 'response_item') {
  return JSON.stringify({ type, payload, timestamp: new Date(t).toISOString() })
}
const call = (i, t, name = 'exec_command') => record(t, { type: 'function_call', call_id: i, name })
const done = (i, t, output = '') => record(t, { type: 'function_call_output', call_id: i, output })
const run = (...lines) => analyze(lines.join('\n'))
test('union of nested, crossing and disjoint calls', () => {
  const r = run(
    call('1', 0),
    call('2', 5),
    call('3', 6),
    done('3', 7),
    done('1', 10),
    done('2', 15),
    call('4', 22),
    done('4', 25),
  )
  assert.equal(r.busy, 18)
  assert.equal(r.overlap, 6)
  assert.equal(r.unattributed, 7)
  assert.equal(r.p95, 10)
})
test('unknown free-form fields never enter reports', () => {
  const r = run(
    call('SECRET', 2000, '/SECRET/other'),
    done('SECRET', 2100, 'SECRET'),
    record(3500, { content: 'SECRET' }),
  )
  for (const out of [JSON.stringify(r), svg(r)]) assert.doesNotMatch(out, /SECRET|1970/)
  assert.equal(r.items[0].category, 'Other')
})
test('malformed, untimed and orphaned rows are counted', () => {
  const r = run('{', '{}', done('orphan', 50), call('x', 70))
  assert.deepEqual([r.invalid, r.unknownTime, r.unmatched, r.open, r.tokens], [1, 1, 1, 1, null])
  assert.equal(r.p50, null)
})
test('emits a flag on a nonzero process exit', () => {
  assert.equal(run(call('1', 0), done('1', 15, 'Process exited with code 3\nout')).errors, 1)
})
test('Claude content blocks and duplicate message usage', () => {
  const msg = (type, t, content, usage) =>
    JSON.stringify({ timestamp: new Date(t), type, message: { id: 'x', content, usage } })
  const u = { input_tokens: 10, output_tokens: 8, cache_read_input_tokens: 7 }
  const r = run(
    msg('assistant', 10, [{ type: 'tool_use', name: 'Bash', id: 'A' }], u),
    msg('assistant', 11, [], u),
    msg('user', 20, [{ type: 'tool_result', tool_use_id: 'A', is_error: true }]),
  )
  assert.deepEqual([r.calls, r.busy, r.errors, r.tokens], [1, 10, 1, 25])
})
test('cumulative snapshots are not summed', () => {
  const usage = (n) =>
    record(
      1,
      { type: 'token_count', info: { total_token_usage: { total_tokens: n } } },
      'event_msg',
    )
  assert.equal(run(usage(50), usage(42), usage(60)).tokens, 60)
})
test('browser streams have the same summary including an unterminated line', async () => {
  const lines = call('a', 0) + '\r\n' + done('a', 8)
  assert.deepEqual(await fromFile(new Blob([lines])), analyze(lines))
})
test('no events', () => assert.throws(() => run('invalid'), /timestamped/))
test('presentation', () => {
  assert.equal(format(60600), '1m 0s')
  assert.match(svg(run(call('1', 0))), /Shell/)
})
test('union invariant across randomized runs', () => {
  for (let n = 0; n < 65; n++) {
    const lines = [],
      times = new Set()
    for (let j = 0; j < 18; j++) {
      const t = (j * 97 + n * 23) % 83,
        d = (j * 19 + n * 45) % 17
      for (let k = t; k < t + d; k++) times.add(k)
      lines.push(call(String(j), t), done(String(j), t + d))
    }
    assert.equal(run(...lines).busy, times.size)
  }
})
test('comparison suppresses identity and handles zero percent denominator', () => {
  const a = run(call('secret', 1))
  const b = run(call('secret', 1), done('secret', 21))
  const s = require('..').compareSvg(a, b)
  assert.doesNotMatch(s, /secret|Infinity|NaN/)
  assert.match(s, /n\/a/)
})
