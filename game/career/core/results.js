import { mentalities, defaults, shapes } from '../../data.js'
import { LEAGUES, EURO, CUPS, BIG } from '../data/leagues.js'
import { clamp, addDays, sum, by, daysBetween } from './util.js'
import { Rng } from './rng.js'
import { rate, ability, newPlayer, blank } from './players.js'
import { available, bans, european, serveBan, addBan, pickXI, pickBench, planFor, xiStrength } from './tactics.js'
import { createMatch, play, report, drainRate, ENGINE } from './match.js'
import { squad, power, touchPlayers, giveNumber, contractFor, ensureSquad } from './world.js'
import { aggregate, clubFixtures, isLeague } from './competitions.js'
import { crowd, matchIncome, euroResult } from './economy.js'
import { mail } from './inbox.js'
import { natSheet, person } from './nations.js'
import { planSet } from './setpieces.js'
import { chooseMovement } from './freedom.js'
import { chooseDefending } from './marking.js'
import { roleCard, favourites } from './roles.js'

export const isUser = (w, f) => !!f && ((w.me.club && (f.h === w.me.club || f.a === w.me.club)) || (w.me.nation && (f.h === w.me.nation || f.a === w.me.nation)))
export const userSide = (w, f) => (f.h === w.me.club || f.h === w.me.nation ? 0 : 1)
export const deciding = (f) => f.tie != null && (f.leg == null || f.leg === 2)
const slim = (p) => ({ id: p.id, name: p.short, num: p.num, pos: p.pos, ...(p.alt ? { alt: p.alt } : {}), ...(p.alts ? { alts: p.alts } : {}), a: [...p.a], fit: Math.round(p.fit), mor: Math.round(p.mor), prone: p.prone, rl: roleCard(p) })

