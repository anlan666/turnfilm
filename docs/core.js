/* The projection boundary lives here. Never copy a free-form field into a report. */
'use strict'
const Turnfilm = (() => {
  const palette = {
    Shell: '#b6f964',
    Read: '#6fe1cf',
    Edit: '#ffbb72',
    Search: '#aad2ff',
    Web: '#d0afff',
    Agent: '#f58cba',
    Other: '#b2c6c9',
  }
  const number = (x) => (Number.isSafeInteger(x) && x >= 0 ? x : 0)
  function category(name) {
    const n = typeof name === 'string' ? name.toLowerCase() : ''
    if (/^(bash|shell|exec_command|shell_command|terminal|powershell|write_stdin)$/.test(n))
      return 'Shell'
    if (/^(read|read_file|list_directory|view_image|cat|ls)$/.test(n)) return 'Read'
    if (/^(write|edit|multiedit|apply_patch|write_file|notebookedit)$/.test(n)) return 'Edit'
    if (/^(glob|grep|search|find|search_files|rg)$/.test(n)) return 'Search'
    if (/^(webfetch|websearch|web_search|web.run|browser)$/.test(n)) return 'Web'
    if (/^(task|agent|spawn_agent|wait_agent|send_message)$/.test(n)) return 'Agent'
    return 'Other'
  }

  // Half-open intervals avoid counting adjacent calls as concurrent. Each
  // elapsed millisecond goes in exactly one bin: none, one, or many calls.
  function partition(items, elapsed) {
    const events = []
    for (const item of items) {
      item.solo = item.duration === null ? null : 0
      if (!item.duration) continue
      events.push(
        { at: item.start, item, start: true },
        { at: item.start + item.duration, item, start: false },
      )
    }
    events.sort((a, b) => a.at - b.at)
    const live = new Set()
    const longestGap = { start: 0, duration: 0 }
    let cursor = 0,
      serial = 0,
      parallel = 0,
      peak = 0
    function advance(at) {
      const span = at - cursor
      if (!span) return
      peak = Math.max(peak, live.size)
      if (live.size === 1) {
        const [single] = live
        single.solo += span
        serial += span
      } else if (live.size > 1) parallel += span
      else if (span > longestGap.duration) {
        longestGap.start = cursor
        longestGap.duration = span
      }
      cursor = at
    }
    for (const e of events) {
      advance(e.at)
      if (e.start) live.add(e.item)
      else live.delete(e.item)
    }
    advance(elapsed)
    return { serial, parallel, peak, longestGap }
  }
  function create() {
    let first = Infinity,
      last = -Infinity,
      invalid = 0,
      records = 0,
      unmatched = 0,
      unknownTime = 0,
      codexTokens = null,
      claudeTokens = 0,
      hasClaude = false
    const calls = [],
      pending = new Map(),
      usage = new Map()
    function start(id, name, at) {
      const call = { category: category(name), at, end: null, status: 'open' }
      calls.push(call)
      if (typeof id === 'string' && id) pending.set(id, call)
    }
    function end(id, at, status) {
      const call = pending.get(id)
      if (!call || call.at > at) {
        unmatched++
        return
      }
      call.end = at
      call.status = status
      pending.delete(id)
    }
    function add(line) {
      if (line.length > 32 * 1024 * 1024)
        throw Error('A single line exceeds 32 million characters.')
      if (!line.trim()) return
      let r
      try {
        r = JSON.parse(line.replace(/^\uFEFF/, ''))
      } catch {
        invalid++
        return
      }
      if (!r || typeof r !== 'object' || Array.isArray(r)) {
        invalid++
        return
      }
      const p = r.payload || {},
        msg = r.message || {}
      const at = typeof r.timestamp === 'string' ? Date.parse(r.timestamp) : NaN
      if (!Number.isFinite(at)) {
        unknownTime++
        return
      }
      records++
      first = Math.min(first, at)
      last = Math.max(last, at)
      if (r.type === 'event_msg' && p.type === 'token_count') {
        const total = p.info?.total_token_usage?.total_tokens
        if (Number.isSafeInteger(total) && total >= 0)
          codexTokens = Math.max(codexTokens ?? 0, total)
      }
      if (r.type === 'response_item') {
        if (p.type === 'function_call' || p.type === 'custom_tool_call')
          start(p.call_id, p.name, at)
        if (p.type === 'function_call_output' || p.type === 'custom_tool_call_output') {
          const output = typeof p.output === 'string' ? p.output.slice(0, 512) : ''
          const code = output.match(/^(?:Process exited with code|Exit code:)\s*(-?\d+)\s*$/im)
          const failed =
            p.status === 'failed' ||
            p.is_error === true ||
            p.output?.success === false ||
            Boolean(code && Number(code[1]) !== 0)
          end(p.call_id, at, failed ? 'error' : 'returned')
        }
      }
      if (r.type === 'assistant' || r.type === 'user') {
        if (r.type === 'assistant' && msg.usage) {
          const u = msg.usage
          const tokens = [
            'input_tokens',
            'output_tokens',
            'cache_read_input_tokens',
            'cache_creation_input_tokens',
          ].reduce((n, k) => n + number(u[k]), 0)
          if (typeof msg.id === 'string' && msg.id)
            usage.set(msg.id, Math.max(usage.get(msg.id) || 0, tokens))
          else claudeTokens += tokens
          hasClaude = true
        }
        if (Array.isArray(msg.content))
          for (const b of msg.content) {
            if (b?.type === 'tool_use') start(b.id, b.name, at)
            if (b?.type === 'tool_result') end(b.tool_use_id, at, b.is_error ? 'error' : 'returned')
          }
      }
    }
    function finish() {
      if (!records)
        throw Error('No timestamped JSONL records found. Choose one uncompressed session.')
      const items = calls
        .map((c) => ({
          category: c.category,
          start: c.at - first,
          duration: c.end === null ? null : c.end - c.at,
          status: c.status,
        }))
        .sort((a, b) => a.start - b.start)
      const elapsed = last - first
      const concurrency = partition(items, elapsed)
      const counts = {},
        durations = []
      const busy = concurrency.serial + concurrency.parallel
      let sum = 0,
        errors = 0,
        open = 0
      for (const { category, duration, solo, status } of items) {
        const group = (counts[category] ??= { calls: 0, ms: 0, solo: 0, errors: 0 })
        group.calls++
        if (status === 'error') {
          errors++
          group.errors++
        }
        if (duration === null) {
          open++
          continue
        }
        group.ms += duration
        group.solo += solo
        sum += duration
        durations.push(duration)
      }
      durations.sort((a, b) => a - b)
      const pct = (p) => (durations.length ? durations[Math.ceil(durations.length * p) - 1] : null)
      const tokens =
        codexTokens === null && !hasClaude
          ? null
          : (codexTokens ?? 0) + claudeTokens + [...usage.values()].reduce((a, b) => a + b, 0)
      return {
        elapsed,
        busy,
        overlap: sum - busy,
        ...concurrency,
        unattributed: elapsed - busy,
        calls: items.length,
        errors,
        open,
        p50: pct(0.5),
        p95: pct(0.95),
        tokens,
        counts,
        items,
        records,
        invalid,
        unknownTime,
        unmatched,
      }
    }
    return { add, finish }
  }
  function analyze(text) {
    const t = create()
    for (const line of text.split(/\r?\n/)) t.add(line)
    return t.finish()
  }
  async function fromFile(file) {
    const t = create(),
      reader = file
        .stream()
        .pipeThrough(new TextDecoderStream('utf-8', { fatal: true }))
        .getReader()
    let part = ''
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        const lines = (part + value).split('\n')
        part = lines.pop()
        for (const line of lines) t.add(line)
        if (part.length > 32 * 1024 * 1024)
          throw Error('A single line exceeds 32 million characters.')
      }
      t.add(part)
    } catch (e) {
      await reader.cancel().catch(() => {})
      throw e
    } finally {
      reader.releaseLock()
    }
    return t.finish()
  }
  function format(ms) {
    if (ms === null) return '—'
    if (ms < 1000) return ms + ' ms'
    if (ms < 60000) return +(ms / 1000).toFixed(2) + ' s'
    if (ms < 3600000) return Math.floor(ms / 60000) + 'm ' + (Math.floor(ms / 1000) % 60) + 's'
    return Math.floor(ms / 3600000) + 'h ' + (Math.floor(ms / 60000) % 60) + 'm'
  }
  // Equal-width buckets keep the SVG bounded even on multi-hour logs.
  function strip(report, width = 812) {
    const rows = new Map(),
      denom = report.elapsed || 1
    for (const c of report.items) {
      const k = c.category
      if (!rows.has(k)) rows.set(k, new Uint8Array(width))
      const a = Math.min(width - 1, Math.floor((c.start * width) / denom))
      const b = Math.max(a + 1, Math.ceil(((c.start + (c.duration || 0)) * width) / denom))
      const row = rows.get(k),
        level = c.status === 'error' ? 3 : c.status === 'open' ? 1 : 2
      for (let i = a; i < b; i++) row[i] = Math.max(row[i], level)
    }
    return rows
  }
  function svg(report) {
    const rows = strip(report),
      h = 304 + rows.size * 40
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 ${h}" width="1060" height="${h}" role="img" aria-label="Tool activity timeline"><rect width="1060" height="${h}" rx="22" fill="#112528"/><g font-family="ui-monospace,monospace" fill="#d9eeeb"><text x="40" y="48" font-size="19" fill="#b6f964" font-weight="bold">TURNFILM  /  TOOL ACTIVITY</text><text x="1020" y="48" text-anchor="end" font-size="16">${report.calls} calls  ·  ${report.errors} flagged  ·  ${report.open} open</text>`
    const metrics = [
      ['ELAPSED', report.elapsed],
      ['IN TOOLS', report.busy],
      ['OVERLAP', report.overlap],
      ['P95 CALL', report.p95],
    ]
    metrics.forEach(([label, value], i) => {
      out += `<text x="${40 + 250 * i}" y="98" font-size="15" fill="#a4bdbb">${label}</text><text x="${40 + i * 250}" y="142" font-size="34" font-weight="bold">${format(value)}</text>`
    })
    const x0 = 165
    for (let i = 0; i <= 4; i++)
      out += `<text x="${x0 + i * 203}" y="192" font-size="14" text-anchor="middle" fill="#abc0bd">${format(Math.floor((report.elapsed * i) / 4))}</text>`
    let y = 216
    for (const [label, row] of rows) {
      out += `<text x="40" y="${y + 16}" font-size="17">${label}</text><rect x="165" width="812" y="${y}" height="20" fill="#203c40" rx="4"/>`
      for (let i = 0; i < row.length; ) {
        const level = row[i]
        let j = i + 1
        while (row[j] === level) j++
        if (level)
          out += `<rect x="${165 + i}" y="${y}" width="${j - i}" height="20" rx="${Math.min(3, (j - i) / 2)}" fill="${level === 3 ? '#ff837c' : level === 1 ? '#96a6ad' : palette[label]}"/>`
        i = j
      }
      y += 40
    }
    return (
      out +
      `<path stroke="#335052" d="M40 ${y + 4}h980"/><text x="40" y="${y + 46}" font-size="15" fill="#abc0bd">Relative time   /   Red = flagged error   /   Gray = no return</text><text x="1020" y="${y + 46}" font-size="15" text-anchor="end" fill="#b6f964">anlan666 / turnfilm</text></g></svg>`
    )
  }
  function compareSvg(a, b) {
    const fields = [
      ['Elapsed time', 'elapsed'],
      ['Tool wall time', 'busy'],
      ['Calls', 'calls'],
      ['P95 duration', 'p95'],
      ['Flagged', 'errors'],
      ['Tokens', 'tokens'],
    ]
    const label = (k, v) =>
      v == null
        ? 'n/a'
        : ['elapsed', 'busy', 'p95'].includes(k)
          ? format(v)
          : v.toLocaleString('en-US')
    const badge =
      a.elapsed === 0
        ? 'B − A'
        : (b.elapsed > a.elapsed ? '+' : '') +
          Number((((b.elapsed - a.elapsed) / a.elapsed) * 100).toFixed(1)) +
          '% elapsed'
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="614" viewBox="0 0 1080 614" role="img" aria-label="Two agent runs compared"><rect width="1080" height="614" rx="24" fill="#112528"/><g font-family="ui-monospace,monospace" fill="#f5ffff"><text x="42" y="52" font-size="19" font-weight="bold" fill="#b6f964">TURNFILM / TWO RUNS</text><text x="1032" y="52" text-anchor="end" font-size="25">${badge}</text><text x="822" y="108" font-size="17" fill="#75d7ef" text-anchor="end">A · BASELINE</text><text x="1032" y="108" font-size="17" fill="#b6f964" text-anchor="end">B · CANDIDATE</text>`
    fields.forEach(([title, key], i) => {
      const y = 148 + i * 69,
        denom = Math.max(1, a[key] || 0, b[key] || 0)
      s += `<text x="42" y="${y + 14}" font-size="20">${title}</text>`
      for (const [idx, r] of [a, b].entries()) {
        const color = idx ? '#b6f964' : '#75d7ef',
          value = r[key]
        if (value != null)
          s += `<rect x="248" y="${y - 9 + idx * 18}" width="${Math.round((384 * value) / denom)}" height="12" rx="4" fill="${color}"/>`
        s += `<text x="${822 + 210 * idx}" text-anchor="end" y="${y + 14}" font-size="20" fill="${color}">${label(key, value)}</text>`
      }
    })
    return (
      s +
      `<path d="M42 548h990" stroke="#476366"/><text x="42" y="583" font-size="15" fill="#b1c6c8">Scale per row · Counts and timing only · Verify both runs used the same task.</text></g></svg>`
    )
  }

  return { compareSvg, palette, analyze, create, fromFile, format, svg }
})()
if (typeof module !== 'undefined') module.exports = Turnfilm
