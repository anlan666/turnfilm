'use strict'
// Emit a portable copy from the checked-in sources. No bundler or install step.
const path = require('node:path')
const { readFileSync } = require('node:fs')
const { createHash } = require('node:crypto')
const root = path.join(__dirname, '..')
const read = (file) => readFileSync(path.join(root, file), 'utf8').replace(/\r\n?/g, '\n')
const source = (name) => read('docs/' + name)
function bundle() {
  let page = source('index.html').replace(
    /    <!-- social-preview -->[\s\S]*?<!-- \/social-preview -->\n/,
    '',
  )
  const license = read('LICENSE').trim()
  const icon = Buffer.from(source('icon.svg')).toString('base64')
  const style = source('style.css')
  const allowed = ['core.js', 'language.js', 'app.js']
  const hashes = []
  if (/<!--|-->/i.test(license) || /<\/style/i.test(style)) throw Error('Unexpected closing tag')
  page = page
    .replace('<body>', () => '<body>\n<!--\n' + license + '\n-->')
    .replace('href="icon.svg"', () => 'href="data:image/svg+xml;base64,' + icon + '"')
    .replace(
      /<link rel="stylesheet" href="style\.css"\s*\/?>/,
      () => '<style>' + style + '</style>',
    )
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
      if (file !== allowed[hashes.length]) throw Error('Unexpected script order: ' + file)
      const script = source(file)
      if (/<\/script|<!--/i.test(script)) throw Error('Unexpected HTML inside ' + file)
      const hash = createHash('sha256').update(script).digest('base64')
      hashes.push("'sha256-" + hash + "'")
      return '<script>' + script + '</script>'
    })
  if (
    hashes.length !== allowed.length ||
    !page.includes("script-src 'self'") ||
    !page.includes('<style>') ||
    !page.includes('href="data:image/svg+xml;base64,') ||
    !page.includes(license)
  ) {
    throw Error('Review index.html before bundling')
  }
  return page.replace("script-src 'self'", () => 'script-src ' + hashes.join(' '))
}
if (require.main === module) process.stdout.write(bundle())
module.exports = { bundle }
