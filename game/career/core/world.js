import { shapes, defaults } from '../../data.js'
import { premier, championship, leagueOne, leagueTwo, nonLeague, spain, germany, italy, france, europe, feeders } from '../data/clubs.js'
import { LEAGUES, BIG, TOP } from '../data/leagues.js'
import { financeOf } from '../data/finance.js'
import { openBooks } from './economy.js'
import { namesFor } from '../data/names.js'
import { squadRows, managerOf, groundOf, packLoan, packTraits, packNation, packCaps, packRoles, VERSION, ROLES } from '../data/squads.js'
import { Rng } from './rng.js'
import { clamp, addDays, avg, by, sum, ageOn } from './util.js'
import { newPlayer, ability, wageFor, valueOf, POSITIONS } from './players.js'
import { bestFormation, pickXI, pickBench } from './tactics.js'
import { ENGINE } from './match.js'
import { favourites } from './roles.js'

export const SCHEMA = 1
const groups = { 'eng-2': championship, 'eng-3': leagueOne, 'eng-4': leagueTwo, 'esp-1': spain, 'ger-1': germany, 'ita-1': italy, 'fra-1': france }

// --- Derived lookups. Rebuilt after transfers, never saved. ---
const squads = new WeakMap()
export function squadIndex(w) {
  let c = squads.get(w)
  if (c && c.rev === (w.plRev || 0)) return c
  c = { rev: w.plRev || 0, club: new Map(), power: new Map(), nat: new Map() }
  for (const p of Object.values(w.players)) {
    const id = p.loan ? p.loan.to : p.club
    if (!c.club.has(id)) c.club.set(id, [])
    c.club.get(id).push(p)
    if (!c.nat.has(p.nat)) c.nat.set(p.nat, [])
    c.nat.get(p.nat).push(p)
  }
  squads.set(w, c)
  return c
}
export const touchPlayers = (w) => (w.plRev = (w.plRev || 0) + 1)
// Players available to a club, including loans in. Players on loan elsewhere are not included.
export const squad = (w, id) => squadIndex(w).club.get(id) || []
export const owned = (w, id) => Object.values(w.players).filter((p) => p.club === id)
export const mine = (w) => w.clubs[w.me.club] || null
export const mySquad = (w) => (w.me.club ? squad(w, w.me.club) : [])
// Average ability of a club's best eleven. Used by quick results, expectations and the market.
export function power(w, id) {
  const c = squadIndex(w)
  if (c.power.has(id)) return c.power.get(id)
  const list = squad(w, id)
  // Clubs without a full squad use their stored rating, which can change at any time.
  if (list.length < 11) return w.clubs[id].strength
  const top = (pos, n) => list.filter((p) => pos.includes(p.pos)).map(ability).sort((a, b) => b - a).slice(0, n)
  const xi = [...top(['GK'], 1), ...top(['RB', 'LB', 'CB'], 4), ...top(['DM', 'CM', 'AM'], 3), ...top(['RW', 'LW', 'ST'], 3)]
  const v = avg(xi, (x) => x)
  c.power.set(id, v)
  return v
}

