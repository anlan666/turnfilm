# Turnfilm · 看懂 AI 编程耗时

[在线体验](https://anlan666.github.io/turnfilm/) · [English](README.md) · [示例会话](examples/run.jsonl)

把一份 Codex 或 Claude Code 的 JSONL 会话拖进网页。点击 **Compare +** 加入第二次运行，切换 A / B 查看调用明细，勾选 **Slowest first** 可以找到最慢的调用。用 **Compare SVG** 分享两次运行的对比卡片。导出 SVG 分享时间线，或保存 JSON 做进一步分析。

![示例会话的调用时间线](media/timeline.svg)

样例共 150 秒，所有调用相加是 194 秒。合并时间上重叠的区间后，工具占用 129 秒。剩余 21 秒可能包括模型推理、等待或人工暂停。红色代表识别到的失败，灰色代表未找到返回记录。

## 离线使用

下载并解压 [源码](https://github.com/anlan666/turnfilm/archive/refs/heads/main.zip)，直接打开 `docs/index.html`。无需服务端。命令行需要 Node.js 20 或更新版本。

```sh
node cli.js examples/run.jsonl --svg > timeline.svg
node cli.js examples/run.jsonl > summary.json
node --test
```

每份文件只放一次会话，按时间排序，使用 UTF-8 和 ISO 时间戳。配对使用 Codex 的 call_id 或 Claude 的工具调用 ID。未完成的调用不计时。令牌数依赖原始记录的统计字段，不能用来推算账单。浏览器按行读取，单行限制 32 MiB。导出仅含固定分类、相对时间、计数和状态，但时间模式仍可能暴露工作习惯。反馈问题请使用人造样例，切勿上传真实日志。
