import { LEAGUES, CUPS, EURO, ACCESS, EURO_2026, NATIONAL_CUP } from '../data/leagues.js'
import { addDays, nextWeekday, by, daysBetween, weekday, sum } from './util.js'
import { Rng } from './rng.js'

// Lookup tables are derived from the save and rebuilt when fixtures change. They are never stored.
const cache = new WeakMap()
export function index(w) {
  let c = cache.get(w)
  if (c && c.n === w.fixtures.length && c.rev === (w.fxRev || 0)) return c
  c = { n: w.fixtures.length, rev: w.fxRev || 0, id: new Map(), day: new Map(), club: new Map(), comp: new Map() }
  const push = (map, k, f) => (map.has(k) ? map.get(k).push(f) : map.set(k, [f]))
  for (const f of w.fixtures) {
    c.id.set(f.id, f)
    push(c.day, f.d, f)
    push(c.club, f.h, f)
    push(c.club, f.a, f)
    push(c.comp, f.c, f)
  }
  for (const list of c.club.values()) list.sort(by((f) => f.d + f.t))
  cache.set(w, c)
  return c
}
export const touch = (w) => (w.fxRev = (w.fxRev || 0) + 1)
const stamp = (f) => f.d + f.t
// Adds or moves one fixture without rebuilding the lookup.
export function addFixture(w, f) {
  const c = index(w)
  w.fixtures.push(f)
  c.n++
  c.id.set(f.id, f)
  for (const [map, k] of [[c.day, f.d], [c.comp, f.c], [c.club, f.h], [c.club, f.a]]) map.has(k) ? map.get(k).push(f) : map.set(k, [f])
  for (const id of [f.h, f.a]) c.club.get(id).sort(by(stamp))
}
export function moveFixture(w, f, d, t) {
  const c = index(w)
  c.day.set(f.d, c.day.get(f.d).filter((x) => x !== f))
  f.d = d
  f.t = t || f.t
  c.day.has(d) ? c.day.get(d).push(f) : c.day.set(d, [f])
  for (const id of [f.h, f.a]) c.club.get(id).sort(by(stamp))
}
export const fixturesOn = (w, d) => index(w).day.get(d) || []
export const clubFixtures = (w, id) => index(w).club.get(id) || []
export const compFixtures = (w, c) => index(w).comp.get(c) || []
export const fixture = (w, id) => index(w).id.get(id)
export const reference = (year) => {
  const base = year + '-08-17'
  return nextWeekday(base, 5)
}
export function slotDate(year, slot) {
  const ref = reference(year)
  if (slot.includes(':')) {
    const [wk, day] = slot.split(':').map(Number)
    return addDays(ref, wk * 7 + day)
  }
  const wk = parseInt(slot)
  return addDays(ref, wk * 7 + (slot.endsWith('m') ? 4 : slot.endsWith('s') ? 1 : 0))
}
// Circle method with balanced home and away runs.
export function doubleRoundRobin(ids) {
  const n = ids.length,
    ring = [...ids],
    first = []
  for (let r = 0; r < n - 1; r++) {
    const round = []
    for (let i = 0; i < n / 2; i++) {
      const a = ring[i],
        b = ring[n - 1 - i]
      round.push(i === 0 ? (r % 2 ? [b, a] : [a, b]) : i % 2 ? [b, a] : [a, b])
    }
    first.push(round)
    ring.splice(1, 0, ring.pop())
  }
  return [...first, ...first.map((round) => round.map(([a, b]) => [b, a]))]
}
export function scheduleLeague(w, key, teams, year) {
  const L = LEAGUES[key],
    rng = new Rng(w.seed + '/fx/' + key + year)
  const rounds = doubleRoundRobin(rng.shuffle(teams)),
    slots = L.slots.split(' ')
  if (slots.length !== rounds.length) throw Error(key + ' needs ' + rounds.length + ' dates, has ' + slots.length)
  const out = []
  rounds.forEach((pairs, r) => {
    const date = slotDate(year, slots[r]),
      mid = slots[r].endsWith('m'),
      last = r >= rounds.length - 1
    rng.shuffle(pairs).forEach(([h, a], i) => {
      let d = date,
        t = L.times[i % L.times.length]
      if (mid) {
        d = addDays(date, i % 5 < 3 ? 0 : i % 5 === 3 ? -1 : 1)
        t = i % 2 ? '19:30' : '20:00'
      } else if (last) t = L.times.at(-1)
      else if (L.tier === 1) {
        // Spread the weekend: one Friday, Sunday games and a Monday
        const spot = i % 10
        if (spot === 9) [d, t] = [addDays(date, 2), '20:00']
        else if (spot === 8) [d, t] = [addDays(date, -1), '20:00']
        else if (spot >= 5) [d, t] = [addDays(date, 1), spot === 5 ? '16:30' : '14:00']
      }
      out.push({ id: key + ':' + year + ':' + (r + 1) + ':' + (i + 1), c: key, r: r + 1, h, a, d, t, s: null })
    })
  })
  return out
}
// Points, goal difference, goals scored, then head to head where the league uses it, finally name for display.
export function table(w, key) {
  const comp = w.comps[key]
  return tableFrom(comp.teams, compFixtures(w, key), comp.deduct, w)
}
export function tableFrom(teams, fixtures, deduct = {}, w = null) {
  const rows = new Map(teams.map((id) => [id, { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: -(deduct[id] || 0), aw: 0, ag: 0, form: [] }]))
  const played = fixtures.filter((f) => f.s).sort(by((f) => f.d + f.t))
  for (const f of played) {
    const h = rows.get(f.h),
      a = rows.get(f.a)
    if (!h || !a) continue
    const [x, y] = f.s
    h.p++, a.p++
    h.gf += x, h.ga += y, a.gf += y, a.ga += x
    a.ag += y
    if (x > y) h.w++, a.l++, (h.pts += 3)
    else if (x < y) a.w++, h.l++, a.aw++, (a.pts += 3)
    else h.d++, a.d++, h.pts++, a.pts++
    h.form.push(x > y ? 'W' : x < y ? 'L' : 'D')
    a.form.push(y > x ? 'W' : y < x ? 'L' : 'D')
  }
  const list = [...rows.values()]
  for (const r of list) r.gd = r.gf - r.ga
  return list.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || b.ag - a.ag || b.w - a.w || (w ? w.clubs[a.id].name.localeCompare(w.clubs[b.id].name) : 0))
}
export const position = (w, id) => {
  const c = w.clubs[id]
  if (!c?.league || !w.comps[c.league]) return null
  return table(w, c.league).findIndex((r) => r.id === id) + 1
}
export const compName = (w, id) => LEAGUES[id]?.name || CUPS[id]?.name || EURO[id]?.name || w.comps[id]?.name || id
export const compShort = (w, id) => LEAGUES[id]?.name || CUPS[id]?.short || EURO[id]?.short || w.comps[id]?.short || w.comps[id]?.name || id
export const isLeague = (id) => !!LEAGUES[id]
export const domestic = (id) => !EURO[id] && !id.startsWith('nat')

