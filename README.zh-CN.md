# Turnfilm · 看懂 AI 编程耗时

[在线体验](https://anlan666.github.io/turnfilm/?lang=zh) · [English](README.md) · [示例会话](examples/run.jsonl)

页面右上角可切换中英文。文中的英文按钮名对应英文界面。

把一到两份 Codex 或 Claude Code 的 JSONL 文件拖进网页。每份文件对应一次会话。选择一份后也可以用 **Compare +** 加入第二份。切换 A / B 查看调用明细，用 **Swap A/B** 对调基准。选择 **Most solo time** 找出独占时间最多的调用。时间线和对比卡片均可导出为 SVG 或双倍分辨率 PNG，也可保存 JSON 做进一步分析。

**[拖动实测时间线](https://anlan666.github.io/turnfilm/timing/?lang=zh&round=5&pool=4&ms=179)** · 在一台 Mac 上，十组测试实际等了 358 毫秒，各组耗时相加却是 1,241 毫秒。可以逐毫秒查看同时在跑的任务，下载全部九轮对照数据，或[自己跑一次](experiments/ten#测量方法)。

![示例会话的调用时间线](media/timeline.svg)

样例共 150 秒，所有调用相加是 194 秒。合并时间上重叠的区间后，工具占用 129 秒。其中 72 秒只有一个已完成调用在运行，57 秒有多个调用并行。剩余 21 秒可能包括模型推理、等待或人工暂停。红色代表识别到的失败，灰色代表未找到返回记录。

## 如何读图

3 个调用同时运行 1 秒，按墙钟只过了 1 秒，并行时长记作 1 秒，重复计算的时长是 2 秒。独占时长只统计没有其他已完成调用并行的时间。它能帮助定位值得检查的步骤，无法直接预测删除某次调用能省多少时间。

示例 B 比示例 A 少用 42 秒。下面是用仓库内两份合成数据生成的对比卡片。

![两次调用对照卡](media/compare.svg)

## 离线使用

下载并解压 [源码](https://github.com/anlan666/turnfilm/archive/refs/heads/main.zip)，直接打开 `docs/index.html`。无需服务端。命令行需要 Node.js 20 或更新版本。

```sh
node cli.js examples/run.jsonl --svg > timeline.svg
node cli.js examples/run.jsonl > summary.json
node cli.js examples/run.jsonl examples/candidate.jsonl --svg > compare.svg
node cli.js examples/run.jsonl examples/candidate.jsonl > comparison.json
node --test
```

每份文件只放一次会话，按时间排序，使用 UTF-8 和 ISO 时间戳。配对使用 Codex 的 call_id 或 Claude 的工具调用 ID。未完成的调用不计时。令牌数依赖原始记录的统计字段，不能用来推算账单。浏览器按行读取，单行上限为 33,554,432 个 UTF-16 码元。对比 JSON 中的 `delta` 是 B 减 A，时长单位为毫秒。导出仅含固定分类、相对时间、计数和状态，但时间模式仍可能暴露工作习惯。反馈问题请使用人造样例，切勿上传真实日志。

<!-- portable -->

## 打包为单个网页

在仓库根目录用 Node.js 20 或更新版本运行下面的命令。生成的 `turnfilm.html` 自带脚本、样式、图标和 MIT 许可证。可以复制到另一台机器离线使用，外部文档链接仍需要联网。

```sh
node scripts/standalone.js > turnfilm.html
node --test
```

<!-- related -->

## 相关工具

[用 SSE Tape 复现 AI 客户端的流式中断](https://github.com/anlan666/sse-tape) · [浏览全部十款工具](https://anlan666.github.io/anlan3422/?lang=zh)
