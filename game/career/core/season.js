import { LEAGUES, CUPS, EURO, BIG, TOP, NATIONAL_CUP, SUPER_CUP } from '../data/leagues.js'
import { addDays, by, clamp, ageOn, ordinal, seasonText, weekday, sum, avg, money, withThe } from './util.js'
import { FIXTURES } from '../data/fixtures.js'
import { Rng } from './rng.js'
import { ability, newPlayer, blank, plays } from './players.js'
import { bestFormation, bans } from './tactics.js'
import { squad, owned, power, touchPlayers, giveNumber, contractFor, ensureSquad, nationality, pairPos, mine, mySquad, myLeague as leagueOf } from './world.js'
import { scheduleLeague, touch, table, openEuro, openCup, drawRound, nextRound, cupDate, closeRound, advanceEuro, openPlayoff, advancePlayoff, qualify, euroFirstSeason, addFixture, compFixtures, slotDate, euroTable, compName, clubFixtures } from './competitions.js'
import { setBudgets, merit, cupPrize, book, euroPrize, surplus, drift } from './economy.js'
import { objectives, dropOut, summerOffers } from './board.js'
import { staffLevel } from './people.js'
import { mail } from './inbox.js'

// Feed times are UTC. Fixtures are shown in UK time.
function local(utc) {
  const year = +utc.slice(0, 4)
  const lastSunday = (m) => {
    const end = year + '-' + String(m).padStart(2, '0') + '-31'
    return addDays(end, -((weekday(end) + 1) % 7))
  }
  const day = utc.slice(0, 10),
    summer = day >= lastSunday(3) && day < lastSunday(10)
  const h = +utc.slice(11, 13) + (summer ? 1 : 0)
  return [h > 23 ? addDays(day, 1) : day, String(h % 24).padStart(2, '0') + utc.slice(13, 16)]
}
export const realFixtures = (pack) =>
  pack.fixtures.map(([id, r, h, a, at]) => {
    const [d, t] = local(at)
    return { id: 'eng-1:2026:' + r + ':' + id, c: 'eng-1', r, h: 'club:pl:' + h, a: 'club:pl:' + a, d, t, s: null }
  })