// --- Dates -----------------------------------------------------------------------------------------------------
const busy = (w, id, d, skip) => clubFixtures(w, id).some((f) => f.id !== skip && !f.s && Math.abs(daysBetween(f.d, d)) < 2)
export function freeDay(w, teams, want, skip = null, span = 24) {
  const tries = [0, 1, -1, 2, -2, 3, 4, -3]
  for (let i = 5; i < span; i++) tries.push(i)
  for (const n of tries) {
    const d = addDays(want, n)
    if (d <= w.date && w.live) continue
    if (!teams.some((t) => busy(w, t, d, skip))) return d
  }
  return null
}
// Puts a cup or European match on a fixed day and moves any league game that clashes.
export function place(w, f, fixed = true) {
  const notes = []
  if (!fixed) f.d = freeDay(w, [f.h, f.a], f.d) || f.d
  else
    for (const id of [f.h, f.a])
      for (const g of clubFixtures(w, id)) {
        if (g.s || Math.abs(daysBetween(g.d, f.d)) >= 2 || !isLeague(g.c)) continue
        const old = g.d
        const d = moveDay(w, g, f)
        if (d) {
          moveFixture(w, g, d, weekday(d) > 4 ? '15:00' : '19:45')
          g.was = g.was || old
          notes.push([g, old])
        }
      }
  addFixture(w, f)
  return notes
}
function moveDay(w, g, incoming) {
  const others = [g.h, g.a],
    end = addDays(w.comps[g.c].last, -2)
  const ok = (d) => d > w.date && d <= end && Math.abs(daysBetween(d, incoming.d)) >= 2 && !others.some((t) => busy(w, t, d, g.id))
  for (let n = 2; n < 75; n++) {
    const d = addDays(g.d, n),
      day = weekday(d)
    if (day > 0 && day < 4 && ok(d)) return d
  }
  for (let n = 1; n < 60; n++) for (const s of [1, -1]) if (ok(addDays(g.d, n * s))) return addDays(g.d, n * s)
  return null
}

