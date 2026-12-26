function say(english, translated) {
  return LocaleUI.text(english, translated)
}

const LocaleUI = (() => {
  // Capture the original interface before app.js reads files or builds tables.
  // Never search through transcripts, file names, imported rows or editor text.
  const labels = {
    'Local processing · No uploads': '本机处理 · 文件不上传',
    Documentation: '使用说明',
    'Report an issue': '反馈问题',
    'Slowest first': '耗时最长优先',
    'Filter calls': '筛选调用',
    'Sort calls': '排列调用',
    Timeline: '时间线',
    'Where did the time go?': '这次 AI 编程，时间花在哪了？',
    'Drop one or two Claude Code or Codex JSONL files. Find the calls that ran alone.':
      '拖入一到两份 Claude Code 或 Codex 的 JSONL 文件，找出独占时间最长的调用。',
    'Try example': '查看示例',
    'Open files': '打开文件',
    'Compare +': '添加对比',
    'Swap A/B': '互换 A/B',
    'Timeline SVG': '时间线 SVG',
    'Timeline PNG': '时间线 PNG',
    'B compared with A': 'B 与 A 相比',
    'Compare SVG': '对比图 SVG',
    'Compare PNG': '对比图 PNG',
    'Who had the clock?': '时间是怎么分配的？',
    'Call log': '调用记录',
    Show: '筛选',
    'All calls': '全部调用',
    Flagged: '已标记异常',
    Open: '未返回',
    Sort: '排序',
    'Start time': '开始时间',
    'Most solo time': '独占时间最长优先',
    Start: '开始',
    Group: '类型',
    Duration: '用时',
    Solo: '独占',
    Result: '结果',
    'More calls': '更多调用',
    'Tool mix': '工具用时分布',
    'Solo time': '独占时间',
    'Sum of calls': '累计耗时',
    'Solo time counts the parts of each call with no other completed call active. A long solo call is worth investigating. It may still overlap model work.':
      '独占时间指没有其他已完成调用与它同时运行的时段。可以先排查独占时间长的调用。模型也可能在这段时间内工作。',
    'What leaves this tab?': '哪些信息会出现在报告中？',
    'The app makes no data requests. Saved reports contain only fixed categories, counts and relative timings. No tool names, paths, messages or absolute dates. Activity patterns can still be distinctive. Review before sharing.':
      '本工具不发起数据请求。保存的报告只包含固定类别、计数和相对时间，不包含工具名、路径、消息或绝对日期。活动模式仍可能具有辨识度，分享前请检查。',
    'Turnfilm · MIT · No telemetry': 'Turnfilm · MIT · 无遥测',
    Run: '运行',
    'Replace B': '替换 B',
    'Median call': '调用耗时中位数',
    Unattributed: '未归属',
    'Reported tokens': '日志记录的令牌数',
    'Completed calls': '已完成调用',
    'No tool events found.': '未找到工具调用。',
    'One call': '单个调用独占',
    Concurrent: '多个调用并行',
    'No gaps between timed calls.': '调用之间没有空档。',
    Elapsed: '总时长',
    'In tools': '工具占用',
    Calls: '调用数',
    error: '异常',
    open: '未返回',
    returned: '已返回',
    'No matching calls.': '没有符合条件的调用。',
    'Reading in this tab…': '正在本机读取…',
    'Choose one run, or two files to compare.': '请选一份会话，或同时选择两份进行比较。',
    'At least one session has no recognized tool calls.': '至少有一份会话未识别出工具调用。',
    'PNG export is unavailable in this browser. Save the SVG instead.':
      '当前浏览器无法生成 PNG，请改存为 SVG。',
    Example: '示例',
  }
  const toggle = document.getElementById('language')
  const url = new URL(location.href)
  const preference = url.searchParams.get('lang')
  let chinese =
    preference === 'zh' || (!preference && navigator.language?.toLowerCase().startsWith('zh'))
  const text = (en, zh) => (chinese ? (zh ?? (Object.hasOwn(labels, en) ? labels[en] : en)) : en)
  const slots = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (node.parentElement.closest('script,textarea,style,code,pre,noscript,svg')) continue
    const original = node.data
    const key = original.trim().replace(/\s+/g, ' ')
    if (!Object.hasOwn(labels, key)) continue
    // Preserve whitespace around inline code, labels and buttons.
    const zh =
      original.slice(0, original.indexOf(original.trim())) +
      labels[key] +
      original.slice(original.trimEnd().length)
    const target = node
    slots.push(() => {
      if (target.isConnected) target.data = chinese ? zh : original
    })
  }
  for (const el of document.querySelectorAll('[placeholder],[aria-label]')) {
    for (const attr of ['placeholder', 'aria-label']) {
      const original = el.getAttribute(attr)
      if (original && Object.hasOwn(labels, original))
        slots.push(() => el.setAttribute(attr, text(original)))
    }
  }
  function apply() {
    document.documentElement.lang = chinese ? 'zh-CN' : 'en'
    toggle.textContent = chinese ? 'English' : '中文'
    toggle.lang = chinese ? 'en' : 'zh-CN'
    for (const change of slots) change()
  }
  let refresh = () => {}
  toggle.onclick = () => {
    chinese = !chinese
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      url.searchParams.set('lang', chinese ? 'zh' : 'en')
      try {
        history.replaceState(null, '', url)
      } catch {}
    }
    apply()
    refresh()
  }
  apply()
  return {
    text,
    onChange(handler) {
      refresh = handler
    },
  }
})()
