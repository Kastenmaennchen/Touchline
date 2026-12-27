import { NATIONS, WORLD_CLUBS, WORLD_CUPS } from '../data/nations.js'
import { defaults } from '../../data.js'
import { Rng } from './rng.js'
import { clamp, addDays, by, sum, daysBetween, ordinal, weekday, ageOn } from './util.js'
import { ability, newPlayer, plays } from './players.js'
import { pickXI, pickBench, bestFormation, planFor } from './tactics.js'
import { planSet } from './setpieces.js'
import { chooseMovement } from './freedom.js'
import { chooseDefending } from './marking.js'
import { roleCard, favourites } from './roles.js'
import { squadIndex, setupClub, pairPos, fillWorld, realPlayer } from './world.js'
import { nationRows, coachOf } from '../data/squads.js'
import { slotDate, tableFrom, compFixtures, clubFixtures, addFixture, closeRound, stageName } from './competitions.js'
import { goalsModel, settle, injure, tiredAfter } from './results.js'
import { mail } from './inbox.js'

// Matchdays inside the international breaks: long September window, November, March
const AUTUMN = ['5:-2', '5:1', '6:-3', '6:0', '12:-2', '12:1']
const SPRING = ['31:-2', '31:1']
export const nation = (id) => NATIONS.find((n) => n.id === id || n.code === id)
const conf = (c) => NATIONS.filter((n) => n.conf === c).map((n) => n.id)
export function openNations(w) {
  w.nations = Object.fromEntries(NATIONS.map((n) => [n.id, { s: n.strength }]))
  // National teams share the club lookup so tables, fixtures and screens treat them alike.
  for (const n of NATIONS) w.clubs[n.id] = { id: n.id, name: n.name, abbr: n.code, nation: n.code, conf: n.conf, group: 'nation', league: null, colors: ['#26303f', '#8d97ab'], stadium: n.name + ' national stadium', capacity: 45000, strength: n.strength, rep: n.strength, bal: 0, tb: 0, wb: 0, fans: 60, fam: 0.75, fac: { medical: 10 }, style: 0, ...(coachOf(n.code) ? { coach: { name: coachOf(n.code), nat: n.code } } : {}) }
  for (const c of WORLD_CLUBS) setupClub(w, c, null, 'world', c.nation)
  fillWorld(w)
  yearPlan(w)
}
const level = (w, id) => {
  // Countries with enough stored players are rated from their best eleven.
  const n = nation(id)
  const list = (squadIndex(w).nat.get(n.code) || []).filter((p) => p.club)
  if (list.length < 30) return w.nations[id].s
  const top = list.map(ability).sort((a, b) => b - a).slice(0, 13)
  return w.nations[id].s * 0.55 + (sum(top) / top.length) * 0.45
}
const rank = (w, ids) => [...ids].sort(by((id) => -w.nations[id].s))
// Seeded groups of four. Leftover teams make groups of three.
function groupsOf(w, ids, count, rng) {
  const seeded = rank(w, ids),
    groups = Array.from({ length: count }, () => [])
  for (let i = 0; i < seeded.length; i += count) rng.shuffle(seeded.slice(i, i + count)).forEach((id, k) => groups[k].push(id))
  return groups
}
const HOME = {
  4: [[[0, 3], [1, 2]], [[3, 2], [0, 1]], [[1, 3], [2, 0]], [[3, 0], [2, 1]], [[2, 3], [1, 0]], [[3, 1], [0, 2]]],
  3: [[[0, 1]], [[1, 2]], [[2, 0]], [[1, 0]], [[2, 1]], [[0, 2]]],
}
const single = [[[0, 3], [1, 2]], [[0, 2], [3, 1]], [[1, 0], [2, 3]]]
function openGroups(w, id, name, groups, dates, meta = {}) {
  w.comps[id] = { id, type: 'nations', name, season: w.season, groups, teams: groups.flat(), rounds: [], stage: 'groups', done: false, ...meta }
  groups.forEach((g, gi) =>
    HOME[g.length].forEach((round, r) =>
      round.forEach(([h, a], i) => addFixture(w, { id: id + ':' + w.season + ':' + gi + ':' + r + ':' + i, c: id, r: r + 1, g: gi, h: g[h], a: g[a], d: addDays(dates[r], (gi + i) % 2), t: (gi + i) % 3 ? '19:45' : '17:00', s: null })),
    ),
  )
}
function friendlies(w, ids, dates, tag) {
  const rng = new Rng(w.seed + '/natfri/' + w.season + tag)
  w.comps['nat-fri'] = w.comps['nat-fri'] && w.comps['nat-fri'].season === w.season ? w.comps['nat-fri'] : { id: 'nat-fri', type: 'nations', name: 'International friendly', season: w.season, teams: [], rounds: [], done: true }
  dates.forEach((d, r) => {
    const order = rank(w, ids)
    for (let i = 0; i + 1 < order.length; i += 4) {
      const g = rng.shuffle(order.slice(i, i + 4))
      for (let k = 0; k + 1 < g.length; k += 2) addFixture(w, { id: 'nat-fri:' + w.season + ':' + tag + r + ':' + i + ':' + k, c: 'nat-fri', r: 'Friendly', h: g[k], a: g[k + 1], d: addDays(d, (i / 4) % 2), t: '19:45', s: null })
    }
  })
}
// The four-year international cycle
export function yearPlan(w) {
  const y = w.season,
    k = y % 4,
    rng = new Rng(w.seed + '/nat/' + y),
    autumn = AUTUMN.map((s) => slotDate(y, s)),
    spring = SPRING.map((s) => slotDate(y, s))
  const even = k === 2 || k === 0
  const uefa = rank(w, conf('UEFA'))
  if (even) {
    // Nations League: four divisions by rating
    const A = groupsOf(w, uefa.slice(0, 16), 4, rng),
      B = groupsOf(w, uefa.slice(16, 32), 4, rng),
      C = groupsOf(w, uefa.slice(32, 48), 4, rng),
      D = groupsOf(w, uefa.slice(48), 2, rng)
    openGroups(w, 'nat-unl', 'UEFA Nations League', [...A, ...B, ...C, ...D], autumn, { labels: [...'AAAABBBBCCCCDD'].map((l, i) => l + ((i % 4) + 1)) })
    openGroups(w, 'nat-afq', 'Africa Cup of Nations qualifying', groupsOf(w, conf('CAF'), 8, rng), autumn, { into: 'nat-afcon' })
    openGroups(w, 'nat-cnl', 'CONCACAF Nations League', groupsOf(w, conf('CONCACAF'), 4, rng), autumn, { into: 'nat-gold' })
    friendlies(w, [...conf('AFC'), ...conf('CONMEBOL'), ...conf('OFC')], [...autumn, ...spring], 'x')
    friendlies(w, uefa.slice(16), spring, 'u')
    friendlies(w, [...conf('CAF'), ...conf('CONCACAF')], spring, 'c')
  } else if (k === 3) {
    openGroups(w, 'nat-euq', 'European Championship qualifying', groupsOf(w, uefa, 14, rng), autumn, { into: 'nat-euro' })
    friendlies(w, [...conf('AFC'), ...conf('CONMEBOL'), ...conf('CAF'), ...conf('CONCACAF'), ...conf('OFC')], [...autumn, ...spring], 'x')
  } else {
    openGroups(w, 'nat-wqe', 'World Cup qualifying: Europe', groupsOf(w, uefa, 14, rng), autumn, { into: 'nat-wc', places: 16 })
    openGroups(w, 'nat-wqf', 'World Cup qualifying: Africa', groupsOf(w, conf('CAF'), 8, rng), autumn, { into: 'nat-wc', places: 9 })
    openGroups(w, 'nat-wqa', 'World Cup qualifying: Asia', groupsOf(w, conf('AFC'), 7, rng), autumn, { into: 'nat-wc', places: 8 })
    openGroups(w, 'nat-wqc', 'World Cup qualifying: North America', groupsOf(w, conf('CONCACAF'), 4, rng), autumn, { into: 'nat-wc', places: 6 })
    openGroups(w, 'nat-wqo', 'World Cup qualifying: Oceania', groupsOf(w, conf('OFC'), 2, rng), autumn, { into: 'nat-wc', places: 1 })
    southAmerica(w, [...autumn, ...spring], rng)
    friendlies(w, [...uefa, ...conf('CAF'), ...conf('AFC'), ...conf('CONCACAF')], spring, 'x')
  }
  worldCups(w)
}
// Ten countries play eight different opponents once in this simplified table.
function southAmerica(w, dates, rng) {
  const t = rng.shuffle(conf('CONMEBOL')),
    ring = [...t],
    id = 'nat-wqs'
  w.comps[id] = { id, type: 'nations', name: 'World Cup qualifying: South America', season: w.season, groups: [t], teams: t, rounds: [], stage: 'groups', done: false, into: 'nat-wc', places: 6 }
  dates.forEach((d, r) => {
    for (let i = 0; i < 5; i++) {
      const [h, a] = (i + r) % 2 ? [ring[i], ring[9 - i]] : [ring[9 - i], ring[i]]
      addFixture(w, { id: id + ':' + w.season + ':' + r + ':' + i, c: id, r: r + 1, g: 0, h, a, d: addDays(d, i % 2), t: '20:00', s: null })
    }
    ring.splice(1, 0, ring.pop())
  })
}
export const groupTable = (w, id, g) => tableFrom(w.comps[id].groups[g], compFixtures(w, id).filter((f) => f.g === g), {}, w)
// Everybody in a group stage ordered by finishing position, then points per game.
function overall(w, id) {
  const rows = w.comps[id].groups.flatMap((_, g) => groupTable(w, id, g).map((r, i) => ({ ...r, i })))
  return rows.sort((a, b) => a.i - b.i || b.pts / (b.p || 1) - a.pts / (a.p || 1) || b.gd - a.gd || b.gf - a.gf).map((r) => r.id)
}
// --- Final tournaments ----------------------------------------------------------------------------------------------
const FINALS = {
  'nat-afcon': { name: 'Africa Cup of Nations', size: 24 },
  'nat-gold': { name: 'CONCACAF Gold Cup', size: 16 },
  'nat-asia': { name: 'AFC Asian Cup', size: 24 },
  'nat-euro': { name: 'European Championship', size: 24 },
  'nat-copa': { name: 'Copa América', size: 16 },
  'nat-wc': { name: 'World Cup', size: 48 },
  'nat-cwc': { name: 'Club World Cup', size: 32, clubs: true },
}
function openFinals(w, id, teams, start) {
  const F = FINALS[id],
    rng = new Rng(w.seed + '/finals/' + id + start),
    n = F.size / 4
  const strength = (t) => (F.clubs ? w.clubs[t].strength : w.nations[t].s)
  const seeded = [...teams].sort(by((t) => -strength(t))),
    groups = Array.from({ length: n }, () => [])
  for (let i = 0; i < F.size; i += n) rng.shuffle(seeded.slice(i, i + n)).forEach((t, k) => groups[k].push(t))
  w.comps[id] = { id, type: 'nations', name: F.name + ' ' + start.slice(0, 4), season: w.season, groups, teams: seeded, rounds: [], stage: 'groups', start, finals: true, done: false }
  single.forEach((round, r) =>
    groups.forEach((g, gi) =>
      round.forEach(([h, a], i) => addFixture(w, { id: id + ':' + start.slice(0, 4) + ':' + gi + ':' + r + ':' + i, c: id, r: r + 1, g: gi, h: g[h], a: g[a], d: addDays(start, r * 4 + (gi % 4)), t: i ? '20:00' : '17:00', s: null, n: 1 })),
    ),
  )
  callUps(w, true)
  if (w.me.nation && teams.includes(w.me.nation)) mail(w, { k: 'cup', from: F.name, title: w.clubs[w.me.nation].name + ' are at the ' + F.name, text: 'You have been drawn with ' + groups.find((g) => g.includes(w.me.nation)).filter((t) => t !== w.me.nation).map((t) => w.clubs[t].name).join(', ') + '.', link: 'nation', urgent: true })
}
const STAGE = { 32: 'Round of 32', 16: 'Round of 16', 8: 'Quarter-finals', 4: 'Semi-finals', 2: 'Final' }
function knockout(w, id, teams, date, name) {
  const comp = w.comps[id],
    n = comp.rounds.length
  const ties = []
  for (let i = 0; i < teams.length; i += 2) {
    const f = { id: id + ':' + date.slice(0, 4) + ':k' + n + ':' + i / 2, c: id, r: name, h: teams[i], a: teams[i + 1], d: addDays(date, Math.floor(i / 4) % 4), t: '20:00', s: null, tie: i / 2, n: 1 }
    addFixture(w, f)
    ties.push({ h: f.h, a: f.a, f: [f.id] })
  }
  comp.stage = 'knockout'
  comp.rounds.push({ name, date, ties, byes: [] })
}
// Standard bracket order keeps the best sides apart
function bracket(list) {
  let order = [0, 1]
  while (order.length < list.length) order = order.flatMap((x) => [x, order.length * 2 - 1 - x])
  return order.map((i) => list[i])
}
function progressFinals(w, comp) {
  if (compFixtures(w, comp.id).some((f) => !f.s)) return
  if (comp.stage === 'groups') {
    const n = comp.teams.length,
      size = n === 48 || n === 32 ? (n === 48 ? 32 : 16) : n === 24 ? 16 : 8
    const list = overall(w, comp.id).slice(0, size)
    return knockout(w, comp.id, bracket(list), addDays(w.date, 3), STAGE[size])
  }
  const win = closeRound(w, comp)
  if (!win) return
  if (win.length === 1) {
    comp.done = true
    comp.winner = win[0]
    const c = w.clubs[win[0]]
    c.won = [...(c.won || []), [+w.date.slice(0, 4), comp.name]]
    if (win[0] === w.me.nation || win[0] === w.me.club) {
      w.me.honours.push({ y: +w.date.slice(0, 4), title: comp.name, club: win[0], name: c.name })
      w.me.rep = clamp(w.me.rep + 8, 5, 97)
    }
    mail(w, { k: 'news', from: 'Football news', title: c.name + ' win the ' + comp.name, text: 'They beat ' + w.clubs[comp.rounds.at(-1).ties[0].h === win[0] ? comp.rounds.at(-1).ties[0].a : comp.rounds.at(-1).ties[0].h].name + ' in the final.', club: win[0] })
    w.history.world = [...(w.history.world || []), { y: +w.date.slice(0, 4), name: comp.name, winner: win[0] }]
    judge(w, comp)
    return
  }
  knockout(w, comp.id, win, addDays(w.date, 3), STAGE[win.length])
}
export function nationsEvening(w) {
  const y = +w.date.slice(0, 4),
    md = w.date.slice(5)
  for (const comp of Object.values(w.comps)) {
    if (comp.done) continue
    if (comp.type === 'world') progressWorld(w, comp)
    if (comp.type !== 'nations') continue
    if (comp.finals) progressFinals(w, comp)
    else if (comp.id === 'nat-unl' && comp.stage !== 'groups') {
      const win = closeRound(w, comp)
      if (!win) continue
      if (win.length === 1) {
        comp.done = true
        comp.winner = win[0]
        w.clubs[win[0]].won = [...(w.clubs[win[0]].won || []), [y, comp.name]]
        w.history.world = [...(w.history.world || []), { y, name: comp.name, winner: win[0] }]
        mail(w, { k: 'news', from: 'Football news', title: w.clubs[win[0]].name + ' win the Nations League', text: 'The ' + y + ' finals are complete.', club: win[0] })
      } else knockout(w, comp.id, win, win.length === 4 ? y + '-06-06' : addDays(w.date, 3), STAGE[win.length])
    } else if (comp.stage === 'groups' && !compFixtures(w, comp.id).some((f) => !f.s)) {
      if (comp.id === 'nat-unl') {
        const top = [0, 1, 2, 3].map((g) => groupTable(w, comp.id, g))
        knockout(w, comp.id, [top[0][0], top[1][1], top[2][0], top[3][1], top[1][0], top[0][1], top[3][0], top[2][1]].map((r) => r.id), slotDate(w.season, SPRING[0]), 'Quarter-finals')
        comp.stage = 'knockout'
      } else {
        comp.done = true
        comp.table = overall(w, comp.id)
        if (comp.id === 'nat-euq') {
          comp.in = comp.table.slice(0, 20)
          // Eight sides play off in March for the last four places
          comp.done = false
          comp.stage = 'playoff'
          const p = comp.table.slice(20, 28)
          knockout(w, comp.id, [p[0], p[7], p[1], p[6], p[2], p[5], p[3], p[4]], slotDate(w.season, SPRING[0]), 'Play-offs')
          comp.stage = 'playoff'
        }
        if (w.me.nation && comp.teams.includes(w.me.nation)) qualifiedNote(w, comp)
      }
    } else if (comp.stage === 'playoff' || (comp.id === 'nat-euq' && comp.stage === 'knockout')) {
      const win = closeRound(w, comp)
      if (win) {
        comp.in = [...comp.in, ...win]
        comp.done = true
      }
    }
  }
  // Tournaments open once every qualifier has finished
  const r = w.season % 4
  if (md === '05-20' && y === w.season + 1) {
    if (r === 2 || r === 0) {
      openFinals(w, 'nat-afcon', w.comps['nat-afq'].table.slice(0, 24), y + '-06-14')
      openFinals(w, 'nat-gold', conf('CONCACAF'), y + '-06-14')
      if (r === 0) clubWorld(w, y)
    }
    if (r === 3) {
      openFinals(w, 'nat-euro', w.comps['nat-euq'].in.slice(0, 24), y + '-06-09')
      openFinals(w, 'nat-copa', [...conf('CONMEBOL'), ...rank(w, conf('CONCACAF')).slice(0, 6)], y + '-06-12')
    }
    if (r === 1) worldCup(w, y)
  }
  if (md === '12-20' && r === 2 && y === w.season) openFinals(w, 'nat-asia', rank(w, conf('AFC')).slice(0, 24), y + 1 + '-01-07')
}
function worldCup(w, y) {
  const hosts = y === 2030 ? ['ESP', 'POR', 'MAR', 'ARG', 'URU', 'PAR'].map((c) => 'nat:' + c) : []
  const out = [...hosts],
    spare = []
  for (const id of ['nat-wqe', 'nat-wqf', 'nat-wqa', 'nat-wqc', 'nat-wqo', 'nat-wqs']) {
    const comp = w.comps[id],
      t = comp.table || overall(w, id)
    let left = comp.places - hosts.filter((h) => comp.teams.includes(h)).length
    for (const n of t) {
      if (out.includes(n)) continue
      if (left-- > 0) out.push(n)
      else {
        spare.push(n)
        if (left < -2) break
      }
    }
  }
  for (const n of rank(w, spare)) if (out.length < 48 && !out.includes(n)) out.push(n)
  openFinals(w, 'nat-wc', out, y + '-06-08')
}
function clubWorld(w, y) {
  // Twelve European clubs: recent Champions League winners, then the strongest, with two per country.
  const pick = [],
    per = {}
  const winners = w.history.seasons.map((s) => s.champs.ucl).concat(w.comps.ucl?.winner || []).filter(Boolean)
  const euro = [...new Set([...winners, ...Object.values(w.clubs).filter((c) => (c.league && c.league.endsWith('-1')) || c.group === 'eu').sort(by((c) => -c.rep - c.strength)).map((c) => c.id)])]
  for (const id of euro) {
    const n = w.clubs[id].nation
    if (pick.length < 12 && ((per[n] || 0) < 2 || winners.includes(id))) {
      pick.push(id)
      per[n] = (per[n] || 0) + 1
    }
  }
  const world = (c, n) => {
    const key = Object.keys(WORLD_CUPS).find((k) => WORLD_CUPS[k].conf === c),
      champ = (w.history.world || []).filter((x) => x.name === WORLD_CUPS[key].name).map((x) => x.winner)
    return [...new Set([...champ, ...WORLD_CLUBS.filter((x) => x.conf === c).sort(by((x) => -w.clubs[x.id].strength)).map((x) => x.id)])].slice(0, n)
  }
  openFinals(w, 'nat-cwc', [...pick, ...world('CONMEBOL', 6), ...world('AFC', 4), ...world('CAF', 4), ...world('CONCACAF', 5), ...world('OFC', 1)], y + '-06-15')
}
// --- Other confederations' club competitions ---------------------------------------------------------------------------
function worldCups(w) {
  for (const [id, C] of Object.entries(WORLD_CUPS)) {
    const teams = WORLD_CLUBS.filter((c) => c.conf === C.conf).map((c) => c.id),
      rng = new Rng(w.seed + '/' + id + w.season)
    w.comps[id] = { id, type: 'world', name: C.name, season: w.season, teams, rounds: [], stage: 'knockout', done: false }
    worldRound(w, w.comps[id], rng.shuffle(teams))
  }
}
const WDATES = ['8:3', '9:3', '14:3', '15:3', '27:3', '28:3', '37:3']
function worldRound(w, comp, teams) {
  const n = comp.rounds.length + (comp.teams.length === 8 ? 1 : 0),
    last = teams.length === 2,
    ties = []
  const dates = (last ? [WDATES[6]] : [WDATES[n * 2], WDATES[n * 2 + 1]]).map((s) => slotDate(w.season, s))
  for (let i = 0; i < teams.length; i += 2) {
    const tie = { h: teams[i], a: teams[i + 1], f: [] }
    dates.forEach((d, leg) => {
      const f = { id: comp.id + ':' + w.season + ':' + n + ':' + i / 2 + ':' + leg, c: comp.id, r: STAGE[teams.length], h: leg ? tie.a : tie.h, a: leg ? tie.h : tie.a, d, t: '20:00', s: null, tie: i / 2, ...(last ? { n: 1 } : { leg: leg + 1 }) }
      addFixture(w, f)
      tie.f.push(f.id)
    })
    ties.push(tie)
  }
  comp.rounds.push({ name: STAGE[teams.length], date: dates[0], ties, byes: [] })
}
function progressWorld(w, comp) {
  const win = closeRound(w, comp)
  if (!win) return
  if (win.length > 1) return worldRound(w, comp, win)
  comp.done = true
  comp.winner = win[0]
  const c = w.clubs[win[0]]
  c.won = [...(c.won || []), [w.season, comp.name]]
  c.strength = Math.round((c.strength + 0.4) * 10) / 10
  w.history.world = [...(w.history.world || []), { y: w.season, name: comp.name, winner: win[0] }]
}

