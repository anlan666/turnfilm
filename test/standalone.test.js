'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { Script } = require('node:vm')
const { createHash } = require('node:crypto')
const { bundle } = require('../scripts/standalone.js')
const output = bundle()

test('portable HTML includes the license, styles and icon without linked runtime files', () => {
  assert.equal(output, bundle())
  assert.match(output.slice(0, 1024), /<meta charset="utf-8"/)
  assert.doesNotMatch(output, /og:image|twitter:image|social\.png/)
  assert.match(output, /MIT License\s+Copyright/)
  assert.match(output, /<style>[\s\S]*?<\/style>/)
  assert.match(output, /href="data:image\/svg\+xml;base64,/)
  assert.doesNotMatch(
    output,
    /<(?:script|img|audio|video|source)\b[^>]*\ssrc=|<link rel="stylesheet"/i,
  )
  assert.doesNotMatch(output, /@import\s|url\(\s*["']?https?:/i)
})

test('every embedded script compiles and matches the declared content policy', () => {
  const policy = output.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1]
  assert.ok(policy.includes("connect-src 'none'"))
  const scripts = [...output.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  assert.equal(scripts.length, 3)
  const hashes = scripts.map(([, body]) => {
    new Script(body)
    return "'sha256-" + createHash('sha256').update(body).digest('base64') + "'"
  })
  assert.equal(policy.match(/script-src ([^;]+)/)[1], hashes.join(' '))
})