// --- Squad generation -------------------------------------------------------------------------------------------
const mix = {
  ENG: { 1: 'ENG:36 FRA:8 POR:5 ESP:5 NED:5 BRA:7 NGA:3 GHA:3 IRL:4 SCO:4 WAL:4 DEN:3 SEN:3 USA:2 ARG:3 BEL:3 GER:2', 2: 'ENG:56 IRL:7 SCO:5 WAL:6 FRA:4 NED:3 NGA:3 GHA:2 DEN:2 USA:2 JAM:2 AUS:2 POR:2 BRA:1', 3: 'ENG:70 IRL:8 WAL:6 SCO:6 NIR:3 JAM:2 NGA:2 FRA:1' },
  ESP: 'ESP:62 ARG:6 BRA:5 FRA:4 POR:4 URU:3 MAR:3 SEN:2 COL:2 NED:1 CRO:1 VEN:1',
  GER: 'GER:46 AUT:7 FRA:7 SUI:4 DEN:4 NED:4 JPN:4 POL:3 TUR:3 CRO:3 USA:3 BEL:2 NOR:2 CZE:2',
  ITA: 'ITA:42 ARG:7 BRA:5 FRA:7 SRB:4 CRO:3 NED:3 DEN:3 ESP:3 POR:3 URU:2 NGA:2 SEN:2 POL:2 ALB:2 SUI:2',
  FRA: 'FRA:52 SEN:6 CIV:6 MLI:4 CMR:3 MAR:4 ALG:4 BRA:3 POR:3 BEL:3 ARG:2 DEN:1 NGA:1',
}
const code = { por: 'POR', ned: 'NED', bel: 'BEL', tur: 'TUR', sco: 'SCO', cze: 'CZE', ukr: 'UKR', gre: 'GRE', aut: 'AUT', nor: 'NOR', den: 'DEN', swe: 'SWE', sui: 'SUI', cro: 'CRO', srb: 'SRB', hun: 'HUN', svk: 'SVK', pol: 'POL', aze: 'AZE', bul: 'BUL', svn: 'SVN', cyp: 'CYP', isr: 'ISR', arm: 'ARM', rou: 'ROU', irl: 'IRL', alb: 'ALB', lva: 'LVA', kaz: 'KAZ', geo: 'GEO', and: 'AND', bih: 'BIH', ltu: 'LTU', gib: 'GIB', fin: 'FIN' }
const template = 'GK GK GK RB RB CB CB CB CB CB LB LB DM DM CM CM CM CM AM AM RW RW LW LW ST ST ST'.split(' ')
const alts = { RB: ['CB', 'RW'], LB: ['CB', 'LW'], CB: ['RB', 'LB', 'DM'], DM: ['CM', 'CB'], CM: ['DM', 'AM'], AM: ['CM', 'RW', 'LW'], RW: ['LW', 'AM', 'ST'], LW: ['RW', 'AM', 'ST'], ST: ['LW', 'RW', 'AM'] }
export function nationality(rng, nation, tier = 1) {
  const m = mix[nation]
  const text = !m ? nation + ':68 BRA:6 ARG:3 NGA:4 SEN:3 FRA:3 CRO:3 SRB:3 GHA:2 POR:2' : typeof m === 'string' ? m : m[Math.min(3, tier)]
  return rng.weighted(text.split(' '), (x) => +x.split(':')[1]).split(':')[0]
}
// Invented players: about half know a second position and a few know a third.
export function pairPos(rng, pos) {
  if (!alts[pos] || !rng.chance(0.55)) return null
  const first = rng.pick(alts[pos]),
    more = alts[pos].filter((x) => x !== first)
  return more.length && rng.chance(0.2) ? [first, rng.pick(more)] : first
}
export function giveNumber(w, p, list = squad(w, p.club)) {
  const taken = new Set(list.filter((q) => q !== p).map((q) => q.num))
  const like = { GK: [1, 13, 31], RB: [2, 22], LB: [3, 23], CB: [4, 5, 6, 15], DM: [6, 16], CM: [8, 18, 14], AM: [10, 20], RW: [7, 17], LW: [11, 19], ST: [9, 21] }[p.pos]
  p.num = like.find((n) => !taken.has(n)) || Array.from({ length: 80 }, (_, i) => i + 12).find((n) => !taken.has(n))
}
export function contractFor(rng, w, p, club, years) {
  const y = years ?? (ageOn(p.born, w.date) > 32 ? rng.int(1, 2) : rng.int(1, 4))
  const late = +w.date.slice(5, 7) > 6 ? 1 : 0
  return { w: wageFor(ability(p), w.clubs[club].rep, ageOn(p.born, w.date), w.clubs[club].pay), end: +w.date.slice(0, 4) + y - 1 + late + '-06-30' }
}
// Fills a club that has no players yet: the real squad where there is one, otherwise generated and flagged names.
export function ensureSquad(w, id) {
  if (squad(w, id).length) return
  if (!realSquad(w, id)) fillSquad(w, id)
  touchPlayers(w)
}
// One real player from the squad data. His attributes and character are the same in every career.
export function realPlayer(w, r, extra = {}) {
  const rng = new Rng(w.seed + '/player/' + r.id),
    solid = new Rng('real/' + r.id)
  const p = newPlayer(rng, { ...r, traits: r.more, solid, date: w.date, age: r.born ? undefined : solid.int(20, 28), flags: r.born ? undefined : ['birth'], ...extra })
  if (r.caps[0]) p.caps = r.caps
  return p
}
export const loanEnd = (w) => (w.date.slice(5) > '06-14' ? +w.date.slice(0, 4) + 1 : +w.date.slice(0, 4)) + '-06-30'
// Adds the real squad of a club. Later in a career, players who would have retired are left out.
// "keep" names a club that must not gain players, so its loanees belong to the club they play for.
export function realSquad(w, id, keep = null) {
  const list = []
  for (const r of squadRows(id)) {
    if (w.players[r.id]) continue
    const p = realPlayer(w, r)
    if (w.season > 2026 && ageOn(p.born, w.date) > (p.pos === 'GK' ? 37 : 34)) continue
    const away = r.club !== id && r.club !== keep && w.clubs[r.club] && w.season === 2026
    p.club = away ? r.club : id
    p.con = contractFor(rng2(w, p), w, p, p.club, ageOn(p.born, w.date) > 31 ? rng2(w, p).int(1, 2) : rng2(w, p).int(2, 4))
    if (away) p.loan = { to: id, until: loanEnd(w), share: 0.6 }
    w.players[p.id] = p
    list.push(p)
  }
  if (!list.length) return false
  const taken = new Set()
  for (const p of list) if (p.num && !taken.has(p.num)) taken.add(p.num)
    else p.num = null
  for (const p of list) if (!p.num) giveNumber(w, p, list)
  // A handful of small clubs list fewer players than a season needs.
  if (list.length < 18 || list.filter((p) => p.pos === 'GK').length < 2) fillSquad(w, id, list)
  else w.clubs[id].formation = bestFormation(list)
  return true
}
const rng2 = (w, p) => new Rng(w.seed + '/deal/' + p.id)
function fillSquad(w, id, list = []) {
  const c = w.clubs[id],
    rng = new Rng(w.seed + '/squad/' + id),
    tier = c.league ? LEAGUES[c.league].tier : c.nation === 'ENG' ? 3 : 1
  const seen = {},
    have = {}
  for (const p of list) have[p.pos] = (have[p.pos] || 0) + 1
  template.forEach((pos, i) => {
    const n = (seen[pos] = (seen[pos] || 0) + 1)
    if (n <= (have[pos] || 0)) return
    const depth = pos === 'CB' || pos === 'CM' ? (n > 4 ? 2 : n > 2 ? 1 : 0) : n - 1
    const youth = depth > 0 && rng.chance(0.42)
    const age = youth ? rng.int(17, 20) : Math.round(clamp(rng.normal(26, 3.8), 18, 36))
    const abi = clamp(c.strength - 0.4 - depth * 4.2 - (youth ? 4 : 0) + rng.normal(0, 2.1), 28, 90)
    const nat = nationality(rng, c.nation, tier)
    const p = newPlayer(rng, { id: 'g:' + id.slice(5) + ':' + i, club: id, nat, pos, alt: pairPos(rng, pos), abi, age, date: w.date, flags: ['generated'] })
    p.con = contractFor(rng, w, p, id)
    w.players[p.id] = p
    list.push(p)
    giveNumber(w, p, list)
  })
  c.formation = bestFormation(list)
}

