'use strict'
const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector))
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const metric = (title, value) => `<div><small>${esc(title)}</small><b>${esc(value)}</b></div>`
function notice(message = '', bad = false) {
  const banner = $('#notice')
  banner.textContent = message
  banner.classList.toggle('bad', bad)
}
function save(name, data, mime = 'application/json') {
  const href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}
function pick(id, accept, handler, multiple = false) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.multiple = multiple
  input.hidden = true
  document.body.append(input)
  $(id).onclick = () => input.click()
  input.onchange = async () => {
    const files = Array.from(input.files)
    input.value = ''
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  }
}
function drop(zone, handler, multiple = false) {
  const target = $(zone)
  target.addEventListener('dragover', (e) => {
    e.preventDefault()
    target.classList.add('drag')
  })
  target.addEventListener('dragleave', () => target.classList.remove('drag'))
  target.addEventListener('drop', async (e) => {
    e.preventDefault()
    target.classList.remove('drag')
    const files = Array.from(e.dataTransfer.files)
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  })
}

const { format, palette } = Turnfilm
function example(faster) {
  const lines = []
  const add = (t, type, payload) =>
    lines.push(
      JSON.stringify({
        timestamp: new Date(1700000000000 + t * 1000).toISOString(),
        type,
        payload,
      }),
    )
  add(0, 'session_meta', {})
  const data = [
    [1, 'exec_command', 5],
    [4, 'read_file', 8],
    [6, 'read_file', 12],
    [9, 'grep', 5],
    [16, 'exec_command', 4],
    [20, 'apply_patch', 11],
    [32, 'exec_command', 9],
    [33, 'read_file', 3],
    [38, 'grep', 5],
    [45, 'apply_patch', 7],
    [51, 'exec_command', 13],
    [58, 'spawn_agent', 27],
    [62, 'grep', 6],
    [69, 'read_file', 5],
    [71, 'apply_patch', 10],
    [82, 'exec_command', 21],
    [92, 'read_file', 5],
    [100, 'grep', 4],
    [107, 'apply_patch', 6],
    [114, 'exec_command', 9],
    [118, 'spawn_agent', 11],
    [132, 'exec_command', 8],
  ]
  data.forEach(([s, name, d], i) => {
    if (faster && [6, 7, 8, 9].includes(i)) return
    const k = faster ? 0.72 : 1
    add(s * k, 'response_item', { type: 'function_call', call_id: String(i), name })
    add((s + d) * k, 'response_item', {
      type: 'function_call_output',
      call_id: String(i),
      output: i === 6 ? 'Exit code: 1' : 'Exit code: 0',
    })
  })
  add(faster ? 108 : 150, 'event_msg', {
    type: 'token_count',
    info: { total_token_usage: { total_tokens: faster ? 22413 : 38519 } },
  })
  return Turnfilm.analyze(lines.join('\n'))
}
let sampleA = true,
  runs = [],
  active = 0,
  sample = true,
  limit = 80,
  sequence = 0
function render() {
  const r = runs[active],
    token = (x) => (x === null ? '—' : x.toLocaleString('en-US'))
  $('#tabs').innerHTML = runs
    .map(
      (_, i) =>
        `<button aria-pressed="${i === active}" data-i="${i}">${sample || (i === 0 && sampleA) ? 'Example' : 'Run'} ${i ? 'B' : 'A'}</button>`,
    )
    .join('')
  $$('#tabs button').forEach(
    (b) =>
      (b.onclick = () => {
        active = Number(b.dataset.i)
        limit = 80
        render()
      }),
  )
  $('#compare').textContent = runs.length > 1 ? 'Replace B' : 'Compare +'
  $('#poster').innerHTML = Turnfilm.svg(r)
  $('#metrics').innerHTML = [
    ['Median call', format(r.p50)],
    ['Unattributed', format(r.unattributed)],
    ['Reported tokens', token(r.tokens)],
    ['Completed calls', r.calls - r.open],
  ]
    .map((x) => metric(...x))
    .join('')
  $('#tools').innerHTML =
    Object.entries(r.counts)
      .sort(([, a], [, b]) => b.ms - a.ms)
      .map(
        ([name, g]) =>
          `<div><div class="bar"><b>${name} <small>×${g.calls}</small></b><span class="mono">${format(g.ms)}</span></div><div class="track"><i style="background:${palette[name]};width:${(100 * g.ms) / Math.max(1, r.busy + r.overlap)}%"></i></div></div>`,
      )
      .join('') || 'No tool events found.'
  $('#summary').textContent =
    `${r.records} timed records · ${r.invalid} invalid · ${r.unknownTime} missing timestamp · ${r.unmatched} unmatched results`
  $('#race').hidden = $('#comparison').hidden = runs.length < 2
  if (runs.length > 1) {
    const [a, b] = runs
    $('#comparison').innerHTML = `<h2>B compared with A</h2><div class="metrics">${[
      ['Elapsed', 'elapsed'],
      ['In tools', 'busy'],
      ['Calls', 'calls'],
      ['Flagged', 'errors'],
    ]
      .map(([label, key]) => {
        const diff = b[key] - a[key]
        return metric(
          label,
          (diff < 0 ? '−' : diff > 0 ? '+' : '') +
            (['elapsed', 'busy'].includes(key) ? format(Math.abs(diff)) : Math.abs(diff)),
        )
      })
      .join('')}</div>`
  }
  log()
}
function log() {
  const filter = $('#filter').value
  const visible = runs[active].items.filter((x) => !filter || x.status === filter)
  if ($('#slow').checked) visible.sort((a, b) => (b.duration ?? -1) - (a.duration ?? -1))
  $('#calls').innerHTML =
    visible
      .slice(0, limit)
      .map(
        (c) =>
          `<tr><td>${format(c.start)}</td><td style="color:${palette[c.category]}">${c.category}</td><td>${format(c.duration)}</td><td class="${c.status === 'error' ? 'bad' : 'muted'}">${c.status}</td></tr>`,
      )
      .join('') || '<tr><td colspan="4">No matching calls.</td></tr>'
  $('#more').hidden = visible.length <= limit
}
function demo() {
  sequence++
  runs = [example(false), example(true)]
  sample = true
  sampleA = true
  active = 0
  limit = 80
  notice()
  render()
}
async function load(file, compare = false) {
  const ticket = ++sequence
  notice('Reading in this tab…')
  const r = await Turnfilm.fromFile(file)
  if (ticket !== sequence) return
  if (compare) {
    runs = [runs[0], r]
    active = 1
  } else {
    sampleA = false
    runs = [r]
    active = 0
  }
  sample = false
  limit = 80
  $('#filter').value = ''
  notice(r.calls ? '' : 'No recognized tool calls in this session.', !r.calls)
  render()
}
pick('#open', '.jsonl,.ndjson,.json', load)
pick('#compare', '.jsonl,.ndjson,.json', (file) => load(file, true))
drop('main', load)
$('#demo').onclick = demo
$('#more').onclick = () => {
  limit += 100
  log()
}
$('#filter').onchange = $('#slow').onchange = () => {
  limit = 80
  log()
}
$('#race').onclick = () =>
  save('turnfilm-compare.svg', Turnfilm.compareSvg(...runs), 'image/svg+xml')
$('#svg').onclick = () => save('turnfilm.svg', Turnfilm.svg(runs[active]), 'image/svg+xml')
$('#json').onclick = () => save('turnfilm.json', JSON.stringify(runs[active], null, 2))
demo()