// The first season follows the real calendars of all five big leagues.
export const openingFixtures = (key, pack) => {
  if (key === 'eng-1') return realFixtures(pack)
  const id = (abbr) => 'club:' + key.slice(0, 3) + ':' + abbr.toLowerCase()
  return FIXTURES[key]?.map(([r, h, a, d, t], i) => ({ id: key + ':2026:' + r + ':' + (i + 1), c: key, r, h: id(h), a: id(a), d, t, s: null })) || null
}
export function openSeason(w, pack = null) {
  w.comps = Object.fromEntries(Object.entries(w.comps).filter(([, c]) => (c.type === 'nations' || c.type === 'world') && !c.done))
  w.fixtures = w.fixtures.filter((f) => w.comps[f.c])
  touch(w)
  for (const [key, L] of Object.entries(LEAGUES)) {
    const teams = Object.values(w.clubs).filter((c) => c.league === key).map((c) => c.id)
    if (teams.length !== L.size) throw Error(L.name + ' has ' + teams.length + ' clubs')
    const list = (pack && openingFixtures(key, pack)) || scheduleLeague(w, key, teams, w.season)
    const last = list.reduce((m, f) => (f.d > m ? f.d : m), '')
    w.comps[key] = { id: key, type: 'league', name: L.name, season: w.season, teams, deduct: {}, last, done: false }
    w.fixtures.push(...list)
  }
  touch(w)
  const fields = pack ? euroFirstSeason(w) : w.nextEuro || qualify(w)
  delete w.nextEuro
  for (const k of ['ucl', 'uel', 'uecl']) {
    for (const id of fields[k]) ensureSquad(w, id)
    openEuro(w, k, fields[k])
  }
  const euro = Object.values(fields).flat().filter((id) => w.clubs[id].league === 'eng-1')
  if (!pack) for (const k of ['shield', 'sesp', 'sita', 'sger', 'sfra', 'usc']) if (w[k]) openCup(w, k, { alive: w[k] })
  openCup(w, 'lcup', { euro })
  openCup(w, 'fac', { non: Object.values(w.clubs).filter((c) => c.group === 'non').sort(by((c) => -c.strength)).slice(0, 32).map((c) => c.id) })
  for (const k of ['rey', 'coppa', 'pokal', 'coupe']) openCup(w, k)
  setBudgets(w)
  if (w.me.club) begin(w)
}
// Sets objectives and pre-season for the user's club.
export function begin(w, late = false) {
  const c = mine(w)
  w.me.goals = objectives(w, c.id, late)
  delete w.me.warned
  if (w.date.slice(5) < '07-15') friendlies(w)
  mail(w, { k: 'board', from: 'The board', title: 'Objectives for ' + seasonText(w.season), text: 'Main objective: ' + w.me.goals[0].text + '. Transfer budget ' + money(c.tb) + '. Wage budget ' + money(c.wb) + ' a week.', link: 'board' })
}
function friendlies(w) {
  const c = mine(w),
    rng = new Rng(w.seed + '/friendly/' + w.season + c.id)
  w.comps.fri = { id: 'fri', type: 'friendly', name: 'Friendly', season: w.season, teams: [] }
  const first = clubFixtures(w, c.id).filter((f) => f.c !== 'fri')[0]?.d || w.season + '-08-20'
  const pool = Object.values(w.clubs).filter((x) => x.league && x.id !== c.id)
  const near = (gap) => rng.pick(pool.filter((x) => Math.abs(x.strength - (c.strength + gap)) < 4)) || rng.pick(pool)
  ;[[-26, -14], [-19, -8], [-13, -3], [-7, 0]].forEach(([n, gap], i) => {
    const d = addDays(first, n),
      o = near(gap)
    if (d <= w.date || clubFixtures(w, o.id).some((f) => f.d === d)) return
    const home = i % 2 === 1
    addFixture(w, { id: 'fri:' + w.season + ':' + i, c: 'fri', r: 'Pre-season', h: home ? c.id : o.id, a: home ? o.id : c.id, d, t: '15:00', s: null })
  })
}
const nice = (w, id) => w.clubs[id].name
function tell(w, moved) {
  const mineMoved = (moved || []).filter(([f]) => f.h === w.me.club || f.a === w.me.club)
  if (mineMoved.length)
    mail(w, { k: 'schedule', from: 'Football operations', title: mineMoved.length === 1 ? 'Fixture rearranged' : mineMoved.length + ' fixtures rearranged', text: mineMoved.map(([f]) => nice(w, f.h) + ' v ' + nice(w, f.a) + ' is now on ' + (+f.d.slice(8) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+f.d.slice(5, 7) - 1]) + ' because of a cup date.').join(' '), link: 'schedule' })
}
function tellTie(w, key) {
  const comp = w.comps[key],
    R = comp.rounds.at(-1),
    id = w.me.club
  if (!id) return
  const t = R.ties.find((x) => x.h === id || x.a === id)
  if (t) mail(w, { k: 'cup', from: compName(w, key), title: R.name + ' draw: ' + nice(w, t.h) + ' v ' + nice(w, t.a), text: (t.f.length > 1 ? 'The tie is played over two legs. ' : '') + 'You are ' + (R.name === 'Final' ? 'in the final' : t.h === id ? (t.f.length > 1 ? 'at home first' : 'at home') : t.f.length > 1 ? 'away first' : 'away') + '.', club: t.h === id ? t.a : t.h, link: 'schedule' })
}
// Draws are made about three weeks before a round, once the previous one is complete.
export function draws(w) {
  for (const key of Object.keys(CUPS)) {
    const comp = w.comps[key]
    if (!comp || comp.done) continue
    const R = nextRound(comp)
    if (!R || (comp.rounds.length && !comp.rounds.at(-1).closed)) continue
    if (addDays(cupDate(w.season, R), comp.rounds.length ? -24 : -34) > w.date) continue
    for (const id of comp.alive) ensureSquad(w, id)
    if (R.enter?.includes('non')) comp.non.forEach((id) => ensureSquad(w, id))
    for (const c of Object.values(w.clubs)) if (!c.league && R.enter?.includes(c.group)) ensureSquad(w, c.id)
    tell(w, drawRound(w, key))
    tellTie(w, key)
  }
}
function crown(w, comp, id) {
  comp.done = true
  comp.winner = id
  honour(w, id, comp.name || compName(w, comp.id))
}
function honour(w, id, title) {
  const c = w.clubs[id]
  if (c) c.won = [...(c.won || []), [w.season, title]].slice(-60)
  if (id === w.me.club) {
    w.me.honours.push({ y: w.season, title, club: id, name: c.name })
    w.me.rep = clamp(w.me.rep + (/Premier|Champions|La Liga|Serie A|Bundesliga|Ligue 1/.test(title) ? 4 : 2), 5, 97)
    w.me.board = clamp(w.me.board + 14, 0, 100)
    mail(w, { k: 'cup', from: 'The board', title: 'Champions! You have won ' + withThe(title), text: 'The whole club is celebrating. This goes on your record as a manager.', urgent: true, link: 'board' })
  } else if (w.me.club || w.me.nation) mail(w, { k: 'news', from: 'Football news', title: c.name + ' win ' + withThe(title), text: 'The ' + seasonText(w.season) + ' ' + title + ' has been decided.', club: id })
}
// End-of-day competition progress
export function progress(w) {
  for (const key of Object.keys(CUPS)) {
    const comp = w.comps[key]
    if (!comp || comp.done || !comp.rounds.length || comp.rounds.at(-1).closed) continue
    const win = closeRound(w, comp)
    if (!win) continue
    cupPrize(w, comp, comp.rounds.at(-1))
    if (!nextRound(comp)) crown(w, comp, win[0])
  }
  for (const key of ['ucl', 'uel', 'uecl']) {
    const comp = w.comps[key]
    if (!comp || comp.done) continue
    const E = EURO[key],
      stage = comp.stage
    const moved = advanceEuro(w, key)
    if (!moved) continue
    if (stage === 'league') {
      comp.final.forEach((id, i) => euroPrize(w, id, E.entry * 0.2 + ((36 - i) * E.entry) / 160 + (i < 8 ? E.ko[1] + E.ko[0] : i < 24 ? E.ko[0] : 0)))
      const i = comp.final.indexOf(w.me.club)
      if (i >= 0) mail(w, { k: 'cup', from: E.name, title: 'You finished ' + ordinal(i + 1) + ' in the league phase', text: i < 8 ? 'You go straight to the round of 16.' : i < 24 ? 'You will play in the knockout play-offs.' : 'Your European campaign is over.', link: 'competitions' })
    } else {
      const step = ['po', 'r16', 'qf', 'sf', 'final'].indexOf(stage) + 1
      for (const t of comp.rounds.at(stage === 'final' ? -1 : -2).ties) if (t.w) euroPrize(w, t.w, E.ko[step] || 0)
    }
    if (comp.done) honour(w, comp.winner, comp.name)
    else {
      tell(w, moved)
      tellTie(w, key)
    }
  }
  for (const [key, L] of Object.entries(LEAGUES)) {
    const comp = w.comps[key]
    if (comp.done) {
      const po = w.comps['po-' + key]
      if (po && !po.done && advancePlayoff(w, 'po-' + key)) {
        if (po.done) honour(w, po.winner, po.name)
        else tellTie(w, 'po-' + key)
      }
      continue
    }
    if (w.date < addDays(comp.last, -1) || compFixtures(w, key).some((f) => !f.s)) continue
    merit(w, key)
    crown(w, comp, table(w, key)[0].id)
    if (L.playoff) {
      openPlayoff(w, key)
      tellTie(w, 'po-' + key)
    }
  }
}
export const seasonDone = (w) => Object.values(w.comps).every((c) => c.done || ['friendly', 'nations', 'world'].includes(c.type))

