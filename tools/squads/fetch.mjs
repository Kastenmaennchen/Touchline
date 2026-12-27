// Step 1 of 2. Reads squads, managers and player facts from Wikipedia into tools/squads/source.json.
//   node tools/squads/fetch.mjs [cache folder] [--fresh]
// Needs a connection. Run build.mjs afterwards. Text on Wikipedia is CC BY-SA 4.0; only facts are kept here.
import { existsSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { CLUB_PAGES, NATION_PAGES } from './pages.mjs'
import { NATIONS } from '../../game/career/data/nations.js'
import { useCache, pages, templates, strip, linkOf, firstTeam } from './wiki.mjs'
import { birth } from './birth.mjs'
import { spoken } from './positions.mjs'

const here = new URL('.', import.meta.url).pathname
if (process.argv[2]) {
  // "--fresh" forgets the pages of an earlier run, so everything is read again.
  if (process.argv.includes('--fresh') && existsSync(process.argv[2])) for (const f of readdirSync(process.argv[2])) if (/^[0-9a-f]{40}\.json$/.test(f)) unlinkSync(process.argv[2] + '/' + f)
  useCache(process.argv[2])
}
const log = (label) => (t) => process.stdout.write('\r' + label + ' ' + t + '      ')

const clubText = await pages(Object.values(CLUB_PAGES), { size: 20, log: log('Clubs') })
const natTitle = (n) => NATION_PAGES[n.code] || n.name + ' national football team'
const natText = await pages(NATIONS.map(natTitle), { size: 10, log: log('Nations') })

// Players grouped by the heading they appear under. The first item is the current squad on almost every page.
function sections(text) {
  const heads = [...text.matchAll(/^(={2,6})[ \t]*(.+?)[ \t]*\1/gm)].map((h) => [h.index, strip(h[2])]),
    out = []
  for (const t of templates(text)) {
    if (!/^(?:e?fs|football squad|extended football squad|nat fs|nat fs g|nat fs r|national football squad|national football squad (?:goalscorer )?|nat fs [a-z]) ?player2?$/.test(t.name.replace(/\s+/g, ' '))) continue
    const h = heads.filter((x) => x[0] < t.at).at(-1)?.[1] || ''
    if (out.at(-1)?.h !== h) out.push({ h, list: [] })
    const a = t.args
    if (!a.name) continue
    // {{sortname|First|Last|Article|dab=...}} is a link in disguise
    const s = /\{\{\s*sort ?name/i.test(a.name) && templates(a.name).find((x) => /^sort ?name$/.test(x.name))?.args
    if (s) {
      const full = strip(s[1]) + ' ' + strip(s[2])
      a.name = '[[' + (s[3] || full + (s.dab ? ' (' + s.dab + ')' : '')) + '|' + full + ']]'
      if (s.nolink) a.name = full
    }
    const row = { ...(s ? { late: 1 } : {}), no: strip(a.no) || null, nat: strip(a.nat), pos: strip(a.pos).toUpperCase(), name: strip(a.name).replace(/\s*\(.*$/, ''), link: linkOf(a.name) }
    if (a.first && a.last && !row.name) row.name = strip(a.first + ' ' + a.last)
    if (a.other) Object.assign(row, { other: strip(a.other), from: linkOf(a.other.match(/(?:from|at|to)\s*(?:\{\{[^{}]*\}\}\s*)*(\[\[[\s\S]*)/i)?.[1] || '') })
    if (a.caps) row.caps = +strip(a.caps).replace(/\D.*/, '') || 0
    if (a.goals) row.goals = +strip(a.goals).replace(/\D.*/, '') || 0
    if (a.club) Object.assign(row, { club: strip(a.club), clubLink: linkOf(a.club) })
    if (a.age) row.age = birth(a.age)
    out.at(-1).list.push(row)
  }
  return out.filter((s) => s.list.length)
}
const infobox = (text, re) => templates(text).find((t) => re.test(t.name))?.args || {}

const source = { read: new Date().toISOString().slice(0, 10), clubs: {}, nations: {}, people: {} }
const wanted = new Set()
for (const [id, title] of Object.entries(CLUB_PAGES)) {
  const p = clubText.get(title)
  if (!p) {
    console.log('\nNo article: ' + id + ' ' + title)
    continue
  }
  const box = infobox(p.text, /^infobox (football|soccer) club|^(football|soccer) club infobox/),
    boss = box.manager || box.coach || box['head coach'] || box.mgr || ''
  source.clubs[id] = { title: p.title, at: p.at.slice(0, 10), manager: strip(boss.split(/<br|\{\{efn|\{\{refn/i)[0]).split('(')[0].trim() || null, managerLink: linkOf(boss), ground: strip(box.ground || box.stadium), capacity: +(strip(box.capacity).replace(/,/g, '').match(/\d{3,6}/) || [0])[0], sections: sections(p.text) }
  if (source.clubs[id].managerLink) wanted.add(source.clubs[id].managerLink)
  for (const s of firstTeam(source.clubs[id].sections)) for (const x of s.list) if (x.link && !x.late) wanted.add(x.link)
}
for (const n of NATIONS) {
  const p = natText.get(natTitle(n))
  if (!p) {
    console.log('\nNo article: ' + n.name)
    continue
  }
  const box = infobox(p.text, /^infobox national (football|soccer) team/)
  source.nations[n.code] = { title: p.title, at: p.at.slice(0, 10), coach: strip((box.coach || box['head coach'] || '').split(/<br|\{\{efn/i)[0]) || null, sections: sections(p.text) }
  for (const x of source.nations[n.code].sections[0]?.list || []) if (x.link && !x.late) wanted.add(x.link)
}
const early = new Set(wanted)
console.log('\n' + wanted.size + ' people')
// Read last, so that earlier batches can still come from the cache after a change here.
for (const c of Object.values(source.clubs)) for (const s of firstTeam(c.sections)) for (const x of s.list) if (x.late && x.link && !early.has(x.link)) wanted.add(x.link)
const people = await pages([...wanted], { lead: true, log: log('People') })
for (const [t, p] of people) {
  const box = infobox(p.text, /^infobox (football|soccer) (biography|player)|^infobox (footballer|sportsperson|person)/)
  const row = { t: p.title === t ? undefined : p.title, b: birth(box['birth date'] || box.birth_date) || undefined, h: height(box.height) || undefined, p: strip((box.position || '').replace(/<br[^>]*>/g, ', ')) || undefined, d: strip(p.text.match(/\{\{\s*short description\s*\|([^{}|]*)/i)?.[1]) || undefined }
  const spell = (k, team, caps, goals) => {
    const out = []
    for (let i = 1; i < 40; i++) {
      const name = strip(box[team + i])
      if (!name) continue
      out.push([strip(box[k + i]), name.replace(/^→\s*/, '→ '), +(strip(box[caps + i]).match(/\d+/) || [0])[0], +(strip(box[goals + i]).match(/\d+/) || [0])[0]])
    }
    return out.length ? out : undefined
  }
  const said = spoken(strip(p.text.replace(/\{\{\s*infobox[\s\S]*?\n\}\}/i, '')))
  if (said.length) row.q = said
  row.c = spell('years', 'clubs', 'caps', 'goals')
  row.n = spell('nationalyears', 'nationalteam', 'nationalcaps', 'nationalgoals')
  source.people[t] = row
}
function height(s = '') {
  const t = templates(s).find((x) => /height|convert/.test(x.name)),
    v = t ? (+t.args.m || (+t.args.cm || 0) / 100 || (t.args[2] === 'm' ? +t.args[1] : t.args[2] === 'cm' ? +t.args[1] / 100 : 0) || (+(t.args.ft || 0) * 12 + +(t.args.in || 0)) * 0.0254) : +(strip(s).match(/([12]\.\d{1,2})\s*m/) || [])[1]
  return v > 1.45 && v < 2.15 ? Math.round(v * 100) : 0
}
writeFileSync(here + 'source.json', JSON.stringify(source))
const all = Object.values(source.people)
console.log('\nSaved. Born ' + all.filter((p) => p.b).length + ', position ' + all.filter((p) => p.p).length + ', height ' + all.filter((p) => p.h).length + ' of ' + all.length)
