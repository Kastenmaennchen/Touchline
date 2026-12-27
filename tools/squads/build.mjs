// Step 2 of 2. Turns tools/squads/source.json into game/career/data/world.js.
//   node tools/squads/build.mjs [source.json]
// Names, numbers, birth dates, nationalities, heights, caps and managers are facts from the source.
// Ability is a TOUCHLINE ESTIMATE from club level, playing time, earlier clubs and international caps, with
// hand-set values for well-known players in stars.mjs.
import { readFileSync, writeFileSync } from 'node:fs'
import { NATIONS, WORLD_CLUBS } from '../../game/career/data/nations.js'
import * as C from '../../game/career/data/clubs.js'
import { firstTeam } from './wiki.mjs'
import { STARS, PLACES } from './stars.mjs'
import { plain, hash } from './names.mjs'
import { spots } from './positions.mjs'

const at = (p) => new URL(p, import.meta.url)
const file = process.argv[2]?.endsWith('.json') ? process.argv[2] : at('source.json')
const src = JSON.parse(readFileSync(file)),
  pack = JSON.parse(readFileSync(at('../../game/career/data/england.json')))
const NOW = Date.parse(src.read) / 31557600000 + 1970,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  r1 = (v) => Math.round(v * 10) / 10
const report = { dup: [], odd: new Set() }

// --- Clubs ---------------------------------------------------------------------------------------------------------------
const all = [...C.championship, ...C.leagueOne, ...C.leagueTwo, ...C.nonLeague, ...C.spain, ...C.germany, ...C.italy, ...C.france, ...Object.values(C.feeders).flat(), ...C.europe, ...WORLD_CLUBS]
const clubs = new Map(all.map((c) => [c.id, c]))
for (const t of pack.teams) clubs.set(t.id, { ...C.premier[t.abbr], ...t })
const byTitle = new Map(),
  level = new Map()
const bare = (s) => plain(s).replace(/\(.*?\)/g, '').replace(/[.\-–]/g, ' ').replace(/\b(f ?c|c ?f|a ?c|s ?c|a ?f ?c|s ?s ?c|u ?s|a ?s|r ?c|s ?v|s ?k|f ?k|s ?s|k ?f|s ?l|bk|if|ff|bc|cd|ud|sd|rcd|ca|vfb|vfl|tsg|fsv|gnk|hnk|nk|pfc|cfc|calcio|football|club|1|04|05|07|98|1909|1907|1899|1913|96|63|29)\b/g, ' ').replace(/\s+/g, ' ').trim()
for (const [id, x] of Object.entries(src.clubs)) {
  const c = clubs.get('club:' + id)
  if (!c) continue
  byTitle.set(x.title, c.id)
  for (const n of [c.name, x.title]) level.set(bare(n), c.strength)
}
for (const [a, b] of Object.entries({ 'manchester united': 81, 'manchester city': 86, 'newcastle united': 79, 'leeds united': 77, 'nottingham forest': 78, 'tottenham hotspur': 80, 'west ham united': 75, rangers: 73, 'deportivo la coruna': 72, 'athletic bilbao': 80, milan: 83, internazionale: 87, 'sporting cp': 82, monchengladbach: 75, 'red bull salzburg': 75, monza: 70, 'olympique marseille': 81, 'saint etienne': 69 })) if (!level.has(a)) level.set(a, b)
const reserve = /\s(b|c|ii|iii|u ?\d\d|next gen|futuro|castilla|atletic|jong.*|reserves?|2|primavera)$/
function clubLevel(name) {
  let n = bare(name.replace(/^→\s*/, '').replace(/\(loan\)/i, '')),
    minus = 0
  if (/^jong /.test(n)) [n, minus] = [n.slice(5), 17]
  if (reserve.test(n)) [n, minus] = [n.replace(reserve, ''), 17]
  return level.has(n) ? Math.max(38, level.get(n) - minus) : null
}

// --- Nationalities ----------------------------------------------------------------------------------------------------------
const codes = new Set(NATIONS.map((n) => n.code)),
  natName = new Map(NATIONS.map((n) => [plain(n.name), n.code]))
