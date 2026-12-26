'use strict'
;(() => {
  const $ = (id) => document.getElementById(id)
  const text = (tag, value, cls) => {
    const el = document.createElement(tag)
    el.textContent = value
    if (cls) el.className = cls
    return el
  }
  const where = new URL(location.href)
  const args = where.searchParams
  const validRound = /^(?:[1-9])$/.test(args.get('round')) ? Number(args.get('round')) : 5
  let round = validRound,
    pool = args.get('pool') === '1' ? 1 : 4
  let zh = args.get('lang') === 'zh' || (!args.has('lang') && navigator.language.startsWith('zh'))
  let cursor = /^\d{1,4}$/.test(args.get('ms')) ? Number(args.get('ms')) : null
  let selected = null,
    guideVersion = 0
  const all = TimingRuns.rows.map((r) => TimingRuns.decode(r, Turnfilm))
  const run = (round, n) => all.find((r) => r.round === round && r.limit === n)
  const captions = Array.from(document.querySelectorAll('[data-zh]'), (node) => [
    node,
    node.textContent,
    node.dataset.zh,
  ])
  const t = (a, b) => (zh ? b : a)
  const fmt = (value) => value.toLocaleString('en-US')
  const num = (value) => String(value).padStart(2, '0')
  const maxMedian = Math.max(
    ...[1, 4].map((n) => TimingRuns.median(all.filter((r) => r.limit === n).map((r) => r.sum))),
  )
  function save(name, content, mime = 'application/x-ndjson') {
    const url = URL.createObjectURL(new Blob([content], { type: mime }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  function medians(label, value) {
    const numbers = [1, 4].map((n) =>
      TimingRuns.median(all.filter((r) => r.limit === n).map(value)),
    )
    const difference = (numbers[1] / numbers[0] - 1) * 100
    $('change' + label).textContent =
      (difference > 0 ? '+' : '−') + Number(Math.abs(difference).toFixed(1)) + '%'
    $('median' + label).replaceChildren(
      ...numbers.map((n, i) => {
        const row = text('div', '', 'compare'),
          track = text('span', ''),
          bar = text('i', '')
        track.setAttribute('aria-hidden', 'true')
        bar.style.width = (100 * n) / maxMedian + '%'
        track.append(bar)
        row.append(
          text('span', i ? t('Up to four', '最多四组') : t('Serial', '串行'), 'sr'),
          track,
          text('label', fmt(n) + ' ms'),
        )
        return row
      }),
    )
  }
  function initTable() {
    $('round').replaceChildren()
    $('all').replaceChildren()
    for (let i = 1; i <= 9; i++) {
      const label = t('Round ' + num(i), '第 ' + num(i) + ' 轮')
      const option = text('option', label)
      option.value = i
      $('round').append(option)
      const row = document.createElement('tr')
      row.id = 'trial-' + i
      const button = text('button', num(i))
      button.setAttribute('aria-label', label)
      const cell = document.createElement('td')
      cell.append(button)
      row.append(cell)
      const a = run(i, 1),
        b = run(i, 4)
      for (const value of [a.stats.elapsed, b.stats.elapsed, a.sum, b.sum])
        row.append(text('td', fmt(value)))
      row.onclick = () => {
        switchTrace(i, pool)
        $('round').focus({ preventScroll: true })
        document.querySelector('.plot').scrollIntoView({ block: 'start' })
      }
      $('all').append(row)
    }
  }
  function snapshotLink() {
    const u = new URL('https://anlan666.github.io/turnfilm/timing/')
    u.searchParams.set('lang', zh ? 'zh' : 'en')
    u.searchParams.set('round', round)
    u.searchParams.set('pool', pool)
    u.searchParams.set('ms', cursor)
    return u.href
  }
  function scrub(value) {
    const { items, elapsed } = selected.stats
    cursor = Math.max(0, Math.min(elapsed, Math.round(value)))
    $('cursor').value = cursor
    $('time').textContent = 'T+' + cursor + ' ms'
    $('guide').style.setProperty('--x', (100 * cursor) / elapsed + '%')
    const active = []
    items.forEach(({ start, duration }, i) => {
      const awake = cursor >= start && cursor < start + duration
      $('job-' + i).classList.toggle('active', awake)
      if (awake) active.push(TimingRuns.jobs[i])
    })
    const title = t(active.length + ' running', active.length + ' 组运行中')
    const list =
      active.join(' · ') ||
      (cursor === elapsed ? t('All jobs finished', '全部完成') : t('Between jobs', '任务间隔'))
    $('live').textContent = title
    $('running').textContent = list
    $('cursor').setAttribute('aria-valuetext', cursor + ' ms, ' + title + ', ' + list)
    $('feedback').textContent = ''
    $('fallback').hidden = true
    guideVersion++
  }
  function peakPoint() {
    const { items, peak } = selected.stats
    const count = (ms) => items.filter((e) => ms >= e.start && ms < e.start + e.duration).length
    return items.find((e) => count(e.start) === peak).start
  }
  function numbers() {
    const s = selected.stats
    const cells = [
      [t('Elapsed', '实际用时'), s.elapsed],
      [t('Sum of durations', '耗时总和'), selected.sum],
      [t('Counted again', '重复计入'), s.overlap],
      [t('2+ jobs active', '多组并行时间'), s.parallel],
    ]
    $('clock').replaceChildren(
      ...cells.map(([label, value]) => {
        const part = document.createElement('div')
        part.append(text('span', label), text('b', fmt(value)), text('small', 'ms'))
        return part
      }),
    )
    const a = run(round, 1).stats,
      b = run(round, 4).stats
    $('story').textContent = t(
      'Round ' +
        num(round) +
        ' took ' +
        a.elapsed +
        ' ms in series and ' +
        b.elapsed +
        ' ms with four slots.',
      '第 ' +
        num(round) +
        ' 轮，串行用了 ' +
        a.elapsed +
        ' 毫秒，最多四组并行用了 ' +
        b.elapsed +
        ' 毫秒。',
    )
    const gap =
      s.unattributed > 0
        ? t(
            ' There was a ' + s.unattributed + ' ms gap between jobs.',
            '另有 ' + s.unattributed + ' 毫秒没有任务在运行。',
          )
        : ''
    $('explanation').textContent =
      t(
        'In the selected ' +
          (pool === 4 ? 'four-slot' : 'serial') +
          ' run, adding the ten durations gives ' +
          fmt(selected.sum) +
          ' ms. Subtract ' +
          fmt(s.overlap) +
          ' ms counted more than once to get ' +
          fmt(s.busy) +
          ' ms with at least one job running. Of that time, ' +
          s.serial +
          ' ms had a single job and ' +
          s.parallel +
          ' ms had two or more.',
        '当前选择' +
          (pool === 4 ? '最多四组并行' : '串行') +
          '。十组耗时相加为 ' +
          fmt(selected.sum) +
          ' 毫秒，减掉重复计入的 ' +
          fmt(s.overlap) +
          ' 毫秒，至少有一组在运行的时间是 ' +
          fmt(s.busy) +
          ' 毫秒。其中 ' +
          s.serial +
          ' 毫秒只有一组在跑，' +
          s.parallel +
          ' 毫秒有两组或更多任务并行。',
      ) + gap
  }
  function render() {
    selected = run(round, pool)
    $('round').value = round
    $('serial').setAttribute('aria-pressed', String(pool === 1))
    $('concurrent').setAttribute('aria-pressed', String(pool === 4))
    for (let i = 1; i <= 9; i++) {
      const row = $('trial-' + i)
      row.classList.toggle('selected', i === round)
      row.querySelector('button').setAttribute('aria-pressed', String(i === round))
    }
    const { elapsed, items } = selected.stats
    $('cursor').max = elapsed
    numbers()
    $('ticks').replaceChildren(
      ...Array.from({ length: 5 }, (_, i) =>
        text('span', Math.round((elapsed * i) / 4) + (i === 4 ? ' ms' : '')),
      ),
    )
    $('jobs').replaceChildren(
      ...items.map(({ start, duration, solo }, i) => {
        const repo = TimingRuns.jobs[i]
        const row = text('div', '', 'job')
        row.id = 'job-' + i
        const label = text('a', repo, 'title')
        label.href = 'https://github.com/anlan666/' + repo
        label.target = '_blank'
        label.rel = 'noreferrer'
        label.title = t('Open the GitHub repository for ', '在 GitHub 查看 ') + repo
        label.prepend(document.createElement('i'))
        const track = text('div', '', 'track')
        const b = document.createElement('button')
        b.title =
          repo +
          ' · ' +
          start +
          '–' +
          (start + duration) +
          ' ms · ' +
          t('solo ', '独占 ') +
          solo +
          ' ms'
        b.setAttribute('aria-label', t('Inspect ', '查看 ') + b.title)
        b.style.left = (100 * start) / elapsed + '%'
        b.style.width = (100 * duration) / elapsed + '%'
        b.onclick = () => {
          scrub(start + Math.floor(duration / 2))
        }
        track.append(b)
        row.append(label, track, text('span', duration + ' ms', 'duration'))
        return row
      }),
    )
    if (cursor === null) cursor = Math.floor(elapsed / 2)
    scrub(cursor)
    $('aFile').textContent = '↓ ' + num(round) + t(' Serial', ' 串行') + ' JSONL'
    $('bFile').textContent = '↓ ' + num(round) + t(' Pool 4', ' 四组') + ' JSONL'
  }
  function switchTrace(i, n) {
    cursor = null
    round = i
    pool = n
    render()
  }
  function translate() {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = t('186 tests, two schedules · Turnfilm', '186 项测试，两种安排 · Turnfilm')
    for (const [node, en, cn] of captions) node.textContent = t(en, cn)
    $('lang').textContent = t('中文', 'English')
    $('lang').lang = t('zh-CN', 'en')
    document
      .querySelectorAll('.demo')
      .forEach((a) => (a.href = 'https://anlan666.github.io/turnfilm/?lang=' + t('en', 'zh')))
    $('directory').href = 'https://anlan666.github.io/anlan3422/?lang=' + t('en', 'zh')
    initTable()
    medians('Wall', (r) => r.stats.elapsed)
    medians('Sum', (r) => r.sum)
    render()
  }
  $('lang').onclick = () => {
    zh = !zh
    translate()
  }
  $('serial').onclick = () => switchTrace(round, 1)
  $('concurrent').onclick = () => switchTrace(round, 4)
  $('round').onchange = () => switchTrace(Number($('round').value), pool)
  $('cursor').oninput = () => scrub(Number($('cursor').value))
  $('peak').onclick = () => scrub(peakPoint())
  for (const [id, n] of [
    ['aFile', 1],
    ['bFile', 4],
  ])
    $(id).onclick = () => {
      save('round-' + num(round) + '-p' + n + '.jsonl', run(round, n).body)
    }
  $('csv').onclick = () =>
    save('turnfilm-18-runs.csv', TimingRuns.table(all), 'text/csv;charset=utf-8')
  $('copy').onclick = async () => {
    const url = snapshotLink()
    const version = guideVersion
    try {
      await navigator.clipboard.writeText(url)
      if (version === guideVersion) $('feedback').textContent = t('Link copied', '已复制链接')
    } catch {
      if (version !== guideVersion) return
      $('fallback').hidden = false
      $('fallback').value = url
      $('fallback').select()
      $('feedback').textContent = t('Copy the selected text', '手动复制已选中的文字')
    }
  }
  translate()
})()
