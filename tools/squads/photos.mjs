// Player photos from Wikimedia Commons, for players who have a free picture in their own Wikipedia article.
//   node tools/squads/photos.mjs <cache folder> [most players to read] [--have]
// "--have" only uses pictures that were downloaded before.
// Run fetch.mjs and build.mjs with the same cache folder first. Cropping needs a Mac with Apple's command line tools:
// crop.swift finds where the face is, centres on it, and drops pictures without one clear face. It identifies nobody.
// Writes game/public/players and career/data/photos.js, which also holds the credit for every photo.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { call, pages, strip, templates, useCache } from './wiki.mjs'
import { plain, hash } from './names.mjs'

const dir = process.argv[2],
  most = +process.argv[3] || Infinity // the best-rated players come first
if (!dir) throw Error('Usage: photos.mjs <cache folder>')
useCache(dir)
const shots = dir + '/shots',
  cuts = dir + '/cuts',
  at = (p) => new URL(p, import.meta.url),
  pause = (ms) => new Promise((r) => setTimeout(r, ms))
for (const d of [shots, cuts]) mkdirSync(d, { recursive: true })
const src = JSON.parse(readFileSync(at('source.json'))),
  pack = JSON.parse(readFileSync(at('../../game/career/data/england.json'))),
  { default: world } = await import('../../game/career/data/world.js')

// --- Which article belongs to which player --------------------------------------------------------------------------------
const known = new Map([...world.players, ...Object.values(world.nations).flat()].map((r) => [r[0], r[9]]))
const article = new Map()
for (const [t, p] of Object.entries(src.people)) {
  const id = hash(p.t || t)
  if (known.has(id)) article.set(id, t)
}
// Premier League players come from the supplied pack. Club, birthday and name have to agree with the article.
const links = new Map()
for (const t of pack.teams) for (const s of src.clubs[t.id.slice(5)]?.sections || []) if (!/retired|former|notable|century/i.test(s.h)) for (const x of s.list) if (x.link) links.set(x.link, [t.id, x.name])
const lead = await pages([...new Set([...links.keys(), ...article.values()])], { lead: true, log: (t) => process.stdout.write('\rArticles ' + t + '   ') })
const words = (s) => plain(s).split(/[\s-]+/).filter((x) => x.length > 2)
const { birth } = await import('./birth.mjs')
const box = (t) => templates(lead.get(t)?.text || '').find((x) => /^infobox (football|soccer)|^infobox (sportsperson|person|footballer)|^(football|soccer).*infobox/.test(x.name))?.args || {}
let supplied = 0
for (const [link, [club, name]] of links) {
  const b = birth(box(link)['birth date'] || box(link).birth_date),
    k = words(name)
  const p = pack.players.find((p) => p.club === club && b && p.born === b && words(p.name).some((x) => k.includes(x)))
  if (!p) continue
  if (p.photo) supplied++
  else article.set(p.id, link)
}
// --- Their pictures -----------------------------------------------------------------------------------------------------------
const file = (s) => strip((s || '').replace(/\[\[|\]\]/g, '').split('|')[0]).replace(/^(file|image):/i, '').replaceAll('_', ' ').trim()
const value = (id) => known.get(id) ?? pack.players.find((p) => p.id === id)?.abi ?? 0
const list = [...article].map(([id, t]) => [id, file(box(t).image)]).filter(([, f]) => /\.(jpe?g|png|webp)$/i.test(f)).sort((a, b) => value(b[0]) - value(a[0])).slice(0, most)
console.log('\n' + article.size + ' players with an article, ' + list.length + ' with a picture, ' + supplied + ' keep their supplied photo')
const metaFile = dir + '/photo-info.json',
  info = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {}
const FREE = /^(public domain|cc0|cc by(-sa)? \d)/i
// About 75 pictures a minute. When Wikimedia asks for a break, everything waits as long as it says.
const GAP = 800
let next = 0,
  halt = 0