// --- Squads and call-ups ------------------------------------------------------------------------------------------------------
// Real internationals whose clubs are not in the game, then generated and labelled players where a country is still short.
export function pool(w, id) {
  const n = nation(id),
    st = w.nations[id]
  const list = (squadIndex(w).nat.get(n.code) || []).filter((p) => p.club).sort((a, b) => ability(b) - ability(a))
  const need = { GK: 3, RB: 2, CB: 4, LB: 2, DM: 2, CM: 3, AM: 2, RW: 2, LW: 2, ST: 3 }
  if (!st.extra) {
    const rng = new Rng(w.seed + '/extra/' + id)
    st.extra = nationRows(n.code)
      .map((r) => ({ ...realPlayer(w, { ...r, id: 'x:' + n.code + ':' + r.id.slice(2) }, { club: null }), at: r.more || null }))
      .filter((p) => ageOn(p.born, w.date) < (p.pos === 'GK' ? 38 : 35))
    // With a real squad, invented players only fill empty places and never outrank the real ones.
    const real = st.extra.length + list.length > 17
    for (const pos in need) {
      const have = [...list, ...st.extra].filter((p) => (p.pos === pos && (real || ability(p) > st.s - 13)) || (real && plays(p, pos))).length
      for (let i = have; i < need[pos]; i++) {
        const p = newPlayer(rng, { id: 'x:' + n.code + ':' + pos + i, club: null, nat: n.code, pos, alt: pairPos(rng, pos), abi: clamp(st.s - (real ? 11 : 2.5) - i * 1.6 + rng.normal(0, 1.8), 25, 88), age: rng.int(21, 31), date: w.date, flags: ['generated'] })
        st.extra.push(p)
      }
    }
  }
  return [...list.slice(0, 60), ...st.extra]
}
export const person = (w, id) => w.players[id] || (id?.startsWith('x:') ? w.nations['nat:' + id.split(':')[1]]?.extra?.find((p) => p.id === id) : null)
export function select(w, id, size = 25) {
  // Established internationals are preferred to newcomers of the same standard.
  const worth = (p) => ability(p) + Math.min(2.5, (p.caps?.[0] || 0) * 0.08)
  const list = pool(w, id).filter((p) => !p.inj).sort((a, b) => worth(b) - worth(a)),
    want = { GK: 3, RB: 2, CB: 4, LB: 2, DM: 2, CM: 3, AM: 1, RW: 2, LW: 2, ST: 2 },
    out = []
  for (const pos in want) out.push(...list.filter((p) => p.pos === pos).slice(0, want[pos]))
  for (const p of list) if (out.length < size && !out.includes(p) && p.pos !== 'GK') out.push(p)
  return out
}
// Players leave their clubs when a national team has a match within three days.
function callUps(w, silent = false) {
  const until = addDays(w.date, 4),
    called = []
  for (const n of NATIONS) {
    const st = w.nations[n.id],
      next = clubFixtures(w, n.id).find((f) => !f.s)
    const near = next && next.d <= until
    if (near && !st.sq) {
      if (n.id === w.me.nation && w.natSquad?.length) st.sq = w.natSquad.filter((id) => person(w, id) && !person(w, id).inj)
      else if (n.id === w.me.nation || (squadIndex(w).nat.get(n.code) || []).length) st.sq = select(w, n.id).map((p) => p.id)
      else st.sq = []
      for (const id of st.sq) {
        const p = w.players[id]
        if (!p) continue
        p.away = n.code
        if (p.club === w.me.club && w.me.club) called.push(p)
      }
    } else if (st.sq && (!next || next.d > addDays(w.date, 7))) {
      for (const id of st.sq) if (w.players[id]?.away === n.code) delete w.players[id].away
      st.sq = null
    }
  }
  if (called.length && !silent) mail(w, { k: 'news', from: 'Football operations', title: called.length + (called.length === 1 ? ' player' : ' players') + ' called up by their countries', text: called.map((p) => p.name + ' (' + p.away + ')').join(', ') + ' will be away until the international matches are over.', link: 'squad' })
}
export function nationsMorning(w) {
  if (!Object.keys(w.nations).length) return
  if (w.date.slice(5) === '07-20' && w.season > 2026 && w.planned !== w.season) {
    w.planned = w.season
    // Ratings follow the players available to each country
    for (const n of NATIONS) w.nations[n.id].s = Math.round((w.nations[n.id].s * 0.7 + level(w, n.id) * 0.3) * 10) / 10
    for (const n of NATIONS) w.clubs[n.id].strength = w.nations[n.id].s
    for (const n of NATIONS) if (n.id !== w.me.nation) delete w.nations[n.id].extra
    yearPlan(w)
  }
  callUps(w)
}
function lines(w, id, rng, won, conceded) {
  const st = w.nations[id],
    players = (st?.sq || []).map((x) => w.players[x]).filter((p) => p && !p.inj)
  const xi = [...players.filter((p) => p.pos === 'GK').slice(0, 1), ...rng.shuffle(players.filter((p) => p.pos !== 'GK').slice(0, 16)).slice(0, 10)]
  return Object.fromEntries(
    xi.map((p) => {
      const min = rng.int(60, 90)
      return [p.id, { min, start: true, g: 0, as: 0, r: clamp(6.7 + won * 0.25 + rng.normal(0, 0.4) + (p.pos === 'GK' && !conceded ? 0.3 : 0), 5, 9), e: tiredAfter(p, min), y: 0, red: false, hurt: rng.chance(0.01) }]
    }),
  )
}
// Compact simulation for national teams and clubs from other confederations
export function simulateNations(w, f) {
  const rng = new Rng(w.seed + '/' + f.id),
    a = w.clubs[f.h],
    b = w.clubs[f.a],
    gap = (a.strength - b.strength) * 1.25
  const { s, pk, aet } = settle(w, f, rng, goalsModel(rng, gap, f.n), gap)
  const L = [lines(w, f.h, rng, Math.sign(s[0] - s[1]), s[1]), lines(w, f.a, rng, Math.sign(s[1] - s[0]), s[0])],
    ev = []
  s.forEach((n, side) => {
    const who = Object.keys(L[side]).map((id) => w.players[id]).filter((p) => p.pos !== 'GK')
    for (let i = 0; i < n; i++) {
      const p = who.length > 5 ? rng.weighted(who, (q) => q.a[3] * ({ ST: 4, RW: 2.6, LW: 2.6, AM: 2.2, CM: 1.1 }[q.pos] || 0.4)) : null
      if (p) L[side][p.id].g++
      ev.push({ k: 'goal', s: side, a: p?.id || null, b: null, m: [rng.int(2, aet ? 118 : 90), 0] })
    }
  })
  ev.sort((x, y) => x.m[0] - y.m[0])
  return { score: s, pens: pk, aet, ev, lines: L, quick: true }
}

