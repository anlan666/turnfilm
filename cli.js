#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const { createInterface } = require('node:readline')
const { create, svg } = require('./docs/core.js')
async function main() {
  const args = process.argv.slice(2)
  if (args.includes('--help')) {
    console.log('node cli.js <session.jsonl|-> [--svg]')
    return
  }
  const files = args.filter((x) => x !== '--svg')
  if (files.length !== 1) throw Error('Expected one JSONL file or - for stdin. See --help.')
  const input = files[0] === '-' ? process.stdin : fs.createReadStream(files[0])
  const session = create()
  for await (const line of createInterface({ input, crlfDelay: Infinity })) session.add(line)
  const result = session.finish()
  console.log(args.includes('--svg') ? svg(result) : JSON.stringify(result, null, 2))
}
main().catch((err) => {
  console.error(err.message)
  process.exitCode = 2
})