// --- Awards ----------------------------------------------------------------------------------------------------------
export function topList(w, comp, stat, n = 10) {
  const val = { g: (s) => s.g, as: (s) => s.as, cs: (s) => s.cs, r: (s) => (s.rn > 9 ? s.rt / s.rn : 0) }[stat]
  return Object.values(w.players)
    .filter((p) => p.club && p.lg && w.clubs[p.club].league === comp && val(p.lg) > 0 && (stat !== 'cs' || p.pos === 'GK'))
    .sort((a, b) => val(b.lg) - val(a.lg) || a.lg.ap - b.lg.ap)
    .slice(0, n)
    .map((p) => ({ p, v: val(p.lg) }))
}

// --- Youth -------------------------------------------------------------------------------------------------------------
function prospect(w, c, level, skill, i, rng) {
  const pos = rng.weighted(['GK', 'RB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'], (p) => ({ GK: 1.2, CB: 2, CM: 1.8, ST: 1.6 })[p] || 1)
  const age = rng.int(16, 18),
    abi = clamp(level * 0.62 + rng.normal(age - 15, 3) + skill * 0.25, 22, 72)
  const pot = clamp(abi + rng.range(6, 16) + skill * 0.6 + Math.abs(rng.normal(0, 7)), abi + 2, 95)
  const p = newPlayer(rng, { id: 'y:' + w.season + ':' + c.id.slice(5) + ':' + i + ':' + w.date.slice(5), club: c.id, nat: nationality(rng, c.nation, 2), pos, alt: pairPos(rng, pos), abi, age, date: w.date, pot: Math.round(pot * 10) / 10, flags: ['generated'] })
  p.con = { ...contractFor(rng, w, p, c.id, 3), w: Math.max(250, Math.round((level - 40) * 30)) }
  p.youth = 1
  return p
}
export function intake(w, id, n, rng) {
  const c = w.clubs[id],
    level = power(w, id),
    my = id === w.me.club
  const skill = c.fac.youth + (my ? (staffLevel(w, 'youth') - 10) * 0.5 : 0)
  const out = []
  for (let i = 0; i < n; i++) {
    const p = prospect(w, c, level, skill, i, rng)
    w.players[p.id] = p
    touchPlayers(w)
    giveNumber(w, p)
    out.push(p)
  }
  return out
}
export function youthDay(w) {
  if (!w.me.club) return
  const rng = new Rng(w.seed + '/intake/' + w.season + w.me.club),
    list = intake(w, w.me.club, rng.int(4, 7), rng)
  const best = [...list].sort(by((p) => -p.pot))[0]
  mail(w, { k: 'youth', from: w.staff.youth?.name || 'Head of youth', title: 'Youth intake: ' + list.length + ' new players', text: 'The academy has produced ' + list.map((p) => p.name + ' (' + p.pos + ')').join(', ') + '. Our best prospect is ' + best.name + '.', link: 'youth', urgent: true })
}