const fix = { NGR: 'NGA', KVX: 'KOS', LAT: 'LVA', LIT: 'LTU', SER: 'SRB', YUG: 'SRB', ROM: 'ROU', DRC: 'COD', SLO: 'SVN', SPA: 'ESP', JAP: 'JPN', CUR: 'CUW', TGO: 'TOG', MAD: 'MAD', EQG: 'GEQ', GIN: 'GUI', SWI: 'SUI', CHE: 'SUI', GRC: 'GRE', CHL: 'CHI', PRY: 'PAR', BGR: 'BUL', FJI: 'FIJ', GMB: 'GAM', MRT: 'MTN', NIG: 'NIG', CHD: 'CHA', HOL: 'NED', GBR: 'ENG', UK: 'ENG', PRT: 'POR', DEU: 'GER', HRV: 'CRO', DNK: 'DEN', NLD: 'NED', URY: 'URU', CRI: 'CRC', IRI: 'IRN', SAU: 'KSA', ALG: 'ALG', DZA: 'ALG', ZAF: 'RSA', MLD: 'MDA', PLS: 'PLE', TPE: 'TPE' }
for (const [k, v] of Object.entries({ 'ivory coast': 'CIV', "cote d'ivoire": 'CIV', ireland: 'IRL', 'democratic republic of the congo': 'COD', russia: 'RUS', chad: 'CHA', 'antigua and barbuda': 'ATG', 'st. kitts and nevis': 'SKN', usa: 'USA', 'united states': 'USA', turkiye: 'TUR', 'czech republic': 'CZE', korea: 'KOR', 'south korea': 'KOR', 'the gambia': 'GAM', uae: 'UAE', 'sierra leone': 'SLE' })) natName.set(k, v)
function nation(s, club) {
  const t = (s || '').trim()
  if (/^[A-Z]{3}$/.test(t)) return fix[t] || t
  const n = natName.get(plain(t))
  if (!n && t) report.odd.add(t)
  return n || fix[t.toUpperCase()] || (clubs.get(club)?.nation?.length === 3 ? clubs.get(club).nation.toUpperCase() : 'ENG')
}