// --- The user as a national manager ---------------------------------------------------------------------------------------------
export function takeNation(w, id) {
  w.me.nation = id
  w.me.natSince = w.date
  w.me.natBoard = 60
  if (!w.me.rep) w.me.rep = clamp(w.nations[id].s - 8, 20, 80)
  w.natSquad = select(w, id).map((p) => p.id)
  const list = w.natSquad.map((x) => person(w, x)),
    F = bestFormation(list),
    xi = pickXI(list, F)
  w.natTactic = { setup: { ...defaults, roles: favourites(xi, { Formation: F, roles: {} }), Formation: F, Mentality: 'Balanced', Passing: 'Mixed', Tempo: 'Standard', Pressing: 'Standard', 'Defensive line': 'Standard', Movement: 'Normal', Defending: 'Zonal' }, xi: xi.map((p) => p.id), bench: pickBench(list, xi, 12).map((p) => p.id), rules: { injury: true, tired: true, threshold: 65 }, fam: { [F]: 0.75 } }
  mail(w, { k: 'board', from: w.clubs[id].name + ' FA', title: 'Welcome to ' + w.clubs[id].name, text: 'Choose your squad before each international break. Your next match is ' + (clubFixtures(w, id).find((f) => !f.s) ? 'in the calendar.' : 'yet to be arranged.'), link: 'nation' })
}
export function leaveNation(w, why) {
  w.me.jobs = [...w.me.jobs, { club: w.me.nation, name: w.clubs[w.me.nation].name, from: w.me.natSince, to: w.date, why }]
  w.me.nation = null
  w.natTactic = null
  w.natSquad = null
}
export function natVacancies(w) {
  const q = Math.floor((+w.date.slice(5, 7) - 1) / 3),
    rng = new Rng(w.seed + '/natjobs/' + w.date.slice(0, 4) + q)
  return rng.shuffle(NATIONS).slice(0, 14).filter((n) => n.id !== w.me.nation && !(w.natTried || []).includes(n.id + w.date.slice(0, 4) + q)).sort(by((n) => -w.nations[n.id].s)).map((n) => ({ id: n.id, chance: clamp(Math.round(52 + (w.me.rep - w.nations[n.id].s + 6) * 5), 2, 95), key: n.id + w.date.slice(0, 4) + q }))
}
export function applyNation(w, v) {
  w.natTried = [...(w.natTried || []), v.key].slice(-40)
  if (!new Rng(w.seed + '/natapply/' + v.key).chance(v.chance / 100)) return { ok: false, text: w.clubs[v.id].name + ' have chosen another candidate.' }
  if (w.me.nation) leaveNation(w, 'Moved to ' + w.clubs[v.id].name)
  takeNation(w, v.id)
  return { ok: true, text: 'You are the new manager of ' + w.clubs[v.id].name + '.' }
}
export function afterNation(w, f) {
  const side = f.h === w.me.nation ? 0 : 1,
    [x, y] = side ? [f.s[1], f.s[0]] : f.s,
    gap = w.clubs[w.me.nation].strength - w.clubs[side ? f.h : f.a].strength
  const exp = 3 / (1 + Math.exp(-gap * 0.13 + 0.3)),
    got = x > y ? 3 : x === y ? 1 : 0
  w.me.natBoard = clamp(w.me.natBoard + (got - exp) * (f.c === 'nat-fri' ? 1.2 : 3.4), 0, 100)
  w.me.rep = Math.round(clamp(w.me.rep + (got - exp) * 0.14, 5, 97) * 100) / 100
  if (w.me.natBoard < 15) {
    mail(w, { k: 'board', from: w.clubs[w.me.nation].name + ' FA', title: 'You have been dismissed by ' + w.clubs[w.me.nation].name, text: 'The association has decided to appoint a new manager after recent results.', urgent: true, link: 'jobs' })
    leaveNation(w, 'Dismissed')
  }
}
function qualifiedNote(w, comp) {
  const id = w.me.nation,
    pos = comp.groups.map((_, g) => groupTable(w, comp.id, g).findIndex((r) => r.id === id)).find((i) => i >= 0) + 1
  mail(w, { k: 'cup', from: comp.name, title: 'You finished ' + ordinal(pos) + ' in your group', text: comp.into ? 'The places for the finals will be confirmed when every group is complete.' : 'The group stage is complete.', link: 'nation' })
}
function judge(w, comp) {
  if (!w.me.nation || !comp.teams.includes(w.me.nation)) return
  const best = comp.rounds.filter((r) => r.ties.some((t) => t.h === w.me.nation || t.a === w.me.nation)).at(-1)?.name || 'Group stage',
    order = ['Group stage', 'Round of 32', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Final']
  const r = [...comp.teams].sort(by((t) => -w.nations[t]?.s)).indexOf(w.me.nation),
    exp = r < 2 ? 4 : r < 4 ? 3 : r < 8 ? 2.6 : r < 16 ? 1.8 : 0.4
  const got = order.indexOf(best) + (comp.winner === w.me.nation ? 1.5 : 0)
  w.me.natBoard = clamp(w.me.natBoard + (got - exp) * 9, 0, 100)
  mail(w, { k: 'board', from: w.clubs[w.me.nation].name + ' FA', title: 'Tournament review', text: 'You reached the ' + best.toLowerCase() + '. The association is ' + (got >= exp ? 'pleased with the campaign.' : 'disappointed with the campaign.'), link: 'nation' })
}
export function natSheet(w, id, f) {
  const c = w.clubs[id],
    user = id === w.me.nation
  const ids = w.nations[id].sq?.length ? w.nations[id].sq : select(w, id).map((p) => p.id)
  let list = ids.map((x) => person(w, x)).filter((p) => p && !p.inj)
  if (list.length < 16 || !list.some((p) => p.pos === 'GK')) list = select(w, id)
  const slim = (p) => ({ id: p.id, name: p.short, num: list.indexOf(p) + 1, pos: p.pos, ...(p.alt ? { alt: p.alt } : {}), ...(p.alts ? { alts: p.alts } : {}), a: [...p.a], fit: Math.round(p.fit), mor: Math.round(p.mor), prone: p.prone, rl: roleCard(p) })
  if (user) {
    const T = w.natTactic,
      fixed = T.xi.map((x) => list.find((p) => p.id === x) || null),
      xi = pickXI(list, T.setup.Formation, { fixed })
    const bench = [...T.bench.map((x) => list.find((p) => p.id === x)).filter((p) => p && !xi.includes(p)), ...pickBench(list, xi, 12)].filter((p, i, a) => a.indexOf(p) === i).slice(0, 12)
    return { id, setup: { ...JSON.parse(JSON.stringify(T.setup)), set: JSON.parse(JSON.stringify(T.setup.set || {})) }, xi: xi.map(slim), bench: bench.map(slim), user: true, staff: { ...T.rules }, familiarity: clamp(T.fam[T.setup.Formation] ?? 0.55, 0.2, 1) }
  }
  const F = bestFormation(list),
    xi = pickXI(list, F),
    gap = c.strength - w.clubs[f.h === id ? f.a : f.h].strength
  return { id, setup: { ...planFor({ style: 0 }, gap, f.h === id && !f.n, new Rng(w.seed + '/plan/' + f.id + id)), Formation: F, set: planSet(xi, { Formation: F }, id, gap), Movement: chooseMovement(gap, id), Defending: chooseDefending(gap, id), roles: favourites(xi, { Formation: F, roles: {} }) }, xi: xi.map(slim), bench: pickBench(list, xi, 12).map(slim), familiarity: 0.75 }
}
export { daysBetween, weekday, stageName, injure }