// --- Domestic cups ---------------------------------------------------------------------------------------------
export function openCup(w, key, extra = {}) {
  const def = CUPS[key]
  let plan = def.rounds.map((r, i) => ({ ...r, prize: i }))
  if (key === 'lcup') {
    // 32 clubs must reach the third round, where the European entrants join. The first round is adjusted to fit.
    const spare = 16 - 2 * extra.euro.length
    if (spare > 0) plan[0].byes = spare
    if (spare < 0) plan = [{ name: 'Preliminary round', week: -3, day: 3, enter: plan[0].enter, byes: 72 + spare * 2, prize: 0 }, { ...plan[0], enter: [] }, ...plan.slice(1)]
  }
  w.comps[key] = { id: key, type: 'cup', name: def.name, season: w.season, round: -1, alive: [], rounds: [], plan, done: false, ...extra }
}
export function cupDate(year, r) {
  return addDays(reference(year), r.week * 7 + (r.day || 0))
}
function entrants(w, key, R) {
  const comp = w.comps[key],
    list = []
  for (const e of R.enter || []) {
    if (e === 'non') list.push(...comp.non)
    else if (e === 'rest') list.push(...w.comps['eng-1'].teams.filter((t) => !comp.euro.includes(t)))
    else if (e === 'euro') list.push(...comp.euro)
    else if (e.startsWith('feed-')) list.push(...Object.values(w.clubs).filter((c) => c.group === e && !c.league).map((c) => c.id))
    else list.push(...w.comps[e].teams)
  }
  return list
}
export const nextRound = (comp) => comp.plan?.[comp.round + 1] || null
// Draws the next round and returns any league fixtures that had to move.
export function drawRound(w, key) {
  const comp = w.comps[key],
    R = nextRound(comp)
  if (!R) return []
  const r = comp.round + 1,
    rng = new Rng(w.seed + '/draw/' + key + w.season + '/' + r)
  const field = rng.shuffle([...comp.alive, ...entrants(w, key, R)])
  let byes = R.byes ? [...field].sort(by((id) => -w.clubs[id].strength)).slice(0, R.byes) : []
  if ((field.length - byes.length) % 2) throw Error(comp.name + ' has an odd field: ' + field.length)
  const play = field.filter((x) => !byes.includes(x)),
    ties = []
  let date = cupDate(w.season, R)
  if (date <= w.date) date = addDays(w.date, 3)
  for (let i = 0; i < play.length; i += 2) ties.push({ h: play[i], a: play[i + 1], f: [] })
  comp.round = r
  comp.alive = byes
  comp.rounds.push({ name: R.name, date, ties, byes, prize: R.prize })
  const moved = []
  // Cup dates only give way to other cup matches. League games move instead.
  const free = (d, h, a) => {
    for (const n of [0, 1, -1, 2, -2]) {
      const x = addDays(d, n)
      if (x > w.date && ![h, a].some((t) => clubFixtures(w, t).some((g) => !g.s && !isLeague(g.c) && Math.abs(daysBetween(g.d, x)) < 2))) return x
    }
    return freeDay(w, [h, a], d) || d
  }
  ties.forEach((tie, i) => {
    const id = key + ':' + w.season + ':' + r + ':' + i
    // Ties are spread over two days so every match does not share one kick-off.
    const spread = ties.length === 2 && !R.legs ? i : ties.length > 2 && i % 3 === 0 ? 1 : 0
    const add = (h, a, d, leg) => {
      const day = free(addDays(d, spread), h, a)
      const t = weekday(day) > 4 ? (R.neutral ? '16:30' : ['12:30', '15:00', '15:00', '17:45'][i % 4]) : '19:45'
      const f = { id: id + (leg ? ':' + leg : ''), c: key, r: R.name, h, a, d: day, t, s: null, tie: i, ...(leg ? { leg } : {}), ...(R.neutral ? { n: 1 } : {}) }
      moved.push(...place(w, f))
      tie.f.push(f.id)
    }
    add(tie.h, tie.a, date, R.legs ? 1 : 0)
    if (R.legs) add(tie.a, tie.h, cupDate(w.season, R.second), 2)
  })
  return moved
}
export const aggregate = (w, tie, uptoLeg = 2) => {
  const s = [0, 0]
  tie.f.slice(0, uptoLeg).forEach((id, i) => {
    const f = fixture(w, id)
    if (!f?.s) return
    s[0] += f.s[i ? 1 : 0]
    s[1] += f.s[i ? 0 : 1]
  })
  return s
}
// Decides a tie from its stored fixtures. Penalties never add to the goals.
export function tieWinner(w, tie) {
  const list = tie.f.map((id) => fixture(w, id))
  if (list.some((f) => !f?.s)) return null
  const [a, b] = aggregate(w, tie),
    last = list.at(-1)
  if (a !== b) return a > b ? tie.h : tie.a
  if (last.pk) return last.pk[0] > last.pk[1] ? last.h : last.a
  return null
}
export function closeRound(w, comp) {
  const R = comp.rounds.at(-1)
  if (!R || R.closed) return null
  const winners = R.ties.map((t) => tieWinner(w, t))
  if (winners.some((x) => !x)) return null
  R.closed = true
  R.ties.forEach((t, i) => (t.w = winners[i]))
  comp.alive = [...(R.byes || []), ...winners]
  return winners
}