// --- Creation ----------------------------------------------------------------------------------------------------
const styles = [-0.6, -0.3, 0, 0.3, 0.6]
export function setupClub(w, club, league, group, nation) {
  const ground = groundOf(club.id),
    c = ground ? { ...club, capacity: ground[0], stadium: ground[1] || club.stadium } : club
  const rng = new Rng(w.seed + '/club/' + c.id),
    tier = league ? LEAGUES[league].tier : nation === 'ENG' ? 5 : 1
  const size = clamp((c.capacity - 12000) / 9000, -1.4, 5)
  const rep = Math.round(clamp(c.strength * 0.9 + size * 1.6 + (BIG[league] || 0), 20, 95))
  const scale = Math.exp((c.strength - 60) * 0.105)
  const real = financeOf(c.id)
  w.clubs[c.id] = {
    ...c,
    league,
    group,
    nation,
    rep,
    bal: Math.round((5.2e6 * scale * rng.range(0.7, 1.4)) / 1e5) * 1e5,
    tb: Math.round((3.4e6 * scale * rng.range(0.6, 1.3)) / 1e5) * 1e5,
    wb: 0,
    owner: rng.pick(['Patient', 'Ambitious', 'Careful', 'Demanding']),
    fac: { train: clamp(Math.round((rep - 32) / 3.6), 1, 19), youth: clamp(Math.round((rep - 34) / 3.7 + rng.normal(0, 1.5)), 1, 19), medical: clamp(Math.round((rep - 34) / 3.7), 1, 18) },
    style: rng.pick(styles),
    width: rng.pick(['Narrow', 'Standard', 'Standard', 'Wide']),
    coach: { ...coachFor(w, rng, nation, rep), ...(managerOf(c.id) ? { name: managerOf(c.id), nat: nation, real: 1 } : {}) },
    fam: 0.72,
    fans: 60,
  }
  if (real) Object.assign(w.clubs[c.id], { owner: real.owner, fac: { ...real.fac } })
}
export function coachFor(w, rng, nation, rep) {
  const nat = nationality(rng, nation, 2),
    [first, last] = namesFor(nat)
  return { name: rng.pick(first) + ' ' + rng.pick(last), nat, rep: Math.round(clamp(rep + rng.normal(0, 5), 15, 92)), since: w.date, job: 55 }
}
export const START = { fresh: '2026-07-01', now: '2026-07-01' }
// Builds the opening state. Season scheduling happens in season.js so every year uses the same path.
export function createWorld({ pack, seed, club, manager = {}, start = 'fresh' }) {
  const w = {
    schema: SCHEMA,
    engine: ENGINE,
    id: 'career-' + seed,
    seed: 'touchline/' + seed,
    name: manager.name || 'Your career',
    date: START.fresh,
    season: 2026,
    start,
    data: { snapshot: pack.snapshot, note: pack.note, pack: pack.id, world: VERSION, roles: ROLES },
    phase: 0,
    me: { name: manager.name || 'Alex Morgan', nat: manager.nat || 'ENG', rep: 0, club, nation: null, con: null, since: START.fresh, jobs: [], honours: [], total: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }, board: 65, offers: [] },
    clubs: {},
    players: {},
    comps: {},
    fixtures: [],
    inbox: [],
    nextMail: 1,
    tactic: null,
    training: { plan: [[0, 1], [2, 3], [8, 8], [0, 1], [4, 5], [3, 8], [8, 8]], load: 1, focus: {} },
    staff: {},
    market: { bids: [], listed: [], short: [], log: [] },
    scout: { know: {}, tasks: [] },
    money: { ledger: {}, log: [] },
    history: { seasons: [], records: {} },
    nations: {},
    live: null,
    rng: 0,
  }
  for (const t of pack.teams) {
    const extra = premier[t.abbr]
    setupClub(w, { ...extra, id: t.id, name: t.name, abbr: t.abbr, crest: t.crest }, 'eng-1', 'eng', 'ENG')
  }
  for (const [league, list] of Object.entries(groups)) for (const c of list) setupClub(w, c, league, league.slice(0, 3), LEAGUES[league].nation)
  for (const c of nonLeague) setupClub(w, c, null, 'non', 'ENG')
  for (const [league, list] of Object.entries(feeders)) for (const c of list) if (!w.clubs[c.id]) setupClub(w, c, null, 'feed-' + league, LEAGUES[league].nation)
  for (const c of europe) setupClub(w, c, null, 'eu', code[c.nation] || c.nation.toUpperCase())
  // Supplied Premier League squads
  for (const r of pack.players) {
    const rng = new Rng(w.seed + '/player/' + r.id),
      solid = new Rng('real/' + r.id)
    const p = newPlayer(rng, { ...r, abi: r.abi, date: w.date, age: r.born ? undefined : solid.int(20, 28), flags: r.flags, hint: r.hint, nat: packNation(r.id) || r.nat, alt: packRoles(r.id) || r.alt, traits: packTraits(r.id), solid })
    if (packCaps(r.id)?.[0]) p.caps = packCaps(r.id)
    p.con = contractFor(rng, w, p, r.club, ageOn(p.born, w.date) > 31 ? rng.int(1, 2) : rng.int(2, 5))
    w.players[p.id] = p
  }
  touchPlayers(w)
  for (const p of Object.values(w.players)) if (!p.num) giveNumber(w, p)
  for (const r of pack.players) if (packLoan(r.id)) w.players[r.id].loan = { to: packLoan(r.id), until: loanEnd(w), share: 0.6 }
  fillWorld(w)
  for (const c of Object.values(w.clubs)) {
    if (!squad(w, c.id).length) continue
    c.formation = bestFormation(squad(w, c.id))
    c.wb = Math.round((sum(owned(w, c.id), (p) => p.con.w) * 1.12) / 1e4) * 1e4
    openBooks(w, c, true)
  }
  if (club) takeOver(w, club)
  return w
}
// Real squads for every club that has one, and generated squads for league clubs that do not.
// The lookup is rebuilt once at the end.
export function fillWorld(w) {
  touchPlayers(w)
  const empty = Object.values(w.clubs).filter((c) => c.group !== 'nation' && squad(w, c.id).filter((p) => !p.loan).length < 11)
  for (const c of empty) if (!realSquad(w, c.id) && c.league) fillSquad(w, c.id)
  touchPlayers(w)
}
export function defaultTactic(w, id) {
  const list = squad(w, id).filter((p) => !p.inj && !p.ban && !p.away),
    c = w.clubs[id],
    setup = { ...defaults, roles: {}, Formation: c.formation || defaults.Formation, Mentality: 'Balanced', Passing: 'Mixed', Tempo: 'Standard', Pressing: 'Standard', 'Defensive line': 'Standard', Movement: 'Normal', Defending: 'Zonal' }
  const xi = pickXI(list, setup.Formation),
    bench = pickBench(list, xi)
  setup.roles = favourites(xi, setup)
  return { setup, xi: xi.map((p) => p?.id || null), bench: bench.map((p) => p.id), rules: { injury: true, tired: true, threshold: 65 }, fam: { [setup.Formation]: 0.7 } }
}
// Starts a club job. Used at creation and when changing clubs.
export function takeOver(w, id) {
  const c = w.clubs[id]
  w.me.club = id
  w.me.since = w.date
  w.me.board = 65
  w.me.rep = w.me.rep || Math.round(clamp(c.rep - 8, 20, 80))
  w.me.con = { w: Math.round((9000 * Math.exp((c.rep - 60) * 0.075)) / 500) * 500, end: +w.date.slice(0, 4) + (w.date.slice(5) > '06-30' ? 3 : 2) + '-06-30' }
  c.coach = { name: w.me.name, nat: w.me.nat, rep: w.me.rep, since: w.date, job: 65, user: true }
  w.tactic = defaultTactic(w, id)
  w.scout = { know: {}, tasks: [] }
  w.market = { ...w.market, listed: [], short: w.market.short || [], bids: [] }
}
export const teamValue = (w, id) => sum(owned(w, id), (p) => valueOf(p, w.date))
export const strongest = (w, league) => [...w.comps[league].teams].sort(by((id) => -power(w, id)))
export const formationShape = (f) => shapes[f]
export { POSITIONS }
export const day = (w, n) => addDays(w.date, n)
// The league a manager cares about first: his club's, else that of his national team or home country.
export const myLeague = (w) => {
  const of = (nation) => TOP.find((k) => LEAGUES[k].nation === nation)
  return w.clubs[w.me.club]?.league || of(w.me.nation?.slice(4)) || of(w.me.nat) || TOP[0]
}
