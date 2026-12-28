// More player photos: for players whose own Wikipedia article has no usable picture.
//   node tools/squads/photos-more.mjs <cache folder> [--find] [--write]
// "--find" searches and crops (slow, continues where it stopped), "--write" adds the results to the game.
// Run photos.mjs first. Looks at files in the player's own category on Wikimedia Commons whose name
// contains his surname, newest first. The category has to carry his year of birth. Only free licences. crop.swift keeps a picture only if it shows one clear face.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { call, strip, useCache } from './wiki.mjs'
import { hash, plain } from './names.mjs'

const dir = process.argv[2]
if (!dir) throw Error('Usage: photos-more.mjs <cache folder> --find | --write')
useCache(dir)
const at = (p) => new URL(p, import.meta.url),
  shots = dir + '/shots-more',
  cuts = dir + '/cuts-more',
  notes = dir + '/photos-more.json',
  pause = (ms) => new Promise((r) => setTimeout(r, ms))
for (const d of [shots, cuts]) mkdirSync(d, { recursive: true })
const { photoOf, PHOTOS } = await import('../../game/career/data/photos.js'),
  { start } = await import('../../game/career/test/helpers.js'),
  { pages } = await import('./wiki.mjs'),
  { birth } = await import('./birth.mjs'),
  { templates } = await import('./wiki.mjs')
const src = JSON.parse(readFileSync(at('source.json'))),
  done = existsSync(notes) ? JSON.parse(readFileSync(notes)) : {}
const save = () => (writeFileSync(notes + '.part', JSON.stringify(done)), renameSync(notes + '.part', notes))
const FREE = /^(public domain|cc0|cc by(-sa)? \d)/i