// --- Continental competitions ----------------------------------------------------------------------------------
// Opponent graph for a league phase: every club meets the same number from each pot, balanced home and away.
export function leaguePhase(clubs, games, pots, nationOf, rng) {
  const size = clubs.length / pots,
    per = games / pots
  const count = () => clubs.length
  for (let attempt = 0; attempt < 400; attempt++) {
    const pot = Array.from({ length: pots }, (_, i) => rng.shuffle(clubs.slice(i * size, (i + 1) * size)))
    const pairs = []
    let ok = true
    const foreign = new Map()
    // Domestic opponents are avoided. The rule is relaxed only when one country fills most of a pot.
    const cap = attempt < 60 ? 2 : attempt < 120 ? 3 : 8
    const allow = (a, b) => {
      const na = nationOf(a),
        nb = nationOf(b)
      if (na === nb) return attempt > 180
      return (foreign.get(a + nb) || 0) < cap && (foreign.get(b + na) || 0) < cap
    }
    const note = (a, b) => {
      foreign.set(a + nationOf(b), (foreign.get(a + nationOf(b)) || 0) + 1)
      foreign.set(b + nationOf(a), (foreign.get(b + nationOf(a)) || 0) + 1)
      pairs.push([a, b])
    }
    const seen = new Set()
    for (let i = 0; i < pots && ok; i++)
      for (let j = i; j < pots && ok; j++) {
        if (i === j) {
          if (per === 2) {
            // One cycle through the pot gives each club a home and an away game.
            const ring = cycle(pot[i], allow, rng)
            if (!ring) ok = false
            else ring.forEach((a, k) => note(a, ring[(k + 1) % ring.length]))
          } else {
            // Six pots of six: three ties inside the pot
            const m = matching(pot[i], allow, rng)
            if (!m) ok = false
            else m.forEach(([a, b]) => note(a, b))
          }
        } else
          for (let leg = 0; leg < (per === 2 ? 2 : 1); leg++) {
            const m = assign(pot[i], pot[j], (a, b) => allow(a, b) && !seen.has(a + b), rng)
            if (!m) {
              ok = false
              break
            }
            m.forEach(([a, b]) => {
              seen.add(a + b)
              note(...(per === 2 ? (leg ? [b, a] : [a, b]) : (i + j) % 2 ? [a, b] : [b, a]))
            })
          }
      }
    if (!ok || pairs.length !== (count() * games) / 2) continue
    const rounds = colour(pairs, games, clubs, rng)
    if (rounds) return rounds
  }
  throw Error('League phase draw failed')
}
function cycle(list, allow, rng) {
  const n = list.length
  for (let t = 0; t < 60; t++) {
    const s = rng.shuffle(list)
    if (s.every((a, i) => allow(a, s[(i + 1) % n]))) return s
  }
  // Depth-first fallback for crowded pots
  const path = [list[0]],
    go = () => {
      if (path.length === n) return allow(path.at(-1), path[0])
      for (const x of list) {
        if (path.includes(x) || !allow(path.at(-1), x)) continue
        path.push(x)
        if (go()) return true
        path.pop()
      }
      return false
    }
  return go() ? path : null
}
function matching(list, allow, rng) {
  for (let t = 0; t < 80; t++) {
    const s = rng.shuffle(list),
      m = []
    for (let i = 0; i < s.length; i += 2) if (allow(s[i], s[i + 1])) m.push([s[i], s[i + 1]])
    if (m.length === s.length / 2) return m
  }
  return null
}
function assign(A, B, allow, rng) {
  const match = new Map(),
    order = rng.shuffle(B)
  const seek = (a, seen) => {
    for (const b of order) {
      if (seen.has(b) || !allow(a, b)) continue
      seen.add(b)
      if (!match.has(b) || seek(match.get(b), seen)) {
        match.set(b, a)
        return true
      }
    }
    return false
  }
  for (const a of A) if (!seek(a, new Set())) return null
  return [...match].map(([b, a]) => [a, b])
}
// Splits a regular graph into matchdays by repeatedly removing a perfect matching.
function colour(pairs, games, clubs, rng) {
  for (let t = 0; t < 60; t++) {
    let left = rng.shuffle(pairs)
    const rounds = []
    for (let r = 0; r < games; r++) {
      const m = perfect(left, clubs, rng)
      if (!m) break
      rounds.push(m)
      const used = new Set(m)
      left = left.filter((p) => !used.has(p))
    }
    if (rounds.length === games) return rounds
  }
  return null
}
function perfect(pairs, clubs, rng) {
  const adj = new Map(clubs.map((c) => [c, []]))
  for (const p of pairs) {
    adj.get(p[0]).push(p)
    adj.get(p[1]).push(p)
  }
  const used = new Set(),
    out = []
  let steps = 0
  const go = () => {
    if (++steps > 6000) return false
    let best = null,
      options = null
    for (const c of clubs) {
      if (used.has(c)) continue
      const o = adj.get(c).filter((p) => !used.has(p[0]) && !used.has(p[1]))
      if (!o.length) return false
      if (!options || o.length < options.length) [best, options] = [c, o]
      if (o.length === 1) break
    }
    if (!best) return true
    for (const p of rng.shuffle(options)) {
      used.add(p[0])
      used.add(p[1])
      out.push(p)
      if (go()) return true
      out.pop()
      used.delete(p[0])
      used.delete(p[1])
    }
    return false
  }
  return go() ? out : null
}
export function openEuro(w, key, clubs) {
  const E = EURO[key],
    rng = new Rng(w.seed + '/euro/' + key + w.season)
  const seeded = [...clubs].sort(by((id) => -w.clubs[id].rep * 1000 - w.clubs[id].strength))
  const rounds = leaguePhase(seeded, E.games, E.pots, (id) => w.clubs[id].nation, rng)
  w.comps[key] = { id: key, type: 'euro', name: E.name, season: w.season, teams: seeded, pots: Array.from({ length: E.pots }, (_, i) => seeded.slice((i * 36) / E.pots, ((i + 1) * 36) / E.pots)), stage: 'league', rounds: [], done: false }
  const moved = []
  rounds.forEach((pairs, r) =>
    rng.shuffle(pairs).forEach(([h, a], i) => {
      const last = r === rounds.length - 1
      const d = addDays(slotDate(w.season, E.md[r]), last || key !== 'ucl' ? 0 : i % 2)
      moved.push(...place(w, { id: key + ':' + w.season + ':L' + (r + 1) + ':' + i, c: key, r: r + 1, h, a, d, t: last ? '20:00' : i % 4 === 0 ? '17:45' : '20:00', s: null }))
    }),
  )
  return moved
}
export const euroTable = (w, key) => tableFrom(w.comps[key].teams, compFixtures(w, key).filter((f) => f.tie == null), {}, w)
const STAGES = ['po', 'r16', 'qf', 'sf', 'final']
export const stageName = { po: 'Knockout play-offs', r16: 'Round of 16', qf: 'Quarter-finals', sf: 'Semi-finals', final: 'Final' }
// Moves a European competition on when its current stage is complete. Returns fixtures that had to move.
export function advanceEuro(w, key) {
  const comp = w.comps[key],
    E = EURO[key]
  if (comp.done) return null
  if (comp.stage === 'league') {
    if (compFixtures(w, key).some((f) => !f.s)) return null
    const t = euroTable(w, key).map((r) => r.id)
    comp.final = t
    comp.stage = 'po'
    // 9-16 are seeded against 17-24. Paths keep the top two apart until the final.
    const rng = new Rng(w.seed + '/ko/' + key + w.season)
    const ties = []
    for (let i = 0; i < 4; i++) {
      const high = rng.shuffle([t[8 + i * 2], t[9 + i * 2]]),
        low = rng.shuffle([t[23 - i * 2], t[22 - i * 2]])
      ties.push([low[0], high[0], i], [low[1], high[1], i])
    }
    return knockout(w, key, 'po', ties)
  }
  const R = comp.rounds.at(-1)
  const winners = closeRound(w, comp)
  if (!winners) return null
  const rng = new Rng(w.seed + '/ko2/' + key + w.season + comp.stage)
  if (comp.stage === 'po') {
    const top = comp.final
    const seeds = [0, 1, 2, 3].map((i) => rng.shuffle([top[i * 2], top[i * 2 + 1]]))
    // Seeds 1/2 meet the 15/16 path, 3/4 the 13/14 path, and so on.
    const path = [3, 2, 1, 0]
    const slots = [[], []]
    seeds.forEach((pair, i) => pair.forEach((s, side) => slots[side].push([winners[path[i] * 2 + side], s, i])))
    const half = (x) => [x[0], x[3], x[2], x[1]]
    comp.stage = 'r16'
    return knockout(w, key, 'r16', [...half(slots[0]), ...half(slots[1])])
  }
  if (comp.stage === 'final') {
    comp.done = true
    comp.winner = winners[0]
    comp.runner = R.ties[0].h === winners[0] ? R.ties[0].a : R.ties[0].h
    return []
  }
  const next = STAGES[STAGES.indexOf(comp.stage) + 1]
  comp.stage = next
  const ties = []
  for (let i = 0; i < winners.length; i += 2) ties.push(rng.chance(0.5) ? [winners[i], winners[i + 1]] : [winners[i + 1], winners[i]])
  return knockout(w, key, next, ties)
}
function knockout(w, key, stage, pairs) {
  const E = EURO[key],
    comp = w.comps[key],
    dates = stage === 'final' ? [E.final] : E[stage],
    moved = []
  const ties = pairs.map(([h, a], i) => {
    const tie = { h, a, f: [] }
    dates.forEach((slot, leg) => {
      const d = addDays(slotDate(w.season, slot), key === 'ucl' && stage !== 'final' ? i % 2 : 0)
      const f = { id: key + ':' + w.season + ':' + stage + ':' + i + ':' + (leg + 1), c: key, r: stage, h: leg ? a : h, a: leg ? h : a, d, t: '20:00', s: null, tie: i, ...(dates.length > 1 ? { leg: leg + 1 } : { n: 1 }) }
      moved.push(...place(w, f))
      tie.f.push(f.id)
    })
    return tie
  })
  comp.rounds.push({ name: stageName[stage], stage, date: slotDate(w.season, dates[0]), ties, byes: [] })
  return moved
}