// Emergency youth cover keeps every club able to field a legal side.
export function cover(w, id, list) {
  const c = w.clubs[id],
    rng = new Rng(w.seed + '/cover/' + id + w.date)
  if (c.group === 'nation') return list
  const need = []
  const keepers = list.filter((p) => p.pos === 'GK').length
  if (keepers < 1) need.push('GK')
  if (keepers < 2 && list.length > 11) need.push('GK')
  while (list.length + need.length < 14) need.push(rng.pick(['CB', 'LB', 'RB', 'CM', 'DM', 'LW', 'RW', 'ST']))
  for (const [i, pos] of need.entries()) {
    const p = newPlayer(rng, { id: 'y:' + w.date + ':' + id.slice(5) + ':' + i, club: id, nat: c.nation, pos, abi: clamp(power(w, id) * 0.62 + rng.range(4, 10), 24, 64), age: rng.int(16, 18), date: w.date, flags: ['generated'] })
    p.con = contractFor(rng, w, p, id, 2)
    p.con.w = Math.min(p.con.w, 2500)
    w.players[p.id] = p
    touchPlayers(w)
    giveNumber(w, p)
    list.push(p)
  }
  return list
}
const weight = (f) => (isLeague(f.c) ? 1 : EURO[f.c] ? (f.tie != null ? 1.1 : 0.95) : ['Quarter-finals', 'Semi-finals', 'Final'].includes(f.r) ? 1 : 0.6)
// AI selection: ability, condition, form and the size of the occasion.
export function aiSheet(w, id, f) {
  const c = w.clubs[id]
  ensureSquad(w, id)
  let list = squad(w, id).filter((p) => available(p, f.c))
  if (list.length < 14 || !list.some((p) => p.pos === 'GK')) list = cover(w, id, list)
  const big = weight(f),
    opp = f.h === id ? f.a : f.h,
    home = f.h === id && !f.n
  const gap = power(w, id) - power(w, opp),
    rng = new Rng(w.seed + '/plan/' + f.id + id)
  const rest = big < 0.8 && gap > -4
  const next = rest || gap > 10
  const score = (p, pos) => {
    const tired = p.fit < 68 ? 0.8 : p.fit < 80 ? 0.93 : 1
    return rate(p, pos) * (0.7 + p.fit * 0.003) * tired * (0.95 + p.sharp * 0.0005) * (0.97 + p.mor * 0.0004) * (next && ability(p) > c.strength + 1 ? (rest ? 0.9 : 0.975) : 1)
  }
  let formation = c.formation
  let xi = pickXI(list, formation, { score })
  if (xi.some((p, i) => p && rate(p, shapes[formation][i][0]) < ability(p) * 0.72)) {
    for (const alt of ['4-3-3 DM Wide', '4-2-3-1 Wide', '4-4-2 Flat', '3-5-2']) {
      const other = pickXI(list, alt, { score })
      if (xiStrength(other, alt) > xiStrength(xi, formation) + 1) [formation, xi] = [alt, other]
    }
  }
  const setup = { ...planFor(c, gap, home, rng), Formation: formation }
  setup.set = planSet(xi, setup, id, gap)
  setup.Movement = chooseMovement(gap, id)
  setup.Defending = chooseDefending(gap, id)
  setup.roles = favourites(xi, setup)
  return { id, setup, xi: xi.map((p) => p && slim(p)), bench: pickBench(list, xi).map(slim), familiarity: formation === c.formation ? c.fam : c.fam - 0.15 }
}
// The user's saved selection. Unavailable players are replaced by the assistant and reported.
export function userSheet(w, f) {
  const id = w.me.club,
    T = w.tactic
  let list = squad(w, id).filter((p) => available(p, f?.c))
  if (list.length < 14 || !list.some((p) => p.pos === 'GK')) list = cover(w, id, list)
  const get = (x) => list.find((p) => p.id === x) || null
  const fixed = T.xi.map(get)
  const missing = T.xi.map((x, i) => (fixed[i] ? null : x)).filter(Boolean)
  const xi = pickXI(list, T.setup.Formation, { fixed })
  let bench = (T.bench || []).map(get).filter((p) => p && !xi.includes(p))
  if (bench.length < 9) for (const p of pickBench(list, xi)) if (bench.length < 9 && !bench.includes(p)) bench.push(p)
  if (!bench.some((p) => p.pos === 'GK')) {
    const gk = list.find((p) => p.pos === 'GK' && !xi.includes(p))
    if (gk) bench = [gk, ...bench.slice(0, 8)]
  }
  return { xi, bench: bench.slice(0, 9), missing, changed: xi.some((p, i) => p?.id !== T.xi[i]) }
}
export function matchInput(w, f) {
  const comp = w.comps[f.c]
  let agg = null
  if (f.leg === 2) {
    const s = aggregate(w, comp.rounds.at(-1).ties[f.tie], 1)
    agg = [s[1], s[0]]
  }
  const side = (id) => {
    if (id.startsWith('nat:')) return natSheet(w, id, f)
    if (id !== w.me.club) return aiSheet(w, id, f)
    const s = userSheet(w, f),
      T = w.tactic
    return { id, setup: { ...JSON.parse(JSON.stringify(T.setup)), set: JSON.parse(JSON.stringify(T.setup.set || {})) }, xi: s.xi.map((p) => p && slim(p)), bench: s.bench.map(slim), user: true, staff: { ...T.rules }, familiarity: clamp(T.fam[T.setup.Formation] ?? 0.45, 0.2, 1), boost: w.training.boost || 0 }
  }
  const straight = CUPS[f.c]?.straight && !(f.r === 'Final' && CUPS[f.c].rounds.at(-1).extra) && f.leg !== 2
  return { v: ENGINE, key: w.seed + '/' + f.id, home: side(f.h), away: side(f.a), knockout: deciding(f), extra: !straight, aggregate: agg, neutral: !!f.n }
}
export function simulate(w, f) {
  return report(play(createMatch(matchInput(w, f))))
}
// Two foreign sides use a compact goals model. It posts through the same path as a full match.
// Clubs of the five big leagues play in full against each other, at home, in the cups and in Europe, and so does the manager's own division.
// While a career is being simulated up to its first day, only the manager's own league gets the full engine (w.quiet names it).
export const full = (w, f) => !w.quickAll && (!w.quiet || f.c === w.quiet) && ((BIG[w.clubs[f.h]?.league] && BIG[w.clubs[f.a]?.league]) || isUser(w, f) || (w.me.club && f.c === w.clubs[w.me.club].league) || (european(f.c) && !!(BIG[w.clubs[f.h].league] || BIG[w.clubs[f.a].league])) || (!!w.quiet && f.c === w.quiet))
const poisson = (rng, mean) => {
  const L = Math.exp(-mean)
  let k = 0,
    p = rng.next()
  while (p > L && k < 12) {
    k++
    p *= rng.next()
  }
  return k
}
export function goalsModel(rng, gap, neutral) {
  const edge = gap + (neutral ? 0 : 2.6)
  return [poisson(rng, 1.36 * Math.exp(edge * 0.05)), poisson(rng, 1.36 * Math.exp(-edge * 0.05))]
}
export function settle(w, f, rng, s, gap) {
  let pk = null,
    aet = false
  if (!deciding(f)) return { s, pk, aet }
  let agg = [0, 0]
  if (f.leg === 2) {
    const a = aggregate(w, w.comps[f.c].rounds.at(-1).ties[f.tie], 1)
    agg = [a[1], a[0]]
  }
  if (s[0] + agg[0] === s[1] + agg[1]) {
    aet = true
    const x = poisson(rng, 0.42 * Math.exp(gap * 0.04)),
      y = poisson(rng, 0.42 * Math.exp(-gap * 0.04))
    s = [s[0] + x, s[1] + y]
    if (s[0] + agg[0] === s[1] + agg[1]) {
      const win = rng.chance(0.5 + clamp(gap * 0.005, -0.1, 0.1)),
        n = rng.int(3, 5)
      pk = win ? [n, n - rng.int(1, 2)] : [n - rng.int(1, 2), n]
    }
  }
  return { s, pk, aet }
}
// Condition left after a match that is not simulated beat by beat.
export const tiredAfter = (p, min) => Math.max(20, p.fit - min * 0.57 * (p.pos === 'GK' ? 0.16 : p.pos === 'CB' ? 0.84 : 1.05) * drainRate(p.a[19], ability(p)))
export function quick(w, f) {
  const rng = new Rng(w.seed + '/' + f.id)
  ensureSquad(w, f.h)
  ensureSquad(w, f.a)
  const gap = power(w, f.h) - power(w, f.a)
  const { s, pk, aet } = settle(w, f, rng, goalsModel(rng, gap, f.n), gap)
  const ev = [],
    lines = [{}, {}]
  ;[f.h, f.a].forEach((id, side) => {
    let list = squad(w, id).filter((p) => available(p, f.c))
    if (list.length < 14 || !list.some((p) => p.pos === 'GK')) list = cover(w, id, list)
    list.sort(by((p) => -ability(p) - rng.range(0, 6) - (p.fit - 90) * 0.1))
    const xi = [...list.filter((p) => p.pos === 'GK').slice(0, 1), ...list.filter((p) => p.pos !== 'GK').slice(0, 10)]
    const won = Math.sign(s[side] - s[1 - side])
    for (const p of xi) lines[side][p.id] = { min: 90, start: true, g: 0, as: 0, r: clamp(6.65 + won * 0.28 + rng.normal(0, 0.42) + (p.pos === 'GK' && !s[1 - side] ? 0.4 : 0), 4.5, 9), e: tiredAfter(p, 90), y: 0, red: false, hurt: rng.chance(0.012) }
    const threat = { ST: 5, RW: 3, LW: 3, AM: 2.6, CM: 1.3, DM: 0.7, CB: 0.6, RB: 0.5, LB: 0.5, GK: 0 },
      supply = { ST: 1.5, RW: 3, LW: 3, AM: 3.6, CM: 2.4, DM: 1.2, CB: 0.4, RB: 1.8, LB: 1.8, GK: 0.05 }
    const minutes = Array.from({ length: s[side] }, () => rng.int(2, aet ? 118 : 92)).sort((a, b) => a - b)
    for (const min of minutes) {
      const p = rng.weighted(xi, (q) => threat[q.pos] * q.a[3]),
        b = rng.chance(0.72) ? rng.weighted(xi.filter((q) => q !== p), (q) => supply[q.pos] * q.a[11]) : null
      lines[side][p.id].g++
      lines[side][p.id].r += 0.75
      if (b) {
        lines[side][b.id].as++
        lines[side][b.id].r += 0.45
      }
      ev.push({ k: 'goal', s: side, a: p.id, b: b?.id || null, m: min > 90 && !aet ? [90, min - 90] : [min, 0] })
    }
    for (const p of xi) if (rng.chance(0.13)) lines[side][p.id].y = 1
  })
  ev.sort((a, b) => a.m[0] + a.m[1] - b.m[0] - b.m[1])
  return { score: s, pens: pk, aet, ev, lines, quick: true }
}