async function find() {
  const w = start(),
    club = (p) => w.clubs[p.loan ? p.loan.to : p.club],
    title = new Map()
  for (const [t, p] of Object.entries(src.people)) title.set('r:' + hash(p.t || t), t)
  // Premier League players come from another list. Club, birthday and name have to agree with the article.
  const links = new Map()
  for (const c of Object.values(w.clubs).filter((c) => c.id.startsWith('club:pl:'))) for (const s of src.clubs[c.id.slice(5)]?.sections || []) if (!/retired|former|notable|century/i.test(s.h)) for (const x of s.list) if (x.link) links.set(x.link, [c.id, x.name])
  const lead = await pages([...links.keys()], { lead: true }),
    words = (s) => plain(s).split(/[\s-]+/).filter((x) => x.length > 2),
    box = (t) => templates(lead.get(t)?.text || '').find((x) => /infobox (football|soccer)|^infobox (sportsperson|person)/.test(x.name))?.args || {}
  for (const [link, [id, name]] of links) {
    const b = birth(box(link)['birth date'] || box(link).birth_date),
      p = Object.values(w.players).find((p) => (p.club === id || club(p)?.id === id) && b && p.born === b && words(p.name).some((x) => words(name).includes(x)))
    if (p) title.set(p.id, link)
  }
  const order = ['eng-1', 'esp-1', 'ita-1', 'ger-1', 'fra-1', 'feed-esp-1', 'feed-ita-1', 'feed-ger-1', 'feed-fra-1', 'eng-2', 'eu', 'eng-3', 'world', 'eng-4'],
    rank = (p) => (order.indexOf(club(p)?.league || club(p)?.group) + 1 || 99) * 100 - p.pot
  const list = Object.values(w.players).filter((p) => !p.photo && !photoOf(p.id) && title.has(p.id) && !(p.id in done) && rank(p) < 9000).sort((a, b) => rank(a) - rank(b))
  console.log(list.length + ' players to look up')
  execFileSync('swiftc', ['-O', at('crop.swift').pathname, '-o', dir + '/crop'])
  let got = 0
  for (let i = 0; i < list.length; i += 16) {
    const part = list.slice(i, i + 16),
      // A category named like the article or the player. It has to carry his year of birth, so a namesake is never used.
      ask = new Map(part.map((p) => [p.id, [...new Set([title.get(p.id), title.get(p.id).replace(/ \(.*\)$/, ''), p.name])]])),
      found = new Map()
    for (let more = {}; more; ) {
      const j = await call({ action: 'query', prop: 'categories', cllimit: 'max', titles: [...new Set([...ask.values()].flat())].slice(0, 50).map((n) => 'Category:' + n).join('|'), ...more }, 'commons.wikimedia.org')
      for (const x of j.query.pages) if (!x.missing) found.set(x.title.slice(9), [...(found.get(x.title.slice(9)) || []), ...(x.categories || []).map((c) => c.title)])
      more = j.continue || null
    }
    for (const p of part) {
      const cat = ask.get(p.id).find((n) => found.get(n[0].toUpperCase() + n.slice(1))?.some((c) => c === 'Category:' + p.born.slice(0, 4) + ' births'))
      const names = words(p.name).slice(-2),
        files = []
      const take = (x, first) => {
        const f = x.title.replace(/^File:/, ''),
          m = x.imageinfo?.[0],
          v = (k) => strip(m?.extmetadata?.[k]?.value || '')
        if (!m?.thumburl || !/^image\/(jpeg|png|webp)/.test(m.mime) || !FREE.test(v('LicenseShortName')) || m.width < 180) return
        if (!first && !names.some((n) => plain(f).includes(n))) return
        // Team pictures, signatures and shirts are no portraits
        // Two people in the name: the face could be the other one
        if (/ (and|&|und|et|amb) |handshake|tackl|challeng/i.test(f)) return
        if (/signature|autogra|shirt|jersey|trikot|team|squad|mural|statue|celebrat|group/i.test(f)) return
        files.push({ f, url: m.thumburl.split('?')[0], lic: v('LicenseShortName'), by: v('Artist').slice(0, 140), when: v('DateTimeOriginal').match(/\d{4}/)?.[0] || '0', first, crop: /cropped/i.test(f) })
      }
      const fields = { prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '330', iiextmetadatafilter: 'LicenseShortName|Artist|DateTimeOriginal' }
      if (cat) for (const x of (await call({ action: 'query', generator: 'categorymembers', gcmtitle: 'Category:' + cat, gcmtype: 'file', gcmlimit: '50', ...fields }, 'commons.wikimedia.org')).query?.pages || []) take(x, false)
      const seen = new Set(),
        tryList = files.filter((x) => !seen.has(x.f) && seen.add(x.f)).sort((a, b) => b.first - a.first || b.crop - a.crop || b.when - a.when).slice(0, 5)
      done[p.id] = 0
      for (const x of tryList) {
        if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//.test(x.url)) continue
        const shot = shots + '/' + createHash('sha1').update(x.f).digest('hex')
        if (!existsSync(shot)) {
          await pause(850)
          const r = await fetch(x.url, { headers: { 'User-Agent': 'squad-import-script/1.0' }, signal: AbortSignal.timeout(30000) }).catch(() => null)
          if (r?.status === 429) {
            const rest = Math.max(60, +r.headers.get('retry-after') || 0)
            console.log('Wikimedia asks for a break of ' + rest + ' seconds')
            await pause(rest * 1000 + 2000)
          }
          if (!r?.ok || !/^image\//.test(r.headers.get('content-type'))) continue
          writeFileSync(shot, Buffer.from(await r.arrayBuffer()))
        }
        const key = p.id.startsWith('r:') ? p.id.slice(2) : 'pl-' + p.id.slice(10),
          job = dir + '/crop-more.tsv'
        writeFileSync(job, shot + '\t' + cuts + '/' + key + '.avif')
        if (execFileSync(dir + '/crop', [job, '112', '0.55', 'public.avif']).toString().trim().split('\t')[1]?.startsWith('ok')) {
          done[p.id] = { key, name: p.name, title: x.f, by: x.by.replace(/^(unknown author ?)+$/i, ''), lic: x.lic, when: x.when, first: x.first ? 1 : 0, club: club(p)?.league || club(p)?.group }
          got++
          break
        }
      }
    }
    save()
    console.log(Math.min(list.length, i + 16) + ' of ' + list.length + ', found ' + got)
  }
}
// Adds the crops and their credits to the game's photo list.
function write() {
  const file = at('../../game/career/data/photos.js'),
    lines = readFileSync(file, 'utf8').split('\n'),
    a = lines.findIndex((l) => l.startsWith('const files = JSON.parse(')),
    b = lines.findIndex((l) => l.startsWith('const licences = ')),
    files = JSON.parse(JSON.parse(lines[a].slice('const files = JSON.parse('.length, -1))),
    licences = JSON.parse(lines[b].slice('const licences = '.length)),
    skip = new Set(existsSync(at('photos-skip.json')) ? JSON.parse(readFileSync(at('photos-skip.json'))) : [])
  let n = 0
  for (const x of Object.values(done)) {
    if (!x || skip.has(x.key) || files[x.key] || / (and|&|und|et|amb) /i.test(x.title)) continue
    if (!licences.includes(x.lic)) licences.push(x.lic)
    files[x.key] = [x.title, x.by || 0, licences.indexOf(x.lic)]
    writeFileSync(at('../../game/public/players/' + x.key + '.avif'), readFileSync(cuts + '/' + x.key + '.avif'))
    n++
  }
  lines[a] = 'const files = JSON.parse(' + JSON.stringify(JSON.stringify(files)) + ')'
  lines[b] = 'const licences = ' + JSON.stringify(licences)
  writeFileSync(file, lines.join('\n'))
  console.log(n + ' photos added to ' + PHOTOS)
}
if (process.argv.includes('--find')) await find()
if (process.argv.includes('--write')) write()