// --- Promotion play-offs ---------------------------------------------------------------------------------------
export function openPlayoff(w, league) {
  const L = LEAGUES[league],
    t = table(w, league).map((r) => r.id),
    [a, b] = L.playoff
  const seeds = t.slice(a - 1, b),
    key = 'po-' + league
  w.comps[key] = { id: key, type: 'playoff', league, name: L.name + ' play-offs', short: 'Play-offs', season: w.season, seeds, rounds: [], alive: [], done: false }
  if (seeds.length === 6) return playoffRound(w, key, 'Eliminators', [[seeds[2], seeds[5]], [seeds[3], seeds[4]]], 1)
  return playoffRound(w, key, 'Semi-finals', [[seeds[3], seeds[0]], [seeds[2], seeds[1]]], 2)
}
function playoffRound(w, key, name, pairs, legs) {
  const comp = w.comps[key],
    n = comp.rounds.length
  const ties = pairs.map(([h, a], i) => {
    const tie = { h, a, f: [] }
    for (let leg = 1; leg <= legs; leg++) {
      const f = { id: key + ':' + w.season + ':' + n + ':' + i + ':' + leg, c: key, r: name, h: leg === 2 ? a : h, a: leg === 2 ? h : a, d: addDays(w.date, 4 + i + (leg - 1) * 4), t: name === 'Final' ? '15:00' : '19:45', s: null, tie: i, ...(legs > 1 ? { leg } : {}), ...(name === 'Final' ? { n: 1 } : {}) }
      place(w, f)
      tie.f.push(f.id)
    }
    return tie
  })
  comp.rounds.push({ name, date: addDays(w.date, 4), ties, byes: [] })
}
export function advancePlayoff(w, key) {
  const comp = w.comps[key]
  if (comp.done) return false
  const last = comp.rounds.at(-1).name,
    winners = closeRound(w, comp)
  if (!winners) return false
  if (last === 'Eliminators') {
    // The higher surviving seed meets the lower semi-finalist.
    const order = winners.sort(by((id) => comp.seeds.indexOf(id)))
    playoffRound(w, key, 'Semi-finals', [[order[1], comp.seeds[0]], [order[0], comp.seeds[1]]], 2)
  } else if (last === 'Semi-finals') playoffRound(w, key, 'Final', [winners], 1)
  else {
    comp.done = true
    comp.winner = winners[0]
  }
  return true
}