async function turn() {
  do {
    const slot = Math.max(Date.now(), next, halt)
    next = slot + GAP
    await pause(slot - Date.now())
  } while (Date.now() < halt)
}
async function grab(f) {
  const x = info[f],
    out = shots + '/' + createHash('sha1').update(f).digest('hex')
  if (!x?.url || !FREE.test(x.lic) || existsSync(out)) return
  if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//.test(x.url)) throw Error('Unexpected address: ' + x.url)
  for (let tries = 0; tries < 6; tries++) {
    await turn()
    // The time limit covers the whole picture, so a dropped connection is tried again instead of waiting forever.
    const r = await fetch(x.url, { headers: { 'User-Agent': 'squad-import-script/1.0' }, signal: AbortSignal.timeout(30000) }).catch(() => null),
      body = r?.ok && /^image\//.test(r.headers.get('content-type')) ? await r.arrayBuffer().catch(() => null) : null
    if (body) {
      writeFileSync(out + '.part', Buffer.from(body))
      renameSync(out + '.part', out)
      return
    }
    if (r?.status === 404) return
    const rest = Math.max(3000 * (tries + 1), 1000 * (+r?.headers.get('retry-after') || 0))
    if (rest > 20000) console.log('\nWikimedia asks for a break of ' + Math.round(rest / 60000) + ' minutes')
    if (r?.status === 429 || r?.status === 503) halt = Math.max(halt, Date.now() + rest)
    else await pause(rest)
  }
}
const files = [...new Set(list.map((x) => x[1]))]
for (let i = 0; i < files.length && !process.argv.includes('--have'); i += 50) {
  const batch = files.slice(i, i + 50),
    ask = batch.filter((f) => !(f in info))
  if (ask.length) {
    const j = await call({ action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '250', iiextmetadatafilter: 'LicenseShortName|Artist', titles: ask.map((f) => 'File:' + f).join('|') }, 'commons.wikimedia.org')
    const from = new Map((j.query.normalized || []).map((n) => [n.to, n.from.replace(/^File:/, '')]))
    for (const f of ask) info[f] = 0 // not on Commons, so not free
    for (const p of j.query.pages) {
      const x = p.imageinfo?.[0]
      if (x) info[from.get(p.title) || p.title.slice(5)] = { title: p.title.slice(5), url: (x.thumburl || x.url).split('?')[0], lic: strip(x.extmetadata?.LicenseShortName?.value), by: strip(x.extmetadata?.Artist?.value).slice(0, 140) }
    }
    writeFileSync(metaFile, JSON.stringify(info))
  }
  // Two at a time keeps the load on Wikimedia low.
  const queue = [...batch]
  await Promise.all([0, 1].map(async () => { while (queue.length) await grab(queue.shift()) }))
  process.stdout.write('\rPictures ' + Math.min(files.length, i + 50) + '/' + files.length + '   ')
}
// --- Crop and write ---------------------------------------------------------------------------------------------------------------
const tool = dir + '/crop'
execFileSync('swiftc', ['-O', at('crop.swift').pathname, '-o', tool])
const usable = list.filter(([, f]) => info[f]?.url && FREE.test(info[f].lic)),
  name = (id) => id.replace('player:pl:', 'pl-') + '.avif',
  source = (f) => shots + '/' + createHash('sha1').update(f).digest('hex')
const jobs = usable.filter(([, f]) => existsSync(source(f)))
writeFileSync(dir + '/crop.tsv', jobs.map(([id, f]) => source(f) + '\t' + cuts + '/' + name(id)).join('\n'))
const results = execFileSync(tool, [dir + '/crop.tsv', '112', '0.55', 'public.avif'], { maxBuffer: 1 << 28 }).toString().trim().split('\n').map((l) => l.split('\t')[1])
const LICENCES = [],
  rows = {},
  tally = {}
const target = at('../../game/public/players/')
mkdirSync(target, { recursive: true })
const keep = new Set()
jobs.forEach(([id, f], i) => {
  const state = results[i].split(' ')[0]
  tally[state] = (tally[state] || 0) + 1
  if (state !== 'ok') return
  const x = info[f]
  if (!LICENCES.includes(x.lic)) LICENCES.push(x.lic)
  rows[id.replace('player:pl:', 'pl-')] = [x.title, x.by.replace(/^(unknown author ?)+$/i, '') || 0, LICENCES.indexOf(x.lic)]
  writeFileSync(new URL(name(id), target), readFileSync(cuts + '/' + name(id)))
  keep.add(name(id))
})
for (const f of readdirSync(target)) if (!keep.has(f)) unlinkSync(new URL(f, target))
writeFileSync(at('../../game/career/data/photos.js'), '// Generated by tools/squads/photos.mjs. Do not edit.\n// player: [file on Wikimedia Commons, author, licence]\nconst files = JSON.parse(' + JSON.stringify(JSON.stringify(rows)) + ')\nconst licences = ' + JSON.stringify(LICENCES) + `
const key = (id) => (id?.startsWith('r:') ? id.slice(2) : id?.startsWith('x:') ? id.split(':')[2] : id?.startsWith('player:pl:') ? 'pl-' + id.slice(10) : '')
export const photoOf = (id) => (files[key(id)] ? 'players/' + key(id) + '.avif' : null)
const slug = (l) => /^CC BY/.test(l) && l.toLowerCase().replace('cc ', '').split(' ')
export function creditOf(id) {
  const f = files[key(id)]
  if (!f) return null
  const l = licences[f[2]],
    s = slug(l)
  return { by: f[1] || 'Unknown author', licence: l, page: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f[0].replaceAll(' ', '_')), terms: s ? 'https://creativecommons.org/licenses/' + s[0] + '/' + s[1] + '/' + (s[2] ? s[2] + '/' : '') : null }
}
export const PHOTOS = Object.keys(files).length
`)
console.log('\nOn Commons under a free licence: ' + usable.length + ' of ' + list.length + '. Crops:', tally)
