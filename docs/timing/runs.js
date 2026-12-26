'use strict'
// Millisecond offsets measured with measure.cjs. The epoch is deliberately fixed.
// Each row starts with [round, pool size, elapsed ms]. Pairs follow in capture
// order. A positive job ID starts a process. Its negative ID closes that process.
const TimingRuns = (() => {
  const jobs = [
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
  const tests = [20, 20, 23, 16, 17, 20, 14, 16, 20, 20]
  // prettier-ignore
  const rows = [
    [1, 1, 1065, 0, 1, 230, -1, 231, 2, 303, -2, 303, 3, 426, -3, 426, 4, 504, -4, 504, 5, 620, -5, 620, 6, 698, -6, 698, 7, 797, -7, 797, 8, 884, -8, 884, 9, 959, -9, 959, 10, 1065, -10],
    [1, 4, 487, 0, 1, 1, 2, 1, 3, 1, 4, 141, -4, 141, 5, 150, -2, 150, 6, 225, -3, 225, 7, 266, -6, 266, 8, 303, -5, 303, 9, 381, -7, 381, 10, 413, -1, 434, -8, 441, -9, 487, -10],
    [2, 4, 382, 0, 1, 0, 2, 1, 3, 1, 4, 134, -4, 134, 5, 139, -2, 139, 6, 188, -3, 188, 7, 233, -6, 233, 8, 243, -5, 243, 9, 284, -7, 284, 10, 301, -1, 321, -8, 333, -9, 382, -10],
    [2, 1, 969, 0, 1, 203, -1, 203, 2, 273, -2, 273, 3, 395, -3, 395, 4, 474, -4, 474, 5, 566, -5, 566, 6, 658, -6, 658, 7, 733, -7, 733, 8, 805, -8, 805, 9, 878, -9, 878, 10, 969, -10],
    [3, 1, 942, 0, 1, 206, -1, 206, 2, 278, -2, 278, 3, 399, -3, 399, 4, 476, -4, 476, 5, 563, -5, 563, 6, 636, -6, 636, 7, 707, -7, 707, 8, 777, -8, 777, 9, 851, -9, 851, 10, 942, -10],
    [3, 4, 364, 0, 1, 1, 2, 1, 3, 1, 4, 107, -4, 107, 5, 112, -2, 112, 6, 166, -3, 166, 7, 203, -6, 203, 8, 212, -5, 212, 9, 257, -7, 257, 10, 280, -1, 297, -8, 308, -9, 364, -10],
    [4, 4, 391, 0, 1, 1, 2, 1, 3, 2, 4, 105, -2, 105, 5, 122, -4, 122, 6, 177, -3, 177, 7, 223, -5, 223, 8, 224, -6, 224, 9, 279, -7, 279, 10, 294, -1, 321, -8, 323, -9, 391, -10],
    [4, 1, 1010, 0, 1, 218, -1, 218, 2, 294, -2, 294, 3, 414, -3, 414, 4, 490, -4, 490, 5, 583, -5, 583, 6, 670, -6, 670, 7, 758, -7, 758, 8, 842, -8, 842, 9, 917, -9, 917, 10, 1010, -10],
    [5, 1, 927, 0, 1, 202, -1, 202, 2, 271, -2, 271, 3, 390, -3, 390, 4, 466, -4, 466, 5, 548, -5, 548, 6, 620, -6, 620, 7, 693, -7, 693, 8, 766, -8, 766, 9, 837, -9, 837, 10, 927, -10],
    [5, 4, 358, 0, 1, 0, 2, 1, 3, 1, 4, 107, -2, 107, 5, 109, -4, 109, 6, 171, -3, 171, 7, 209, -6, 209, 8, 221, -5, 221, 9, 262, -7, 262, 10, 284, -1, 294, -8, 307, -9, 358, -10],
    [6, 4, 385, 0, 1, 1, 2, 1, 3, 1, 4, 103, -4, 103, 5, 105, -2, 105, 6, 158, -3, 158, 7, 195, -6, 195, 8, 207, -5, 207, 9, 256, -7, 256, 10, 290, -1, 309, -8, 319, -9, 385, -10],
    [6, 1, 987, 0, 1, 211, -1, 211, 2, 282, -2, 282, 3, 411, -3, 411, 4, 498, -4, 498, 5, 587, -5, 587, 6, 665, -6, 665, 7, 743, -7, 743, 8, 818, -8, 818, 9, 895, -9, 895, 10, 987, -10],
    [7, 1, 955, 0, 1, 211, -1, 211, 2, 282, -2, 282, 3, 403, -3, 403, 4, 478, -4, 478, 5, 562, -5, 562, 6, 636, -6, 636, 7, 711, -7, 711, 8, 783, -8, 783, 9, 860, -9, 860, 10, 955, -10],
    [7, 4, 401, 0, 1, 0, 2, 1, 3, 2, 4, 128, -2, 128, 5, 129, -4, 129, 6, 203, -3, 203, 7, 232, -6, 232, 8, 250, -5, 250, 9, 302, -7, 302, 10, 318, -1, 324, -8, 340, -9, 401, -10],
    [8, 4, 354, 0, 1, 1, 2, 1, 3, 1, 4, 110, -2, 110, 5, 116, -4, 116, 6, 165, -3, 165, 7, 214, -6, 214, 8, 218, -5, 218, 9, 255, -7, 255, 10, 281, -1, 302, -8, 305, -9, 354, -10],
    [8, 1, 931, 0, 1, 203, -1, 203, 2, 274, -2, 274, 3, 393, -3, 393, 4, 467, -4, 468, 5, 551, -5, 551, 6, 623, -6, 623, 7, 694, -7, 694, 8, 768, -8, 768, 9, 839, -9, 839, 10, 931, -10],
    [9, 1, 925, 0, 1, 204, -1, 204, 2, 272, -2, 272, 3, 390, -3, 390, 4, 463, -4, 463, 5, 543, -5, 543, 6, 617, -6, 617, 7, 688, -7, 688, 8, 760, -8, 760, 9, 829, -9, 829, 10, 925, -10],
    [9, 4, 362, 0, 1, 1, 2, 1, 3, 2, 4, 109, -2, 109, 5, 111, -4, 111, 6, 164, -3, 164, 7, 209, -6, 209, 8, 224, -5, 224, 9, 261, -7, 261, 10, 291, -1, 303, -8, 318, -9, 362, -10],
  ]
  function trace([, , elapsed, ...events]) {
    const stamp = (at) => new Date(Date.UTC(2000, 0, 1) + at).toISOString()
    const lines = [{ timestamp: stamp(0), type: 'session_meta', payload: {} }]
    for (let i = 0; i < events.length; i += 2) {
      const id = events[i + 1],
        call_id = String(Math.abs(id))
      const payload =
        id > 0
          ? { type: 'function_call', call_id, name: 'exec_command' }
          : { type: 'function_call_output', call_id, output: 'Exit code: 0' }
      lines.push({ timestamp: stamp(events[i]), type: 'response_item', payload })
    }
    lines.push({ timestamp: stamp(elapsed), type: 'event_msg', payload: { type: 'task_complete' } })
    return lines.map((x) => JSON.stringify(x)).join('\n') + '\n'
  }
  function decode(row, api) {
    const [round, limit] = row
    const body = trace(row)
    const stats = api.analyze(body)
    const sum = stats.items.reduce((total, item) => total + item.duration, 0)
    return { round, limit, body, stats, sum }
  }
  function table(runs) {
    const out = [
      'round,pool,tests,elapsed_ms,sum_ms,active_ms,solo_ms,parallel_ms,overlap_ms,gap_ms,peak',
    ]
    for (const { round, limit, stats: s, sum } of runs)
      out.push(
        [
          round,
          limit,
          tests.reduce((a, b) => a + b),
          s.elapsed,
          sum,
          s.busy,
          s.serial,
          s.parallel,
          s.overlap,
          s.unattributed,
          s.peak,
        ].join(','),
      )
    return out.join('\r\n') + '\r\n'
  }
  function median(values) {
    const sorted = [...values].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)]
  }
  return { jobs, tests, rows, trace, decode, table, median }
})()
if (typeof module !== 'undefined') module.exports = TimingRuns