// --- Positions -----------------------------------------------------------------------------------------------------------------
const BROAD = { GK: 'GK', DF: 'DF', MF: 'MF', FW: 'FW', DEF: 'DF', MID: 'MF', FWD: 'FW', ATT: 'FW' }
const placed = new Map(Object.entries(PLACES).map(([k, v]) => [plain(k), v]))
// Fact box first, then the opening text. A broad word is dropped once a precise one from the same group is known.
const GROUP = { DF: ['CB', 'RB', 'LB', 'FB'], FB: ['RB', 'LB'], MF: ['CM', 'DM', 'AM'], WG: ['RW', 'LW'], FW: ['ST'] }
const allSpots = (P) => {
  const list = [...new Set([...spots(P.p || ''), ...(P.q || [])])]
  return list.filter((s) => !GROUP[s]?.some((x) => list.includes(x)))
}
// Broad groups become one of the ten positions using height, shirt number and what the squad is short of.
function settle(list) {
  for (const p of list) p.spots = placed.get(plain(p.name)) || p.spots
  const n = {}
  const add = (k) => (n[k] = (n[k] || 0) + 1)
  const TARGET = { GK: 3, RB: 2, CB: 4, LB: 2, DM: 2, CM: 4, AM: 2, RW: 2, LW: 2, ST: 3 }
  const short = (options, p) => [...options].sort((a, b) => (n[a] || 0) / TARGET[a] - (n[b] || 0) / TARGET[b] + bias(p, b) - bias(p, a))[0]
  const like = { RB: [2, 12, 22], LB: [3, 13, 23], CB: [4, 5, 15], DM: [6, 16], CM: [8, 18], AM: [10, 20], RW: [7, 17], LW: [11, 21], ST: [9, 19] }
  const bias = (p, pos) => (like[pos]?.includes(+p.no) ? 0.35 : 0) + (p.h ? (pos === 'CB' ? (p.h - 184) * 0.06 : pos === 'RB' || pos === 'LB' ? (181 - p.h) * 0.04 : pos === 'ST' ? (p.h - 181) * 0.04 : pos === 'RW' || pos === 'LW' ? (178 - p.h) * 0.03 : 0) : 0)
  const wide = { DF: ['CB', 'RB', 'LB'], FB: ['RB', 'LB'], MF: ['CM', 'DM', 'AM'], WG: ['RW', 'LW'], FW: ['ST', 'RW', 'LW'] }
  const exact = (x) => TARGET[x]
  for (const p of list) if (exact(p.spots[0])) add((p.pos = p.spots[0]))
  for (const p of list) {
    if (p.pos) continue
    const [a, b] = p.spots
    // "Forward, winger" is a wide player. "Defender, right-back" is a right-back.
    if (exact(b) && wide[a]?.includes(b)) p.pos = b
    else if (a === 'FW' && b === 'WG') p.pos = short(['RW', 'LW'], p)
    else if (a === 'FW') p.pos = (n.ST || 0) < 4 ? 'ST' : short(['ST', 'RW', 'LW'], p)
    else if (a === 'MF') p.pos = b === 'WG' ? short(['RW', 'LW'], p) : short(['CM', 'CM', 'DM', 'AM'], p)
    else p.pos = short(wide[a] || ['CM'], p)
    add(p.pos)
  }
  for (const p of list) p.alts = others(p.pos, p.spots)
}
// Every further position a player is known for, most typical first
function others(pos, all) {
  if (pos === 'GK') return []
  const out = [],
    add = (...x) => x.forEach((s) => s !== pos && !out.includes(s) && out.push(s))
  for (const s of all) {
    if (s === 'GK') continue
    if (s === 'WG') add(...(pos === 'LW' || pos === 'LB' ? ['LW', 'RW'] : ['RW', 'LW']))
    else if (s === 'FB') add(...(pos === 'LW' || pos === 'LB' ? ['LB', 'RB'] : ['RB', 'LB']))
    else if (s === 'FW') add('ST')
    else if (s === 'MF') add(pos === 'CB' ? 'DM' : 'CM')
    else if (s === 'DF') add('CB')
    else add(s)
  }
  return out.slice(0, 4)
}

// --- Ability --------------------------------------------------------------------------------------------------------------------------
const years = (s) => {
  const m = s.replace(/\s/g, '').match(/(\d{4})(?:[–-](\d{4})?)?/)
  if (!m) return null
  const from = +m[1] + 0.58,
    open = /\d{4}[–-]$/.test(s.replace(/\s/g, ''))
  return [from, open ? NOW : Math.max(from + 0.4, (m[2] ? +m[2] : +m[1]) + 0.45)]
}
const form = (rate) => -8 + 9.6 * Math.pow(clamp(rate, 0, 36) / 36, 0.6)
function estimate(p, S) {
  const age = p.born ? NOW - Date.parse(p.born) / 31557600000 - 1970 : 24
  let sum = 0,
    w = 0,
    goals = 0,
    apps = 0
  const spells = (p.career || []).map(([y, name, caps, g]) => ({ y: years(y || ''), name, caps, g, loan: /^→/.test(name) })).filter((s) => s.y)
  for (const s of spells) {
    if (s.y[1] < NOW - 4.2) continue
    // Time spent out on loan does not count against a parent club.
    let time = s.y[1] - s.y[0]
    if (!s.loan) for (const o of spells) if (o.loan) time -= Math.max(0, Math.min(s.y[1], o.y[1]) - Math.max(s.y[0], o.y[0]))
    time = Math.max(0.35, time)
    const here = clubLevel(s.name) ?? Math.min(S, 57),
      weight = Math.min(time, 2.5) * Math.pow(0.6, Math.max(0, NOW - s.y[1])) * (0.35 + Math.min(1, s.caps / 12))
    sum += weight * (here + form(s.caps / time))
    w += weight
    apps += s.caps
    goals += s.g
  }
  // Without any recorded career a player is assumed to be on the edge of the squad.
  let v = w ? (sum + (S - 4) * 0.5) / (w + 0.5) : S - 10
  const nat = NATIONS.find((n) => n.code === p.nat)
  if (nat && p.caps > 3 && age < 35) {
    const top = nat.strength - 5 + 3.5 * Math.min(1, p.caps / 40)
    if (top > v) v += (Math.min(top, v + 14) - v) * 0.5
  }
  if (age < 20.5) v -= (20.5 - age) * 1.1
  if (age > 34) v -= (age - 34) * 0.9
  p.age = age
  p.gpa = apps > 14 ? goals / apps : null
  return v
}
const XI = [[['GK'], 1], [['RB', 'LB', 'CB'], 4], [['DM', 'CM', 'AM'], 3], [['RW', 'LW', 'ST'], 3]]
const best = (list, f) => {
  const xi = XI.flatMap(([pos, n]) => list.filter((p) => pos.includes(p.pos)).map(f).sort((a, b) => b - a).slice(0, n))
  return xi.reduce((a, b) => a + b, 0) / (xi.length || 1)
}