// --- European qualification ------------------------------------------------------------------------------------
export function qualify(w) {
  const out = { ucl: [], uel: [], uecl: [] },
    taken = new Set()
  const add = (k, id) => {
    if (!id || taken.has(id)) return false
    out[k].push(id)
    taken.add(id)
    return true
  }
  for (const [k, n] of [['uel', 'ucl'], ['uecl', 'uel']]) if (w.comps[k]?.winner) add(n, w.comps[k].winner)
  if (w.comps.ucl?.winner) add('ucl', w.comps.ucl.winner)
  for (const [lg, [a, b, c]] of Object.entries(ACCESS)) {
    const t = table(w, lg).map((r) => r.id)
    let left = [a, b, c]
    for (const id of t.slice(0, a)) if (add('ucl', id) || out.ucl.includes(id)) left[0]--
    const cups = [['uel', w.comps[NATIONAL_CUP[LEAGUES[lg].nation]]?.winner], ...(lg === 'eng-1' ? [['uecl', w.comps.lcup?.winner]] : [])]
    // Cup winners take a place unless already qualified. It then passes to the next league position.
    for (const [k, id] of cups) if (id && w.clubs[id].league && add(k, id)) left[k === 'uel' ? 1 : 2]--
    for (const id of t) {
      if (taken.has(id)) continue
      if (left[1] > 0) add('uel', id), left[1]--
      else if (left[2] > 0) add('uecl', id), left[2]--
      else break
    }
  }
  // Remaining places go to other associations: champions by strength with yearly variation.
  const rng = new Rng(w.seed + '/access/' + w.season)
  const others = Object.values(w.clubs).filter((c) => c.group === 'eu')
  const form = new Map(others.map((c) => [c.id, c.strength + rng.normal(0, 2.2)]))
  const count = {}
  for (const c of others.sort(by((x) => -form.get(x.id)))) {
    count[c.nation] = (count[c.nation] || 0) + 1
    const k = out.ucl.length < 36 && count[c.nation] < 3 ? 'ucl' : out.uel.length < 36 && count[c.nation] < 4 ? 'uel' : 'uecl'
    if (out[k].length < 36) add(k, c.id)
  }
  // Any gaps are filled from the next clubs in the five largest leagues.
  for (const k of ['ucl', 'uel', 'uecl'])
    for (const id of Object.values(w.clubs).filter((c) => c.league && LEAGUES[c.league].tier === 1 && !taken.has(c.id)).sort(by((c) => -c.strength)).map((c) => c.id)) if (out[k].length < 36) add(k, id)
  return out
}
export function euroFirstSeason(w) {
  const id = (s) => 'club:' + s
  const out = { ucl: EURO_2026.ucl.split(' ').map(id), uel: EURO_2026.uel.split(' ').map(id), uecl: (EURO_2026.uecl || '').split(' ').filter(Boolean).map(id) }
  const taken = new Set([...out.ucl, ...out.uel, ...out.uecl])
  const rest = Object.values(w.clubs).filter((c) => c.group === 'eu' && !taken.has(c.id)).sort(by((c) => -c.strength))
  for (const c of rest) if (out.uecl.length < 36) out.uecl.push(c.id)
  return out
}
export const goalsFor = (list) => sum(list, (f) => (f.s ? f.s[0] + f.s[1] : 0))
export const roundText = (f) => (typeof f.r === 'number' ? (isLeague(f.c) ? 'Matchweek ' : 'Matchday ') + f.r : f.r || '')