const INJURIES = [
  ['Knock', 3, 8, 30], ['Bruised foot', 5, 11, 12], ['Dead leg', 4, 9, 12], ['Tight hamstring', 7, 16, 14], ['Pulled hamstring', 18, 40, 12], ['Groin strain', 14, 30, 10],
  ['Twisted ankle', 12, 28, 12], ['Calf strain', 12, 26, 9], ['Sprained ankle ligaments', 30, 60, 5], ['Knee ligament injury', 50, 110, 3], ['Fractured metatarsal', 55, 90, 2], ['Torn cruciate ligament', 200, 290, 1],
]
export function injure(w, p, rng, scale = 1) {
  const med = (w.clubs[p.loan ? p.loan.to : p.club]?.fac?.medical || 8) + (p.club === w.me.club ? (w.staff.physio?.rating || 8) - 8 : 0)
  const [t, a, b] = rng.weighted(INJURIES, (x) => (scale < 1 && x[1] > 40 ? x[3] * scale : x[3]))
  const days = Math.max(2, Math.round(rng.range(a, b) * (1.12 - med * 0.013)))
  p.inj = { t, since: w.date, until: addDays(w.date, days) }
  return p.inj
}
export const gapText = (w, until) => {
  const d = Math.max(1, daysBetween(w.date, until))
  return d < 14 ? d + ' days' : d < 70 ? Math.round(d / 7) + ' weeks' : Math.round(d / 30) + ' months'
}
// The only place a result enters the save. A fixture can be posted once.
export function postResult(w, f, rep) {
  if (f.s) throw Error('Result already posted: ' + f.id)
  const rng = new Rng(w.seed + '/post/' + f.id)
  f.s = [...rep.score]
  if (rep.pens) f.pk = [...rep.pens]
  if (rep.aet) f.aet = 1
  f.att = f.att || crowd(w, f)
  const key = rep.ev.filter((e) => ['goal', 'red'].includes(e.k))
  f.e = key.map((e) => [e.k === 'red' ? 'r' : e.own ? 'o' : e.pen ? 'p' : 'g', e.s, e.m[0], e.m[1], e.a, e.b || 0])
  const mineSide = isUser(w, f) ? userSide(w, f) : -1,
    national = f.c.startsWith('nat'),
    friendly = f.c === 'fri'
  const league = isLeague(f.c),
    euro = european(f.c)
  if (mineSide >= 0 && !rep.quick) {
    const names = {}
    for (const l of rep.lines) for (const id in l) names[id] = w.players[id]?.short || id
    f.rep = { ...rep, names }
  }
  ;[f.h, f.a].forEach((id, side) => {
    const lines = rep.lines[side],
      [gf, ga] = side ? [f.s[1], f.s[0]] : f.s
    const result = gf > ga ? 1 : gf < ga ? -1 : 0
    for (const pid in lines) {
      const p = w.players[pid] || (national ? person(w, pid) : null),
        l = lines[pid]
      if (!p) continue
      const st = national ? (p.int = p.int || { ap: 0, g: 0 }) : p.st
      if (national) {
        st.ap++
        st.g += l.g
      } else if (!friendly) {
        for (const s of [p.st, league ? (p.lg = p.lg || blank()) : null]) {
          if (!s) continue
          s.ap++
          if (l.start) s.s++
          s.g += l.g
          s.as += l.as
          s.y += l.y ? 1 : 0
          s.r += l.red ? 1 : 0
          s.m += l.min
          if (l.min >= 15) {
            s.rt = Math.round((s.rt + l.r) * 100) / 100
            s.rn++
          }
          if (!ga && l.min >= 60 && ['GK', 'CB', 'LB', 'RB'].includes(p.pos)) s.cs++
        }
        p.form = [...(p.form || []), Math.round(l.r * 10) / 10].slice(-5)
      }
      p.fit = clamp(l.e, 20, 100)
      p.sharp = clamp(p.sharp + l.min * 0.13, 0, 100)
      p.last = w.date
      p.mor = clamp(p.mor + result * 1.1 + (l.r - 6.7) * 1.2 + (l.start ? 0.5 : 0), 5, 100)
      // Discipline. League bookings build towards bans; a red card covers every domestic match.
      if (!national && !friendly) {
        if (l.y && !l.red) {
          const k = league ? 'lg' : euro ? 'eur' : null
          if (k) {
            p.yc = p.yc || {}
            p.yc[k] = (p.yc[k] || 0) + 1
            const n = p.yc[k],
              games = clubFixtures(w, id).filter((x) => x.c === f.c && x.s).length
            const hit = league ? (n === 5 && games <= 19 ? 1 : n === 10 && games <= 32 ? 2 : n === 15 ? 3 : 0) : n === 3 || (n > 3 && n % 2) ? 1 : 0
            if (hit) ban(w, p, k, hit, 'bookings')
          }
        }
        if (l.red) ban(w, p, euro ? 'eur' : 'dom', l.y > 1 ? 1 : 3, 'a red card')
      }
      if (l.hurt && !p.inj) {
        const inj = injure(w, p, rng)
        if (p.club === w.me.club || p.loan?.to === w.me.club) mail(w, { k: 'medical', from: 'Medical team', title: p.name + ' injured', text: inj.t + '. Expected to be out for about ' + gapText(w, inj.until) + '.', player: p.id })
      }
    }
    // Suspensions are served by club matches the player misses.
    if (!national && !friendly) for (const p of squad(w, id)) if (p.ban && !lines[p.id]) serveBan(p, f.c)
    const c = w.clubs[id]
    if (!national && c && !c.conf) {
      c.fans = clamp(c.fans + result * 1.4 + (gf - ga) * 0.2 + (power(w, side ? f.h : f.a) - power(w, id)) * 0.05 * (result > -1 ? 1 : 0), 15, 98)
      c.fam = clamp(c.fam + 0.004, 0.4, 0.97)
      for (const p of squad(w, id)) if (!lines[p.id]) p.mor = clamp(p.mor + result * 0.4, 5, 100)
    }
  })
  for (const l of rep.lines) for (const id in l) if (w.players[id]?.ban) for (const b of bans(w.players[id])) delete b.fresh
  if (!national) {
    matchIncome(w, f)
    if (euro) euroResult(w, f)
  }
  if (mineSide >= 0 && !friendly) record(w, f, mineSide)
  return f
}
function ban(w, p, k, n, why) {
  addBan(p, k, n)
  if (p.club === w.me.club) mail(w, { k: 'ban', from: 'Competition secretary', title: p.name + ' suspended', text: p.short + ' will miss ' + 'the next ' + (n === 1 ? '' : n + ' ') + { lg: 'league ', eur: 'European ', dom: 'domestic ' }[k] + (n === 1 ? 'match' : 'matches') + ' after ' + why + '.', player: p.id })
}
function record(w, f, side) {
  const [gf, ga] = side ? [f.s[1], f.s[0]] : f.s,
    t = w.me.total
  t.p++
  t.gf += gf
  t.ga += ga
  t[gf > ga ? 'w' : gf < ga ? 'l' : 'd']++
}
export const totalGoals = (list) => sum(list, (f) => (f.s ? f.s[0] + f.s[1] : 0))
export { mentalities, defaults, LEAGUES }