// --- Collect every senior player once ---------------------------------------------------------------------------------------------------
const packed = pack.players.map((p) => ({ ...p, key: plain(p.name).split(/[\s-]+/).filter((x) => x.length > 2) }))
const inPack = (name, born, nat) => packed.find((p) => { const k = plain(name).split(/[\s-]+/).filter((x) => x.length > 2); const same = k.filter((x) => p.key.includes(x)).length
  // Twins share a surname and a birthday, so the first names have to agree as well.
  const alike = same > 1 || k.length < 2 || p.key.length < 2 || (k[0] || '').slice(0, 3) === (p.key[0] || '').slice(0, 3)
  return born && p.born ? p.born === born && same > 0 && alike : same > 1 && same >= k.length })
const people = new Map(),
  packLoans = {},
  packNat = {},
  packCaps = {}
const person = (x) => (x.link && src.people[x.link]) || {}
const cleanName = (x) => x.name.replace(/\s*\((?:footballer|soccer|captain|vice).*$/i, '').replace(/[[\]|]+/g, '').replace(/\s+(type \d|u-?\d\d|hg|ga|dp)$/i, '').replace(/[*†‡]+$/, '').trim()
for (const [cid, page] of Object.entries(src.clubs)) {
  if (cid.startsWith('pl:')) continue
  const id = 'club:' + cid
  const seen = new Set()
  for (const x of firstTeam(page.sections).flatMap((s) => s.list)) {
    const name = cleanName(x)
    if (!name || seen.has(x.link || name)) continue
    seen.add(x.link || name)
    const P = person(x),
      born = P.b || null
    const owner = /loan/i.test(x.other || '') && !/loan to|loaned to/i.test(x.other) && x.from ? byTitle.get(src.people[x.from]?.t || x.from) || ownerOf(x.from) : null
    const twin = inPack(name, born, x.nat)
    if (twin) {
      // Already in the Premier League pack. Only a loan moves him.
      if (owner === twin.club && !packLoans[twin.id]) packLoans[twin.id] = id
      else if (!owner) report.dup.push(name + ' (' + cid + ' / ' + twin.club + ')')
      continue
    }
    const senior = (P.n || []).filter((n) => !/\d|olympic|futsal|beach| b$/i.test(n[1])).at(-1)
    const row = { key: P.t || x.link || name + '@' + cid, name, club: owner && owner !== id ? owner : id, plays: id, no: /^\d{1,2}$/.test(x.no || '') ? +x.no : null, nat: nation(x.nat, id), born, h: P.h || 0, career: P.c, caps: senior?.[2] || 0, igoals: senior?.[3] || 0, spots: allSpots(P), at: page.at }
    const broad = BROAD[x.pos.slice(0, 3)] || BROAD[x.pos.slice(0, 2)] || 'MF'
    if (broad === 'GK') row.spots = ['GK']
    else {
      row.spots = row.spots.filter((s) => s !== 'GK')
      if (!row.spots.length) row.spots = [broad]
    }
    const old = people.get(row.key)
    if (old) {
      // Listed twice: keep the club where the latest career entry says he plays, or the page edited last.
      const last = bare((P.c || []).at(-1)?.[1] || ''),
        fits = (r) => bare(clubs.get(r.plays).name) === last || bare(src.clubs[r.plays.slice(5)].title) === last
      if (fits(old) && !fits(row)) continue
      if (fits(old) === fits(row) && old.at >= row.at) continue
    }
    people.set(row.key, row)
  }
}
function ownerOf(link) {
  const n = bare(link)
  for (const [t, id] of byTitle) if (bare(t) === n) return id
  return null
}
// Youngsters without an article can be listed by both their own club and the one they are on loan at.
const plainNames = new Map()
for (const p of people.values()) {
  if (!p.key.includes('@')) continue
  const k = plain(p.name) + p.nat + p.spots[0],
    old = plainNames.get(k)
  if (!old) {
    plainNames.set(k, p)
    continue
  }
  const lent = (x) => x.club !== x.plays,
    drop = lent(p) === lent(old) ? (clubs.get(p.plays).strength > clubs.get(old.plays).strength ? p : old) : lent(p) ? old : p
  people.delete(drop.key)
  if (drop === old) plainNames.set(k, p)
}
const squads = new Map()
for (const p of people.values()) squads.has(p.plays) ? squads.get(p.plays).push(p) : squads.set(p.plays, [p])

// --- National teams. Call-ups confirm the country and add players whose clubs are not in the game. ------------------------------------------
const extra = [],
  bosses = {}
for (const [code, page] of Object.entries(src.nations)) {
  if (page.coach) bosses[code] = page.coach
  const N = NATIONS.find((n) => n.code === code),
    list = []
  for (const x of page.sections[0]?.list || []) {
    const name = cleanName(x),
      P = person(x),
      born = P.b || x.age || null
    if (!name) continue
    const here = people.get(P.t || x.link),
      twin = here ? null : inPack(name, born, code)
    if (here) Object.assign(here, { nat: code, caps: Math.max(here.caps, x.caps || 0), igoals: Math.max(here.igoals, x.goals || 0), picked: true })
    else if (twin) {
      if (twin.nat !== code) packNat[twin.id] = code
      packCaps[twin.id] = [x.caps || 0, x.goals || 0]
    } else {
      const row = { key: P.t || x.link || name + '@' + code, name, nat: code, born, h: P.h || 0, career: P.c, caps: x.caps || 0, igoals: x.goals || 0, no: null, at: x.club || null, spots: allSpots(P) }
      const broad = BROAD[x.pos.slice(0, 2)] || 'MF'
      if (broad === 'GK') row.spots = ['GK']
      else if (!(row.spots = row.spots.filter((s) => s !== 'GK')).length) row.spots = [broad]
      list.push(row)
    }
  }
  if (!list.length) continue
  settle(list)
  for (const p of list) {
    p.abi = clamp(estimate(p, N.strength - 1), N.strength - 11, N.strength + 3)
    extra.push(p)
  }
}

// --- Rate each squad --------------------------------------------------------------------------------------------------------------------------
const starred = new Map(STARS.map((s) => [plain(s[0]), s])),
  unused = new Set(starred.keys()),
  namesakes = new Map()
for (const [id, list] of squads) {
  settle(list)
  for (const p of list) p.raw = estimate(p, clubs.get(id).strength)
}
for (const p of [...people.values(), ...extra]) if (starred.has(plain(p.name))) namesakes.set(plain(p.name), [...(namesakes.get(plain(p.name)) || []), p])
// Several players can share a name. The hand-set value goes to the one whose own estimate is closest.
for (const [name, list] of namesakes) {
  const s = starred.get(name)
  unused.delete(name)
  if (!s[1]) continue
  const p = list.sort((a, b) => Math.abs((a.raw ?? a.abi) - s[1]) - Math.abs((b.raw ?? b.abi) - s[1]))[0]
  Object.assign(p, { abi: s[1], pot: s[2], tr: s[3], fixed: true })
  if (list.length > 1) console.log('Shared name: ' + p.name + ' set for ' + (p.plays || p.at) + ', not for ' + list.slice(1).map((x) => x.plays || x.at).join(', '))
}
for (const [id, list] of squads) {
  const S = clubs.get(id).strength
  // Move and stretch the estimates until the best eleven match the level of the club.
  const spread = (() => {
    const v = list.map((p) => p.raw).sort((a, b) => b - a).slice(0, 14),
      m = v.reduce((a, b) => a + b, 0) / v.length
    return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)
  })()
  const k = clamp(2.6 / (spread || 1), 0.45, 1)
  // Where many players are set by hand, the others stay below the level of the side.
  const known = list.filter((p) => p.fixed).length,
    top = known > 7 ? S - 6 : known > 3 ? S : S + 6
  let shift = known > 7 ? -5 : 0
  for (let i = 0; i < 12; i++) {
    for (const p of list) if (!p.fixed) p.abi = clamp(S + (p.raw - S) * k + shift, S - 17, top)
    if (known <= 7) shift += S - best(list, (p) => p.abi)
  }
}
// --- Write ---------------------------------------------------------------------------------------------------------------------------------------------
const particles = /^(van|von|de|der|den|di|da|do|dos|del|della|la|le|el|al|ben|bin|ter|ten|mac|st\.?|san|dal|dalla|lo|abu|ould|y)$/i
function shortName(p) {
  const w = p.name.split(/\s+/)
  if (w.length < 2) return p.name
  if (['KOR', 'CHN', 'PRK', 'VIE', 'HKG'].includes(p.nat) && /^[A-Z][a-z]{0,5}$/.test(w[0])) return p.name
  let i = w.length - 1
  if (/^(j[uú]nior|jr\.?|neto|filho|ii|iii|segundo)$/i.test(w[i])) return w.length < 3 ? p.name : w.slice(i - 1).join(' ')
  while (i > 1 && particles.test(w[i - 1])) i--
  if (i === 1 && particles.test(w[0])) i = 0
  return w.slice(i).join(' ')
}
const index = [...clubs.keys()],
  rows = [],
  ids = new Set()