// --- New season -----------------------------------------------------------------------------------------------------------
export function closeSeason(w) {
  const rng = new Rng(w.seed + '/roll/' + w.season),
    y = w.season,
    pos = {}
  const tables = {}
  for (const key of Object.keys(LEAGUES)) tables[key] = table(w, key)
  const euroNext = qualify(w)
  const champs = Object.fromEntries(Object.values(w.comps).filter((c) => c.winner).map((c) => [c.id, c.winner]))
  const myLeague = leagueOf(w)
  for (const key in tables) tables[key].forEach((r, i) => (pos[r.id] = i + 1))
  const line = (x) => x && { name: x.p.name, club: x.p.club, v: Math.round(x.v * 100) / 100, id: x.p.id }
  const entry = {
    y,
    champs,
    names: Object.fromEntries(Object.entries(champs).map(([k, id]) => [k, compName(w, k)])),
    league: myLeague,
    table: tables[myLeague].map((r) => [r.id, r.p, r.w, r.d, r.l, r.gf, r.ga, r.pts]),
    top: { goals: line(topList(w, myLeague, 'g', 1)[0]), assists: line(topList(w, myLeague, 'as', 1)[0]), player: line(topList(w, myLeague, 'r', 1)[0]), keeper: line(topList(w, myLeague, 'cs', 1)[0]) },
    me: w.me.club ? { club: w.me.club, pos: pos[w.me.club], ...results(w, w.me.club) } : null,
  }
  w.history.seasons.push(entry)
  // Movement between divisions
  const move = {},
    down = (key) => tables[key].slice(-LEAGUES[key].down).map((r) => r.id)
  const up = (key) => [...tables[key].slice(0, LEAGUES[key].up).map((r) => r.id), w.comps['po-' + key].winner]
  for (const [hi, lo] of [['eng-1', 'eng-2'], ['eng-2', 'eng-3'], ['eng-3', 'eng-4']]) {
    for (const id of down(hi)) move[id] = lo
    for (const id of up(lo)) move[id] = hi
  }
  const replace = (key, group) => {
    const out = down(key)
    const pool = Object.values(w.clubs).filter((c) => c.group === group).sort(by((c) => -c.strength - rng.normal(0, 2.4)))
    out.forEach((id, i) => {
      move[id] = null
      w.clubs[id].group = group
      move[pool[i].id] = key
      pool[i].group = LEAGUES[key].nation === 'ENG' ? 'eng' : key.slice(0, 3)
    })
  }
  replace('eng-4', 'non')
  for (const key of ['esp-1', 'ger-1', 'ita-1', 'fra-1']) replace(key, 'feed-' + key)
  entry.moves = Object.fromEntries(Object.entries(move).map(([id, to]) => [id, [w.clubs[id].league || null, to]]))
  const out = w.me.club && move[w.me.club] === null
  if (w.me.club && move[w.me.club]) {
    const to = move[w.me.club],
      rise = !mine(w).league || LEAGUES[to].tier < LEAGUES[mine(w).league].tier
    w.me.board = clamp(w.me.board + (rise ? 20 : -24), 0, 100)
    w.me.rep = clamp(w.me.rep + (rise ? 5 : -5), 5, 97)
    mail(w, { k: 'board', from: 'The board', title: (rise ? 'Promoted to ' : 'Relegated to ') + withThe(LEAGUES[to].name), text: rise ? 'A new challenge starts next season.' : 'The board expects an immediate response.', urgent: true })
  }
  for (const [id, to] of Object.entries(move)) w.clubs[id].league = to
  if (out) {
    w.me.rep = clamp(w.me.rep - 5, 5, 97)
    dropOut(w)
  }
  // Reputation and level follow results
  for (const c of Object.values(w.clubs)) {
    if (!squad(w, c.id).length) continue
    const L = LEAGUES[c.league],
      goal = clamp(power(w, c.id) * 0.92 + clamp((c.capacity - 12000) / 9000, -1.4, 5) * 1.5 + (BIG[c.league] || 0) + (pos[c.id] ? (12 - pos[c.id]) * 0.18 : 0), 18, 96)
    const before = c.rep
    c.rep = Math.round(c.rep + (goal - c.rep) * 0.3)
    drift(c, before)
    // Level drifts with results but stays anchored to the size of the club.
    c.strength = Math.round((c.strength * 0.62 + power(w, c.id) * 0.3 + clamp(c.rep * 0.98, 30, 88) * 0.08) * 10) / 10
  }
  retire(w, rng)
  // Champions meet cup winners. In Spain and Italy the runners-up of both take part as well.
  for (const key of TOP) {
    const nation = LEAGUES[key].nation,
      cup = NATIONAL_CUP[nation],
      t = tables[key].map((r) => r.id),
      first = [champs[key], champs[cup]]
    if (['ESP', 'ITA'].includes(nation)) {
      const last = w.comps[cup]?.rounds?.at(-1)?.ties[0]
      first.push(t[1], last && (last.w === last.h ? last.a : last.h))
    }
    const field = [...new Set([...first, ...t])].filter((id) => id && w.clubs[id]).slice(0, ['ESP', 'ITA'].includes(nation) ? 4 : 2)
    w[SUPER_CUP[nation]] = champs[key] && champs[cup] ? field : null
  }
  w.usc = champs.ucl && champs.uel ? [champs.ucl, champs.uel] : null
  w.nextEuro = euroNext
  if (w.me.club) {
    const o = w.me.goals?.[0],
      p = pos[w.me.club]
    if (o && p) w.me.rep = clamp(w.me.rep + clamp((o.pos - p) * 0.5, -4, 4), 5, 97)
  }
  for (const p of Object.values(w.players)) {
    if (p.st.ap) p.hist = [...(p.hist || []), [y, p.loan ? p.loan.to : p.club, p.st.ap, p.st.g, p.st.as, p.st.rn ? Math.round((p.st.rt / p.st.rn) * 100) / 100 : 0]].slice(-24)
    p.st = blank()
    p.m0 = 0
    delete p.lg
    delete p.yc
    delete p.form
    p.mins = []
    const kept = bans(p).filter((b) => b.k !== 'eur').map((b) => ({ ...b, n: Math.min(b.n, 2) }))
    p.ban = kept.length ? kept : 0
    if (p.club) p.mor = clamp(p.mor + (64 - p.mor) * 0.4, 10, 100)
  }
  records(w, entry)
  surplus(w)
  w.money.log = [...w.money.log, { y, ledger: w.money.ledger, bal: mine(w)?.bal || 0 }].slice(-20)
  w.money.ledger = {}
  w.season++
  openSeason(w)
  if (out) summerOffers(w)
  return entry
}
const results = (w, id) => {
  const o = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }
  for (const f of clubFixtures(w, id)) {
    if (!f.s || f.c === 'fri') continue
    const [a, b] = f.h === id ? f.s : [f.s[1], f.s[0]]
    o.p++
    o[a > b ? 'w' : a < b ? 'l' : 'd']++
    o.gf += a
    o.ga += b
  }
  return o
}
function records(w, e) {
  const r = w.history.records
  const best = (k, v, text, high = true) => {
    if (v != null && (r[k] == null || (high ? v > r[k].v : v < r[k].v))) r[k] = { v, text, y: e.y }
  }
  const t = e.table[0]
  best('points', t[7], w.clubs[t[0]].name)
  best('goals', Math.max(...e.table.map((x) => x[5])), w.clubs[[...e.table].sort((a, b) => b[5] - a[5])[0][0]].name)
  if (e.top.goals) best('scorer', e.top.goals.v, e.top.goals.name)
  if (e.top.assists) best('assists', e.top.assists.v, e.top.assists.name)
}
function retire(w, rng) {
  const gone = []
  for (const p of Object.values(w.players)) {
    const age = ageOn(p.born, w.date) - (p.pos === 'GK' ? 3 : 0)
    if ((age > 32 && rng.chance((age - 32) * 0.19)) || (!p.club && (age > 31 || rng.chance(0.35)))) {
      if (w.me.club && p.club === w.me.club) gone.push(p)
      if (w.tactic) {
        w.tactic.xi = w.tactic.xi.map((x) => (x === p.id ? null : x))
        w.tactic.bench = w.tactic.bench.filter((x) => x !== p.id)
      }
      delete w.players[p.id]
    }
  }
  touchPlayers(w)
  if (gone.length) mail(w, { k: 'player', from: 'Football operations', title: gone.length === 1 ? gone[0].name + ' has retired' : gone.length + ' players have retired', text: gone.map((p) => p.name).join(', ') + ' announced the end of their careers.' })
}
// Clubs run by the computer keep a workable squad size after contracts expire.
export function refill(w) {
  const rng = new Rng(w.seed + '/refill/' + w.date)
  const free = Object.values(w.players).filter((p) => !p.club).sort(by((p) => -ability(p)))
  const rosters = new Map()
  for (const p of Object.values(w.players)) if (p.club) rosters.has(p.club) ? rosters.get(p.club).push(p) : rosters.set(p.club, [p])
  for (const c of Object.values(w.clubs)) {
    if (c.id === w.me.club || !rosters.has(c.id)) continue
    let list = rosters.get(c.id)
    if (list.length > 30) {
      const worth = (q) => ability(q) + (q.pot - ability(q)) * 0.5 - Math.max(0, ageOn(q.born, w.date) - 29) * 1.5
      const out = [...list].sort(by(worth)).slice(0, list.length - 28)
      for (const p of out) {
        p.club = null
        p.con = null
        delete p.loan
      }
      list = list.filter((p) => p.club)
    }
    const level = c.strength
    // Every academy brings through a few players each year, which keeps the age of squads steady.
    if (c.league)
      for (let i = rng.int(2, 3); i > 0; i--) {
        const p = prospect(w, c, level, c.fac.youth, i, rng)
        w.players[p.id] = p
        list.push(p)
        giveNumber(w, p, list)
      }
    // A side that has lost its starters signs replacements near its usual level.
    const starters = { GK: 1, RB: 1, CB: 2, LB: 1, DM: 1, CM: 2, RW: 1, LW: 1, ST: 1 }
    for (const pos in starters) {
      const good = list.filter((p) => plays(p, pos) && ability(p) > level - 5).length
      for (let k = good; k < starters[pos]; k++) {
        if (!rng.chance(0.8)) continue
        const age = rng.int(21, 28)
        const p = newPlayer(rng, { id: 's:' + w.season + ':' + c.id.slice(5) + ':' + pos + k, club: c.id, nat: nationality(rng, c.nation, LEAGUES[c.league]?.tier || 2), pos, alt: pairPos(rng, pos), abi: clamp(level + rng.normal(-2, 1.6), 26, 90), age, date: w.date, flags: ['generated'] })
        p.con = contractFor(rng, w, p, c.id, rng.int(2, 5))
        p.since = w.date
        w.players[p.id] = p
        list.push(p)
        giveNumber(w, p, list)
      }
    }
    const groups = { GK: 3, RB: 2, CB: 4, LB: 2, DM: 2, CM: 3, AM: 1, RW: 2, LW: 2, ST: 3 }
    for (const pos in groups) {
      let have = list.filter((p) => p.pos === pos).length
      while (have < groups[pos]) {
        const i = free.findIndex((p) => p.pos === pos && !p.club && ability(p) < level + 3 && ability(p) > level - 9)
        let p = null
        if (i >= 0 && rng.chance(0.7)) {
          p = free.splice(i, 1)[0]
          p.club = c.id
          p.con = contractFor(rng, w, p, c.id, rng.int(1, 3))
          p.since = w.date
        } else {
          const young = rng.chance(0.62),
            age = young ? rng.int(17, 20) : rng.int(21, 30),
            abi = clamp(level - (young ? rng.range(5, 13) : rng.range(1, 7)), 24, 90)
          p = newPlayer(rng, { id: 'n:' + w.season + ':' + c.id.slice(5) + ':' + pos + have, club: c.id, nat: nationality(rng, c.nation, LEAGUES[c.league]?.tier || 2), pos, alt: pairPos(rng, pos), abi, age, date: w.date, pot: young ? clamp(abi + rng.range(5, 18) + c.fac.youth * 0.35, abi, 95) : undefined, flags: ['generated'] })
          p.con = contractFor(rng, w, p, c.id, rng.int(2, 4))
          w.players[p.id] = p
        }
        list.push(p)
        giveNumber(w, p, list)
        have++
      }
    }
  }
  touchPlayers(w)
  for (const c of Object.values(w.clubs)) if (c.league && c.id !== w.me.club) c.formation = bestFormation(squad(w, c.id))
}
export { mySquad, sum, avg, slotDate, euroTable, CUPS }
