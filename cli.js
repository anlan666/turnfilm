#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const { createInterface } = require('node:readline')
const { parseArgs } = require('node:util')
const { create, svg, compareSvg } = require('./docs/core.js')
async function read(filename) {
  const input = filename === '-' ? process.stdin : fs.createReadStream(filename)
  const session = create()
  const reader = createInterface({ input, crlfDelay: Infinity })
  try {
    for await (const line of reader) session.add(line)
    return session.finish()
  } finally {
    reader.close()
    if (filename !== '-') input.destroy()
  }
}
async function main() {
  const { values, positionals: files } = parseArgs({
    allowPositionals: true,
    options: { help: { type: 'boolean' }, svg: { type: 'boolean' } },
  })
  const usage = 'node cli.js <session.jsonl|-> [candidate.jsonl] [--svg]'
  if (values.help) return console.log(usage)
  if (!files.length || files.length > 2 || (files.every((x) => x === '-') && files.length === 2))
    throw Error('Expected one or two sessions. Use stdin at most once.\n' + usage)
  const a = await read(files[0])
  if (files.length === 1) {
    console.log(values.svg ? svg(a) : JSON.stringify(a, null, 2))
    return
  }
  const b = await read(files[1])
  if (values.svg) return console.log(compareSvg(a, b))
  const diff = {}
  for (const key of [
    'elapsed',
    'busy',
    'serial',
    'parallel',
    'unattributed',
    'calls',
    'errors',
    'p95',
    'tokens',
  ]) {
    diff[key] = a[key] == null || b[key] == null ? null : b[key] - a[key]
  }
  console.log(JSON.stringify({ baseline: a, candidate: b, delta: diff }, null, 2))
}
main().catch((err) => {
  console.error(err.message)
  process.exitCode = 2
})