const usual = { ST: 0.34, RW: 0.2, LW: 0.2, AM: 0.18, CM: 0.09, DM: 0.05, RB: 0.04, LB: 0.04, CB: 0.05 }
const write = (p, extraClub) => {
  let id = 'r:' + hash(p.key)
  while (ids.has(id)) id += 'x'
  ids.add(id)
  const short = shortName(p)
  // Finishing hint: goals per match against the norm for the position. 25 is average.
  const hint = p.gpa == null || p.pos === 'GK' ? 0 : Math.round(clamp((25 * (p.gpa + 0.05)) / (usual[p.pos] + 0.05), 6, 62))
  const row = [id.slice(2), p.name, short === p.name ? 0 : short, p.club ? index.indexOf(p.club) : -1, p.pos, p.alts.join('/') || 0, p.no || 0, p.born || 0, p.nat, r1(p.abi), p.pot || 0, p.h || 0, p.caps || 0, p.igoals || 0, hint, p.club && p.club !== p.plays ? index.indexOf(p.plays) + 1 : 0, extraClub || p.tr || 0]
  while (!row.at(-1)) row.pop()
  return row
}
for (const [id, list] of squads) {
  list.sort((a, b) => b.abi - a.abi)
  for (const [i, p] of list.entries()) if (i < 34 || p.picked) rows.push(write(p))
}
const nat = {}
for (const p of extra) {
  ;(nat[p.nat] = nat[p.nat] || []).push(write(p, p.at))
}
const managers = {},
  grounds = {}
