import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'
// Usage: node offline.mjs [output file] [build folder]
const out = process.argv[2] || 'Touchline-Career.html'
const base = (process.argv[3] || 'dist').replace(/\/?$/, '/')
const mime = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.avif': 'image/avif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}
function data(path) {
  return (
    'data:' +
    mime[extname(path)] +
    ';base64,' +
    readFileSync(base + path).toString('base64')
  )
}
const images = { 'mark.svg': data('mark.svg') }
for (const dir of ['clubs', 'stadiums', 'badges', 'players']) {
  for (const file of readdirSync(base + dir)) {
    const path = dir + '/' + file
    images[path] = data(path)
  }
}
const html = readFileSync(base + 'index.html', 'utf8')
  .replace('./mark.svg', images['mark.svg'])
  .replace(
    /<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/,
    (_, file) => {
      const css = readFileSync(base + file, 'utf8').replace(
        /url\(\.\/([^)]+)\)/g,
        (_, font) => 'url(' + data('assets/' + font) + ')',
      )
      return '<style>' + css + '</style>'
    },
  )
  .replace(
    /<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/,
    (_, file) => {
      const script = readFileSync(base + file, 'utf8').replaceAll(
        '</script',
        '<\\/script',
      )
      return (
        '<script type="module">window.touchlineMedia=' +
        JSON.stringify(images) +
        ';\n' +
        script +
        '\n</script>'
      )
    },
  )
const licenses = readFileSync('LICENSES.txt', 'utf8').replaceAll('--', '–')
writeFileSync(out, html + '\n<!--' + licenses + '-->')
