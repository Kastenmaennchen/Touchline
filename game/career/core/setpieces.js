import { shapes } from '../../data.js'
import { A, basePos } from './players.js'
import { clamp } from './util.js'

// Set-piece plans. They live in the tactical setup under "set", so they are saved, queued and replayed with it.
// A setup without "set" comes from a match that started before plans existed and keeps the old behaviour.
export const TARGETS = ['Mixed', 'Near post', 'Centre', 'Far post', 'Edge of the area', 'Short']
export const AIMS = ['Mixed', 'Shoot', 'Cross', 'Short']
export const NUMBERS = ['Fewer', 'Standard', 'More']
export const STYLES = ['Zonal', 'Mixed', 'Man-to-man']
export const FORWARD = ['None', 'One', 'Two']
export const ZONE = { 'Near post': 'near', Centre: 'centre', 'Far post': 'far', 'Edge of the area': 'edge', Short: 'short' }
export const JOBS = {
  attack: { near: 'Near post', centre: 'Centre', far: 'Far post', keeper: 'Crowd keeper', edge: 'Edge of the area', short: 'Come short', back: 'Stay back' },
  guard: { near: 'Near post', centre: 'Centre', far: 'Far post', mark: 'Mark a man', edge: 'Edge of the area', up: 'Stay forward' },
}
export const plain = { corner: { left: null, right: null, to: 'Mixed', push: 'Standard', jobs: {} }, free: { shoot: null, cross: null, aim: 'Mixed', to: 'Mixed', push: 'Standard', jobs: {} }, guard: { style: 'Mixed', up: 'One', jobs: {} }, pens: [] }
// The complete plan, with every missing choice filled in
export const readSet = (setup) => {
  const s = setup.set || {}
  return { corner: { ...plain.corner, ...s.corner }, free: { ...plain.free, ...s.free }, guard: { ...plain.guard, ...s.guard }, pens: s.pens || [] }
}
const bases = (setup) => shapes[setup.Formation].map(([pos, w]) => ({ b: basePos(pos), w }))
const pick = (list, order) => list.map((x, i) => [i, order.indexOf(x.b), Math.abs(x.w - 50)]).filter((x) => x[0] && x[1] >= 0).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0])
// Who goes where when the manager has not chosen: tall defenders and forwards attack the ball, full-backs stay behind.
function attackJobs(list, push) {
  const jobs = Array(11).fill(null),
    cbs = pick(list, ['CB'])
  // With three central defenders, the middle one stays back.
  const spare = cbs.length > 2 ? cbs[0] : -1,
    order = [...cbs.filter((i) => i !== spare), ...pick(list, ['ST']), ...pick(list, ['LW', 'RW']), ...pick(list, ['CM', 'AM', 'DM'])]
  const n = 6 + NUMBERS.indexOf(push) - 1,
    seen = {}
  order.forEach((i, k) => {
    const b = list[i].b,
      turn = (seen[b] = (seen[b] || 0) + 1)
    jobs[i] = k < n ? { CB: ['centre', 'far'], ST: ['near', 'centre'], LW: ['near'], RW: ['far'], CM: ['centre', 'near'], AM: ['far'], DM: ['centre'] }[b][(turn - 1) % 2] || { LW: 'far', RW: 'near', AM: 'near', DM: 'far' }[b] : 'edge'
  })
  const rest = list.map((_, i) => i).filter((i) => i && !jobs[i])
  for (const i of rest) jobs[i] = 'back'
  // Never leave the halfway line empty, and hold one more player back when fewer go forward.
  const want = push === 'Fewer' ? 3 : push === 'More' ? 1 : 2
  for (const i of [...order].reverse()) if (jobs.filter((j) => j === 'back').length < want && jobs[i] === 'edge') jobs[i] = 'back'
  for (const i of [...order].reverse()) if (jobs.filter((j) => j === 'back').length < want) jobs[i] = 'back'
  for (const i of rest.filter((i) => i !== spare)) if (jobs.filter((j) => j === 'back').length > want) jobs[i] = 'edge'
  return jobs
}
const SHARES = { Zonal: ['centre', 'near', 'far', 'centre', 'near', 'far', 'centre', 'mark'], Mixed: ['centre', 'near', 'mark', 'centre', 'far', 'mark'], 'Man-to-man': ['centre', 'near', 'mark'] }
function guardJobs(list, style, up) {
  const jobs = Array(11).fill(null)
  for (const i of pick(list, ['ST', 'LW', 'RW', 'AM', 'CM']).slice(0, Math.max(0, FORWARD.indexOf(up)))) jobs[i] = 'up'
  const order = pick(list, ['CB', 'DM', 'LB', 'RB', 'CM', 'ST', 'AM', 'LW', 'RW']).filter((i) => !jobs[i])
  jobs[order.pop()] = 'edge'
  order.forEach((i, k) => (jobs[i] = (SHARES[style] || SHARES.Mixed)[k] || 'mark'))
  return jobs
}
export const jobKey = (setup, i) => setup.Formation + '/' + i
// The job of all eleven slots for "corner", "free" or "guard". The goalkeeper has none.
export function jobsOf(setup, kind, plan = readSet(setup)) {
  const list = bases(setup),
    x = plan[kind],
    auto = kind === 'guard' ? guardJobs(list, x.style, x.up) : attackJobs(list, x.push),
    names = kind === 'guard' ? JOBS.guard : JOBS.attack
  return auto.map((job, i) => {
    const own = x.jobs?.[jobKey(setup, i)]
    return i && names[own] ? own : job
  })
}
const fixed = (setup, x) => Array.from({ length: 11 }, (_, i) => !!x.jobs?.[jobKey(setup, i)])
// When the taker should have stayed back, a man from the edge of the area covers for him,
// unless the manager has put that man there himself.
export function settle({ jobs, own }, taker) {
  if (jobs[taker] !== 'back') return jobs
  const i = jobs.findLastIndex((j, k) => j === 'edge' && k !== taker && !own?.[k])
  return i < 0 ? jobs : jobs.map((j, k) => (k === i ? 'back' : j))
}
export const jobsWith = (setup, kind, taker, plan = readSet(setup)) => settle({ jobs: jobsOf(setup, kind, plan), own: fixed(setup, plan[kind]) }, taker)
export function compileSet(setup) {
  const s = readSet(setup),
    part = (kind) => ({ ...s[kind], jobs: jobsOf(setup, kind, s), own: fixed(setup, s[kind]) })
  return { corner: part('corner'), free: part('free'), guard: part('guard'), pens: s.pens }
}
// Standing places in the attackers' view: metres are percent of the pitch, y counts from the middle towards the ball.
const SPOT = {
  near: [[94.2, 7.5], [91.8, 11], [91, 5.5], [95, 13]],
  centre: [[90, 1.5], [88, -4], [91.8, -2], [87, 4.5]],
  far: [[92.3, -9], [89.8, -12.5], [94, -6.5], [88.5, -8.5]],
  keeper: [[97.2, 2.5], [97.2, -2.5], [96, 0.5]],
  edge: [[80.5, 4], [81, -9], [79, 14], [77.5, -18]],
  short: [[92, 33], [87, 28]],
  back: [[58, -11], [58, 11], [64, 0], [54, -24], [54, 24]],
}
const GUARD = {
  near: [[96.8, 6.8], [94.8, 9.6], [94, 5], [96.5, 11]],
  centre: [[95.6, 1.2], [93.6, -3], [93, 3.6], [96, -1.6]],
  far: [[96.4, -6.4], [94.2, -9.4], [94.6, -5], [96, -11]],
  edge: [[84.2, 3], [84.2, -9], [85, 13], [83, -17]],
  up: [[50, 7], [51, -12], [47, 24]],
}
export const spotOf = (guard, job, n) => {
  const list = (guard ? GUARD : SPOT)[job]
  return list[Math.min(n, list.length - 1)]
}
const inBox = (job) => job === 'near' || job === 'centre' || job === 'far' || job === 'keeper'
// Puts both sides in place for a corner or a free kick near the goal.
// "P" and "Q" receive team-relative positions of the attackers and the defenders.
export function lineUp(P, Q, attack, guard, on, off, taker, bx, by, corner, out) {
  const sign = by < 50 ? -1 : 1,
    // The line holds further out when the ball is far from goal.
    drop = corner ? 0 : clamp((90 - bx) * 0.42, 0, 9)
  const used = {},
    men = []
  for (let i = 1; i < 11; i++) {
    if (!on[i] || i === taker) continue
    const job = attack[i],
      n = (used[job] = (used[job] ?? -1) + 1),
      [x, y] = spotOf(false, job, n),
      extra = Math.max(0, n - 3)
    P[i * 2] = x - (inBox(job) ? drop : 0) - extra * 1.5
    P[i * 2 + 1] = clamp(50 + sign * (y + extra * 2.4), 4, 96)
    if (job === 'short' && !corner) P[i * 2] = clamp(bx + 4, 60, 94)
    if (inBox(job)) men.push(i)
  }
  men.sort((a, b) => threat(on[b]) - threat(on[a]))
  // Four men stand in the wall when a direct shot is possible.
  const wall = out ? [...guard.keys()].filter((i) => i && off[i] && guard[i] !== 'up').sort((a, b) => (guard[a] === 'edge' ? -1 : 0) - (guard[b] === 'edge' ? -1 : 0) || b - a).slice(0, 4) : []
  const spare = {}
  let marked = 0
  for (let i = 1; i < 11; i++) {
    if (!off[i]) continue
    let job = guard[i],
      x,
      y
    if (wall.includes(i)) {
      const dx = (100 - bx) * 1.05,
        dy = (50 - by) * 0.68,
        d = Math.hypot(dx, dy) || 1,
        k = wall.indexOf(i) - 1.5
      x = bx + ((dx / d) * 9.4 - (dy / d) * k * 1.5) / 1.05
      y = by + ((dy / d) * 9.4 + (dx / d) * k * 1.5) / 0.68
    } else {
      const m = job === 'mark' ? men[marked++] : null
      if (m != null) {
        x = P[m * 2] + 1.5
        y = P[m * 2 + 1] + (50 - P[m * 2 + 1]) * 0.12
      } else {
        if (job === 'mark') job = 'centre'
        const n = (spare[job] = (spare[job] ?? -1) + 1),
          [a, b] = spotOf(true, job, n),
          extra = Math.max(0, n - 3)
        x = a - (job === 'up' || job === 'edge' ? 0 : drop * 0.92 + extra * 1.6)
        y = clamp(50 + sign * (b + extra * 2.4), 4, 96)
      }
    }
    Q[i * 2] = 100 - x
    Q[i * 2 + 1] = 100 - y
  }
}
const threat = (p) => p.a[A.hea] * 0.4 + p.a[A.jum] * 0.25 + p.a[A.off] * 0.2 + p.a[A.str] * 0.15
// How much a man counts in the fight for a ball to a zone
const NEXT = { near: { near: 1, centre: 0.45, far: 0.15 }, centre: { near: 0.45, centre: 1, far: 0.45 }, far: { near: 0.15, centre: 0.45, far: 1 } }
export const reach = (job, zone) => (zone === 'edge' ? (job === 'edge' ? 1 : 0) : (NEXT[zone]?.[job] ?? (job === 'keeper' ? 0.35 : 0)))
export const cover = (job, zone) => (zone === 'edge' ? (job === 'edge' ? 1 : job === 'mark' ? 0.22 : 0.12) : (NEXT[zone]?.[job] ?? (job === 'mark' ? 0.62 : job === 'edge' ? 0.1 : 0)))
const mix = (p, k, ...w) => {
  let v = 0
  for (let i = 0; i < w.length; i += 2) v += p.a[w[i]] * w[i + 1]
  return v * k
}
export const serve = (p, k = 1) => mix(p, k, A.set, 0.5, A.cro, 0.35, A.tec, 0.15)
export const attackBall = (p, zone, k = 1) => (zone === 'edge' ? mix(p, k, A.lon, 0.5, A.tec, 0.3, A.off, 0.2) : mix(p, k, A.hea, 0.4, A.jum, 0.25, A.off, 0.2, A.str, 0.15))
export const defendBall = (p, job, k = 1) => (job === 'mark' ? mix(p, k, A.mar, 0.45, A.hea, 0.25, A.str, 0.15, A.jum, 0.15) : mix(p, k, A.hea, 0.4, A.pos, 0.3, A.jum, 0.3))
const EASY = { near: 0.168, centre: 0.206, far: 0.212, edge: 0.58 }
const CLAIM = { near: 0.12, centre: 0.2, far: 0.15, edge: 0.03 }
// The chances of one delivery. The match engine and the preview in the editor both use this.
// "read" says how often the same delivery has been used before in this match.
export function odds({ taker, attack, guard, on, off, zone, read = 0, bx = 97, factor = (p) => p.k ?? 1 }) {
  const men = [],
    count = (jobs, team, job) => jobs.reduce((n, j, i) => n + (j === job && team[i] && !(team === on && i === taker) ? 1 : 0), 0)
  let wa = 0,
    wd = 0,
    gq = 0
  for (let i = 1; i < 11; i++) {
    if (on[i] && i !== taker) {
      const w = reach(attack[i], zone)
      if (w) {
        wa += w
        men.push([i, w * (0.5 + attackBall(on[i], zone) / 14)])
      }
    }
    if (off[i]) {
      const w = cover(guard[i], zone)
      wd += w
      gq += w * defendBall(off[i], guard[i], factor(off[i]))
    }
  }
  const total = men.reduce((a, x) => a + x[1], 0),
    aq = total ? men.reduce((a, [i, w]) => a + w * attackBall(on[i], zone, factor(on[i])), 0) / total : 0
  const defence = wd ? gq / wd : 6,
    ratio = wa / Math.max(0.6, wd * (1 + Math.min(4, read) * 0.075)),
    keepers = Math.min(2, count(attack, on, 'keeper')),
    k = off[0]
  const quality = (on[taker] ? serve(on[taker], factor(on[taker])) : 8) * 0.5
  const base = EASY[zone] + clamp((ratio - (zone === 'edge' ? 1.05 : 0.68)) * 0.25, -0.16, 0.095) - (97 - bx) * 0.0012
  return {
    men,
    // Chance that a given team-mate gets to the ball first
    win: (i) => (men.length ? clamp(base + (quality + attackBall(on[i], zone, factor(on[i])) * 0.5 - defence - Math.min(4, read) * 0.15) * 0.022, 0.06, 0.55) : 0),
    mean: men.length ? clamp(base + (quality + aq * 0.5 - defence) * 0.022, 0.06, 0.55) : 0,
    claim: clamp(CLAIM[zone] + (k ? (k.a[A.cmd] - 12) * 0.012 : -0.1) - keepers * 0.05, 0.02, 0.4),
    foul: keepers * 0.025,
    // Second balls and the danger of a break
    share: clamp(0.29 + Math.min(3, count(attack, on, 'edge')) * 0.05 - Math.min(3, count(guard, off, 'edge')) * 0.035, 0.15, 0.5),
    broken: clamp(count(guard, off, 'up') * 0.8 + (2 - count(attack, on, 'back')) * 1.7, 0, 6),
    inside: men.length,
    back: count(attack, on, 'back'),
    edge: count(attack, on, 'edge'),
    up: count(guard, off, 'up'),
  }
}
// Where a delivery arrives. "r1" and "r2" are random numbers from 0 to 1.
export function arrival(zone, by, r1, r2) {
  const sign = by < 50 ? -1 : 1
  if (zone === 'near') return [91.5 + r1 * 4.5, 50 + sign * (3.5 + r2 * 7)]
  if (zone === 'far') return [89.5 + r1 * 5, 50 - sign * (4 + r2 * 9)]
  if (zone === 'edge') return [79 + r1 * 5, 50 + (r2 - 0.5) * 22]
  return [87 + r1 * 6, 50 + (r2 - 0.5) * 11]
}
export const mixed = (attack, on, taker, r) => {
  const w = ['near', 'centre', 'far'].map((z) => 0.5 + attack.reduce((n, j, i) => n + (on[i] && i !== taker ? reach(j, z) : 0), 0))
  let x = r * (w[0] + w[1] + w[2])
  return (x -= w[0]) < 0 ? 'near' : (x -= w[1]) < 0 ? 'centre' : 'far'
}
const strongest = (xi, f) => {
  let best = -1,
    v = -1e9
  xi.forEach((p, i) => {
    if (i && p && f(p, i) > v) [v, best] = [f(p, i), i]
  })
  return best
}
// An opponent's plan follows from his players: good headers in the area, a specialist shoots, a small side goes short.
export function planSet(xi, setup, club, gap) {
  const list = bases(setup),
    tall = xi.filter((p, i) => p && i && attackBall(p, 'centre') > 13.5).length,
    small = xi.filter((p, i) => p && i && attackBall(p, 'centre') > 11.5).length < 3,
    shooter = Math.max(0, ...xi.map((p, i) => (p && i ? p.a[A.set] * 0.7 + p.a[A.lon] * 0.3 : 0))),
    seed = [...(club || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  const best = strongest(xi, (p) => attackBall(p, 'centre')),
    favourite = ['Mixed', 'Near post', 'Mixed', 'Far post', 'Mixed'][seed % 5]
  return {
    corner: { to: small ? 'Short' : tall > 3 ? 'Mixed' : favourite, push: gap < -8 ? 'Fewer' : tall > 4 ? 'More' : 'Standard' },
    free: { aim: shooter > 15.5 ? 'Shoot' : tall > 4 ? 'Cross' : 'Mixed', to: list[best]?.b === 'CB' ? 'Far post' : 'Mixed' },
    guard: { style: STYLES[(seed >>> 3) % 3], up: gap < -6 ? 'Two' : 'One' },
  }
}
// Who takes a set piece when nobody has been chosen
export const takerScore = {
  corner: (p, pos) => (pos === 'GK' || pos === 'CB' ? -99 : p.a[A.set] * 1.3 + p.a[A.cro] * 0.6 + p.a[A.pas] * 0.4),
  cross: (p, pos) => takerScore.corner(p, pos),
  shoot: (p, pos) => (pos === 'GK' ? -99 : p.a[A.set] * 0.7 + p.a[A.lon] * 0.3),
  pen: (p, pos) => (pos === 'GK' ? -99 : p.a[A.fin] + p.a[A.com] + p.a[A.set] * 0.4),
}
export function autoTaker(xi, setup, kind, right = false) {
  const list = bases(setup),
    first = strongest(xi, (p, i) => takerScore[kind](p, list[i].b))
  // Two players share the corners, one from each side.
  return kind === 'corner' && right ? strongest(xi, (p, i) => (i === first ? -98 : takerScore.corner(p, list[i].b))) : first
}
// What a plan promises against a side of the same standard. Uses the engine's own chances, with measured finishing rates.
const FINISH = { near: 0.163, centre: 0.124, far: 0.114, edge: 0.04 }
const typical = { Formation: '4-3-3 DM Wide' }
const dummies = (xi, drop) => {
  const men = xi.filter(Boolean),
    mean = men.reduce((sum, p) => sum + (p.a[A.dec] + p.a[A.com] + p.a[A.pos]) / 3, 0) / (men.length || 1)
  return Array.from({ length: 11 }, () => ({ a: Array(28).fill(Math.max(5, mean - drop)) }))
}
export function outlook(xi, setup, kind, right = false) {
  const plan = readSet(setup),
    factor = () => 0.97
  if (kind === 'guard') {
    const guard = jobsOf(setup, 'guard', plan),
      attack = jobsOf(typical, 'corner'),
      rivals = dummies(xi, 0.4),
      zone = Object.fromEntries(['near', 'centre', 'far', 'edge'].map((z) => [z, odds({ taker: 7, attack, guard, on: rivals, off: xi, zone: z, factor })]))
    const goals = ['near', 'centre', 'far'].reduce((n, z) => n + (zone[z].mean * FINISH[z]) / 3, 0) * 100 + 2.1 * (zone.near.share / 0.355)
    return { goals, zone: { near: zone.near.mean, centre: zone.centre.mean, far: zone.far.mean }, share: zone.near.share, up: zone.near.up, guard }
  }
  const x = plan[kind],
    rivals = dummies(xi, 0.4),
    guard = jobsOf(typical, 'guard'),
    id = kind === 'corner' ? (right ? x.right : x.left) : x.cross,
    own = id ? xi.findIndex((p) => p?.id === id) : -1,
    taker = own > 0 ? own : autoTaker(xi, setup, kind === 'corner' ? 'corner' : 'cross', right),
    attack = jobsWith(setup, kind, taker, plan)
  const zones = ZONE[x.to] ? [ZONE[x.to]] : ['near', 'centre', 'far'],
    list = zones.filter((z) => z !== 'short').map((z) => [z, odds({ taker, attack, guard, on: xi, off: rivals, zone: z, factor, bx: kind === 'corner' ? 97 : 82 })])
  const any = odds({ taker, attack, guard, on: xi, off: rivals, zone: 'near', factor })
  return {
    taker,
    attack,
    // A short corner keeps the ball and has to be worked into a chance.
    first: list.length ? list.reduce((n, [, o]) => n + o.mean, 0) / list.length : null,
    goals: list.length ? (list.reduce((n, [z, o]) => n + o.mean * FINISH[z], 0) / list.length) * 100 + 2.1 * (any.share / 0.355) : 3.1,
    share: any.share,
    broken: odds({ taker, attack, guard, on: xi, off: rivals, zone: 'near', factor }).broken,
    inside: attack.filter((j, i) => i !== taker && xi[i] && inBox(j)).length,
    back: any.back,
    edge: any.edge,
  }
}