for (const [cid, page] of Object.entries(src.clubs)) {
  const id = 'club:' + cid,
    c = clubs.get(id)
  if (page.manager && !/vacant|tbd|tba|caretaker/i.test(page.manager)) managers[id] = page.manager
  const ratio = page.capacity / (c.capacity || 1)
  if (page.capacity > 400 && (cid.startsWith('w:') || (ratio > 0.6 && ratio < 1.6))) grounds[id] = cid.startsWith('w:') && page.ground ? [page.capacity, page.ground.split(/[,(\n]/)[0].trim()] : [page.capacity]
}
// Further positions for players in the supplied pack: its own note, then their article
const roles = {}
for (const p of pack.players) if (p.alt) roles[p.id] = others(p.pos, [p.alt])
for (const [cid, page] of Object.entries(src.clubs))
  for (const x of page.sections.flatMap((s) => s.list)) {
    const P = person(x)
    if (!P.b) continue
    const p = inPack(cleanName(x), P.b)
    if (p) roles[p.id] = others(p.pos, [...(p.alt ? [p.alt] : []), ...allSpots(P)])
  }
for (const p of pack.players) {
  const s = placed.get(plain(p.name)) || Object.entries(PLACES).find(([n]) => packedName(p, n))?.[1]
  if (s) roles[p.id] = others(p.pos, s)
  if (!roles[p.id]?.length) delete roles[p.id]
  else roles[p.id] = roles[p.id].join('/')
}
// Signature attributes for players in the supplied pack
const traits = {}
for (const p of pack.players) {
  const s = starred.get(plain(p.name)) || STARS.find((x) => !x[1] && packedName(p, x[0]))
  if (s && !s[1]) {
    unused.delete(plain(s[0]))
    if (s[3]) traits[p.id] = s[3]
  }
}
function packedName(p, name) {
  const k = plain(name).split(/[\s-]+/),
    q = plain(p.name).split(/[\s-]+/)
  return k.length > 1 && k.every((x) => q.includes(x))
}
const out = { version: 1, snapshot: src.read, source: 'Wikipedia contributors, CC BY-SA 4.0', clubs: index, players: rows, nations: nat, managers, bosses, grounds, loans: packLoans, traits, roles, natFix: packNat, caps: packCaps }
// A plain module loads the same way in the browser, in Node and in the single-file build.
writeFileSync(at('../../game/career/data/world.js'), '// Generated by tools/squads/build.mjs. Do not edit.\nexport default JSON.parse(' + JSON.stringify(JSON.stringify(out)) + ')\n')
const no = all.filter((c) => !squads.get(c.id)?.length).map((c) => c.name),
  thin = [...squads].filter(([, l]) => l.length < 18 || !l.some((p) => p.pos === 'GK')).map(([id, l]) => clubs.get(id).name + ' ' + l.length)
console.log(rows.length + ' club players, ' + extra.length + ' more for national teams, ' + rows.filter((r) => !r[7]).length + ' without a birth date, ' + Object.keys(managers).length + ' managers, ' + Object.keys(packLoans).length + ' pack loans, ' + rows.filter((r) => r[15]).length + ' other loans')
console.log('No squad: ' + (no.join(', ') || 'none') + '\nThin: ' + (thin.join(', ') || 'none') + '\nUnknown countries: ' + [...report.odd].join(', ') + '\nCodes without a national team: ' + [...new Set(rows.map((r) => r[8]))].filter((c) => !codes.has(c)).join(' '))
console.log('In two places, kept in the Premier League: ' + report.dup.slice(0, 40).join(', '))
if (unused.size) console.log('Star entries that match nobody: ' + [...unused].join(', '))
if (process.argv.includes('--show')) {
  const want = process.argv[process.argv.indexOf('--show') + 1].split(',')
  for (const w of want) {
    const list = squads.get('club:' + w)
    if (list) console.log('\n' + clubs.get('club:' + w).name + ' ' + clubs.get('club:' + w).strength + ': ' + list.map((p) => p.name + ' ' + [p.pos, ...p.alts].join('/') + ' ' + Math.round(p.abi) + (p.fixed ? '*' : '')).join(', '))
  }
}
