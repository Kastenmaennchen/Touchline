// Touchline match engine.
// One step resolves one passage of play (a pass, carry, duel, shot or restart). State is plain JSON.
// The same step function serves watched, accelerated, instant and background matches.
import { shapes, mentalities, defaults } from '../../data.js'
import { lookup, offset } from '../../coaching.js'
import { clamp, lerp } from './util.js'
import { seedState, draw } from './rng.js'
import { A, fit, basePos, raw } from './players.js'
import { compileSet, settle, lineUp, odds, arrival, mixed, ZONE } from './setpieces.js'
import { freedom, insight, roam, hunt, hold, keep } from './freedom.js'
import { marking, follow, trap } from './marking.js'
import { roleEffect } from './roles.js'

// A match in progress keeps the version it started with, so a saved match never changes after an update.
export const ENGINE = 2
// Condition lost per minute of play for an average outfield role. Low stamina costs much more than high stamina.
// "worn" and "spent" are the levels where injuries become more likely, "heavy" where tackles come late,
// and "early" where the opposition makes a change before the hour.
const LEGS = {
  1: { drain: (sta) => 0.5 * (1.62 - sta * 0.047), worn: 75, spent: 60, heavy: 55, early: 82 },
  2: { drain: (sta) => 0.66 * (2.11 - sta * 0.074), worn: 66, spent: 50, heavy: 47, early: 67 },
}
// "level" is a player's overall ability. A match of a lower standard is less intense and costs a little less.
const EASE = 0.45
export const drainRate = (sta, level = STANDARD * 5) => LEGS[ENGINE].drain(sta + (STANDARD - level / 5) * EASE)
// Football in every division has about as many goals. Players are therefore measured against the standard of the
// match they play in: both sides move by the same amount, so the difference between them stays the same.
// Stamina, aggression and leadership keep their real values.
const STANDARD = 16.8,
  KEEP = new Set([A.sta, A.agg, A.lea])
function lift(home, away) {
  const all = [...home.xi, ...away.xi].filter(Boolean)
  return all.length ? (STANDARD - all.reduce((sum, p) => sum + raw(p.a, p.pos), 0) / all.length) * 0.94 : 0
}
export const STAT = ['possession', 'shots', 'target', 'xg', 'corners', 'fouls', 'passes', 'tried', 'offsides', 'saves', 'yellow', 'red', 'blocked', 'tackles', 'box', 'counter']
const S = Object.fromEntries(STAT.map((k, i) => [k, i]))
const idx = (list, v) => list.indexOf(v)

export function compile(setup) {
  const s = { ...defaults, ...setup, roles: setup.roles || {} }
  let strikers = 0
  // Without wingers or an attacking midfielder, as in 3-5-2, the wing-backs supply the width much higher up.
  const bare = !shapes[s.Formation].some(([pos]) => /^(LW|RW|LM|RM|AM)$/.test(pos))
  return {
    slots: shapes[s.Formation].map(([pos, w, y], i) => {
      const [dx, wx] = offset(s, i),
        r = lookup(s, i)
      const d = 100 - y
      // In a front two, one striker drops to link with midfield.
      const link = pos === 'ST' && ++strikers > 1 ? 0.12 : 0,
        q = clamp((d - 30) / 60, 0, 1) - link
      // Wide midfielders and wing-backs join the front line when their side has the ball.
      const up = pos === 'LM' || pos === 'RM' ? 0.17 : pos === 'LWB' || pos === 'RWB' ? (bare ? 0.24 : 0.1) : 0
      return { pos, base: basePos(pos), d, w, dx, wx, q, up: q + up, role: r.role, duty: r.duty }
    }),
    men: mentalities.indexOf(s.Mentality) - 3,
    pass: idx(['Shorter', 'Mixed', 'More direct'], s.Passing) - 1,
    tempo: idx(['Lower', 'Standard', 'Higher'], s.Tempo) - 1,
    press: idx(['Less often', 'Standard', 'More often'], s.Pressing) - 1,
    line: idx(['Low', 'Standard', 'High'], s['Defensive line']) - 1,
    width: idx(['Narrow', 'Standard', 'Wide'], s.Width) - 1,
    focus: s.Focus,
    trans: s.Transition,
    free: freedom(s),
    mark: marking(s), // 0 zonal, 1 man to man, 2 hybrid press
    ease: 0, // set by refresh()
    set: setup.set ? compileSet(s) : null,
  }
}
// Set-piece plans apply as soon as one side has one. The other side then uses its automatic plan.
const planned = (m) => !!(m.plans[0].set || m.plans[1].set)
const setOf = (m, i) => m.plans[i].set || (m.plans[i].auto = m.plans[i].auto || compileSet({ ...defaults, ...m.teams[i].setup }))
const shootable = (x, y) => metres(x, y, 100, 50) < 31 && Math.abs(y - 50) < 25

// team: { id, setup, xi:[person], bench:[person], user, staff, familiarity, boost }
// person: { id, name, num, pos, alt, a, fit, mor }
export function createMatch({ v = ENGINE, key, home, away, knockout = false, extra = true, aggregate = null, neutral = false }) {
  const up = v > 1 ? lift(home, away) : 0,
    entrant = (p, slot) => entry(up ? { ...p, a: p.a.map((x, i) => (KEEP.has(i) || (i > 22 && p.pos !== 'GK') ? x : clamp(x + up, 1, 20))) } : p, slot)
  const side = (t, i) => ({
    id: t.id,
    setup: t.setup,
    user: !!t.user,
    staff: t.staff || null,
    fam: t.familiarity ?? 0.8,
    boost: t.boost || 0,
    on: t.xi.map((p, slot) => (p ? entrant(p, slot) : null)),
    bench: t.bench.map((p) => entrant(p, -1)),
    out: [],
    used: 0,
    windows: 0,
    queue: null,
    talk: 0,
    st: STAT.map(() => 0),
    lanes: [0, 0, 0],
    lost: [0, 0, 0],
    home: i === 0 && !neutral,
  })
  const m = {
    v,
    key,
    ease: up * EASE,
    rng: seedState('match/' + key),
    teams: [side(home, 0), side(away, 1)],
    knockout,
    extra,
    aggregate,
    score: [0, 0],
    pens: null,
    period: 1,
    t: 0,
    lostTime: 45,
    s: 0,
    c: 9,
    b: [50, 50],
    tr: 0,
    chain: 0,
    dead: { k: 'kickoff' },
    n: 0,
    ev: [],
    shots: [],
    over: false,
    checked: 0,
  }
  m.first = draw(m.rng) < 0.5 ? 0 : 1
  m.s = m.first
  hydrate(m)
  return m
}
function entry(p, slot) {
  return {
    id: p.id, num: p.num, name: p.name, pos: p.pos, alt: p.alt, ...(p.alts ? { alts: p.alts } : {}), ...(p.rl ? { rl: p.rl } : {}), a: p.a, prone: p.prone || 1,
    slot, e: p.fit ?? 100, start: p.fit ?? 100, mor: p.mor ?? 65, k: 1, yel: 0, hurt: false,
    r: 6.35, g: 0, as: 0, in: slot >= 0 ? 0 : null, off: null, sh: 0, tk: 0, kp: 0, ps: 0, pt: 0, sv: 0,
  }
}
// Non-serialised working data. Safe to call again after loading JSON.
export function hydrate(m) {
  const plans = m.teams.map((t) => compile(t.setup))
  Object.defineProperty(m, 'legs', { value: LEGS[m.v] || LEGS[1], enumerable: false, configurable: true })
  Object.defineProperty(m, 'plans', { value: plans, enumerable: false, configurable: true, writable: true })
  Object.defineProperty(m, 'at', { value: [new Float64Array(22), new Float64Array(22)], enumerable: false, configurable: true, writable: true })
  m.teams.forEach((_, i) => refresh(m, i))
  return m
}
const starts = [0, 0, 2700, 5400, 6300]
const lengths = [0, 2700, 2700, 900, 900]
// The clock stops at the end of normal or extra time during a shootout.
export const clockOf = (m) => (m.period > 4 ? (m.extra ? 7200 : 5400) : starts[m.period] + m.t)
export function minuteOf(m) {
  const base = starts[m.period] / 60,
    len = lengths[m.period] / 60,
    min = Math.floor(m.t / 60) + 1
  return min > len ? [base + len, min - len] : [base + min, 0]
}
export const stamp = ([a, b]) => a + (b ? '+' + b : '') + '’'

// A player's working multiplier: condition, morale, familiarity with the slot, tactics and the venue.
function refresh(m, i) {
  const t = m.teams[i],
    plan = m.plans[i]
  const men = t.on.filter(Boolean).length
  // Free movement only works as well as the players read the game and know each other.
  plan.ease = plan.free > 0 ? insight(t.on) * 0.16 + (t.fam - 0.8) * 0.6 - 0.18 : plan.free < 0 ? 0.03 - (t.fam - 0.8) * 0.25 : 0
  for (const p of t.on) {
    if (!p) continue
    const tired = p.e >= 75 ? 1 : 1 - (75 - p.e) * 0.0042
    const f = fit(p, plan.slots[p.slot].pos)
    p.k =
      (0.35 + 0.65 * f) * tired * (0.955 + p.mor * 0.0007) * (0.955 + t.fam * 0.05) * (1 + t.talk * 0.012 + t.boost * 0.01) *
      (t.home ? 1.029 : 0.981) * (p.hurt ? 0.55 : 1) * (men < 11 ? 1 - (11 - men) * 0.018 : 1)
    // A player shows more in a role he likes.
    if (p.rl) p.k *= roleEffect(p.rl, plan.slots[p.slot].base, plan.slots[p.slot].role)
  }
}
const mix = (p, ...w) => {
  let v = 0
  for (let i = 0; i < w.length; i += 2) v += p.a[w[i]] * w[i + 1]
  return v * p.k
}

// Team-relative positions: x 0 (own goal) to 100, y 0 (left) to 100 (right).
const attackLines = (plan, bx) => [clamp(bx - 29 + plan.line * 2.5 + plan.men * 1.3, 20, 55), clamp(bx + 25 + plan.men * 1.2, 50, 85.5 + plan.men * 0.4)]
function attackShape(out, plan, on, bx, by, sp) {
  const [back, front] = attackLines(plan, bx)
  const wide = 1 + plan.width * 0.12 - (plan.focus === 'Through middle' ? 0.1 : 0),
    lean = plan.focus === 'Left flank' ? -5 : plan.focus === 'Right flank' ? 5 : 0
  for (let i = 0; i < 11; i++) {
    if (!on[i]) {
      out[i * 2] = -99
      continue
    }
    const s = plan.slots[i]
    if (s.pos === 'GK') {
      out[i * 2] = 4 + bx * 0.09 + s.dx * 0.8
      out[i * 2 + 1] = 50 + (by - 50) * 0.07
      continue
    }
    let x = back + s.up * (front - back) + s.dx,
      y = 50 + (s.w - 50) * (wide + s.wx) + (by - 50) * 0.17 + (s.q > 0.2 ? lean : 0)
    if (sp === 'box') {
      // Forwards and the far winger attack the area when the ball is wide and high.
      if (s.base === 'ST') {
        x = 89.5
        y = 50 + (50 - by) * 0.1 + (s.w - 50) * 0.35
      } else if ((s.base === 'LW' || s.base === 'RW') && (s.w - 50) * (by - 50) < 0) {
        x = 89
        y = 50 + (s.w - 50) * 0.36
      } else if (s.base === 'AM' || (s.base === 'CM' && s.duty === 'Attack')) x = Math.max(x, 84)
    } else if (bx > 63) {
      // With the ball central and high, wide forwards run inside and midfielders arrive late.
      const push = clamp((bx - 63) / 18, 0, 1)
      if (s.base === 'LW' || s.base === 'RW') {
        const far = (s.w - 50) * (by - 50) < 0 ? 1 : 0.62
        x = Math.max(x, 80 + push * 7)
        y = y + (50 + (s.w - 50) * 0.4 - y) * push * far
      } else if (s.base === 'AM') x = Math.max(x, 74 + push * 7)
      else if (s.base === 'CM') x = Math.max(x, 66 + push * (s.duty === 'Attack' ? 13 : 8))
      else if (s.base === 'ST') y += (by - 50) * -0.18 * push
    }
    out[i * 2] = clamp(x, 3, 96)
    out[i * 2 + 1] = clamp(y, 4, 96)
  }
}
function defendShape(out, plan, on, bx, by) {
  const back = clamp(bx * 0.6 - 7 + plan.line * 3 + plan.men * 1.1, 9, 53),
    front = clamp(bx + 12 + plan.press * 4 + plan.men, 30, 78)
  for (let i = 0; i < 11; i++) {
    if (!on[i]) {
      out[i * 2] = -99
      continue
    }
    const s = plan.slots[i]
    if (s.pos === 'GK') {
      out[i * 2] = clamp(3 + (bx - 25) * 0.1 + s.dx * 0.6, 2, 12)
      out[i * 2 + 1] = 50 + (by - 50) * 0.16
      continue
    }
    out[i * 2] = clamp(back + s.q * (front - back) + s.dx * 0.4, 4, 90)
    out[i * 2 + 1] = clamp(50 + (s.w - 50) * (0.76 + plan.width * 0.04) + (by - 50) * 0.36, 5, 95)
  }
}
// Fills m.at with team-relative positions for the current ball and possession.
export function arrange(m) {
  const s = m.s,
    o = 1 - s,
    P = m.at[s],
    Q = m.at[o],
    T = m.teams[s],
    O = m.teams[o]
  const bx = s ? 100 - m.b[0] : m.b[0],
    by = s ? 100 - m.b[1] : m.b[1]
  const d = m.dead
  if (d?.k === 'kickoff') {
    for (const i of [0, 1]) {
      defendShape(m.at[i], m.plans[i], m.teams[i].on, 50, 50)
      for (let j = 0; j < 11; j++) if (m.teams[i].on[j]) m.at[i][j * 2] = Math.min(m.at[i][j * 2] * 0.92, i === s && j === m.c ? 50 : 46)
    }
    return
  }
  attackShape(P, m.plans[s], T.on, bx, by, d?.k === 'corner' || (bx > 74 && Math.abs(by - 50) > 24) ? 'box' : '')
  defendShape(Q, m.plans[o], O.on, 100 - bx, 100 - by)
  if (d && planned(m) && (d.k === 'corner' || (d.k === 'freekick' && bx > 66) || (d.k === 'finish' && m.sp))) {
    // Everybody takes the place his job gives him, and keeps it until the first header or shot.
    const at = m.sp && d.k === 'finish' ? m.sp : { k: d.k, c: m.c, x: bx, y: by },
      jobs = settle(setOf(m, s)[at.k === 'corner' ? 'corner' : 'free'], at.c)
    lineUp(P, Q, jobs, setOf(m, o).guard.jobs, T.on, O.on, at.c, at.x, at.y, at.k === 'corner' || d.k === 'finish', d.k === 'freekick' && shootable(bx, by))
    P[at.c * 2] = at.x
    P[at.c * 2 + 1] = at.y
    if (m.c != null && T.on[m.c]) {
      P[m.c * 2] = bx
      P[m.c * 2 + 1] = by
    }
    return
  }
  if (d?.k === 'corner' || d?.k === 'pen') {
    // Centre-backs join the attack for corners. Everyone waits outside the area for a penalty.
    for (let j = 1; j < 11; j++) {
      const slot = m.plans[s].slots[j]
      if (T.on[j]) {
        if (d.k === 'corner') {
          if (slot.base === 'CB') {
            P[j * 2] = 90
            P[j * 2 + 1] = 42 + (slot.w - 50) * 0.3 + (j % 2) * 8
          } else if (slot.base === 'RB' || slot.base === 'LB') P[j * 2] = 58
        } else {
          P[j * 2] = Math.min(P[j * 2], 81 - (j % 3) * 3)
          P[j * 2 + 1] = 14 + j * 7
        }
      }
      if (O.on[j]) {
        const q = m.plans[o].slots[j]
        Q[j * 2] = d.k === 'corner' ? (q.base === 'ST' ? 34 : 5 + (j % 4) * 2.6) : Math.max(Q[j * 2], 18 + (j % 3) * 2)
        Q[j * 2 + 1] = d.k === 'corner' ? 33 + j * 3.3 : 12 + j * 7.2
      }
    }
    return
  }
  if (!d || d.k === 'throw') {
    const [a, b] = [m.plans[s].free, m.plans[o].free]
    if (b > 0) hunt(O, m.plans[o], Q, 100 - bx, 100 - by)
    else if (b < 0 && m.plans[o].mark !== 1) hold(O, Q)
    if (a > 0) roam(T, m.plans[s], P, Q, O.on, m.c, bx, by, m.n)
    else if (a < 0) keep(T, m.plans[s], P, by, ...attackLines(m.plans[s], bx), bx > 74 && Math.abs(by - 50) > 24)
  } else for (const t of m.teams) if (t.roam) t.roam.fill(0)
  // A side caught upfield needs time to recover its shape.
  if (m.tr > 0) {
    const late = clamp(m.tr * (0.15 + m.plans[o].men * 0.045 - (m.plans[o].trans === 'Regroup' ? 0.05 : 0)), 0, 0.85)
    for (let j = 1; j < 11; j++) if (O.on[j]) Q[j * 2] = lerp(Q[j * 2], Math.min(66, 28 + m.plans[o].slots[j].q * 46), late)
  }
  // A break from a cleared corner: only the men who stayed back are behind the ball, and those who stayed forward lead it.
  if (m.tr > 0 && m.brk?.s === s) {
    const jobs = settle(setOf(m, o)[m.brk.k], m.brk.c),
      ahead = setOf(m, s).guard.jobs,
      late = clamp(0.2 + m.tr * 0.22, 0, 0.9)
    for (let j = 1; j < 11; j++) {
      if (O.on[j] && jobs[j] !== 'back') Q[j * 2] = lerp(Q[j * 2], 84, late)
      else if (O.on[j]) Q[j * 2] = lerp(Q[j * 2], Math.min(44, 96 - bx), 0.7)
      if (T.on[j] && ahead[j] === 'up') P[j * 2] = Math.max(P[j * 2], clamp(bx + 22, 52, 88))
    }
  }
  const mark = !d || d.k === 'throw' || d.k === 'goalkick' || (d.k === 'freekick' && bx <= 66) ? m.plans[o].mark : 0
  if (mark === 1) follow(O, m.plans[o], m.plans[s], Q, P, T.on, 100 - by, m.tr)
  else if (O.marks) O.marks.fill(-1)
  if (mark === 2) trap(O, m.plans[o], Q, P, T.on, m.c, 100 - bx, 100 - by, m.tr)
  // Defenders pick up the nearest runner, and the closest man engages the ball.
  let first = -1,
    dist = 1e9
  for (let j = 1; j < 11; j++) {
    if (!O.on[j]) continue
    if (mark !== 1 && m.plans[o].slots[j].q < 0.12) {
      let near = 13,
        nx = 0,
        ny = 0
      for (let k = 1; k < 11; k++) {
        if (!T.on[k] || k === m.c) continue
        const x = 100 - P[k * 2],
          y = 100 - P[k * 2 + 1],
          g = long2((x - Q[j * 2]) * 1.05, (y - Q[j * 2 + 1]) * 0.68)
        if (g < near) [near, nx, ny] = [g, x, y]
      }
      if (near < 13) {
        Q[j * 2] = lerp(Q[j * 2], nx - 1.6, 0.42)
        Q[j * 2 + 1] = lerp(Q[j * 2 + 1], ny, 0.46)
      }
    }
    const g = long2((100 - bx - Q[j * 2]) * 1.05, (100 - by - Q[j * 2 + 1]) * 0.68)
    if (g < dist) [dist, first] = [g, j]
  }
  if (first > 0 && !d) {
    const close = clamp(0.5 + m.plans[o].press * 0.13 - (bx < 35 ? 0.16 - m.plans[o].press * 0.12 : 0), 0.1, 0.8)
    Q[first * 2] = lerp(Q[first * 2], 100 - bx - 1.5, close)
    Q[first * 2 + 1] = lerp(Q[first * 2 + 1], 100 - by, close)
  }
  if (m.c != null && T.on[m.c]) {
    P[m.c * 2] = bx
    P[m.c * 2 + 1] = by
  }
}
const long2 = (x, y) => Math.sqrt(x * x + y * y)
const metres = (ax, ay, bx, by) => long2((ax - bx) * 1.05, (ay - by) * 0.68)
const sig = (x) => 1 / (1 + Math.exp(-x))
export function chanceQuality(x, y) {
  const dx = Math.max(0.6, (100 - x) * 1.05),
    dy = Math.abs(y - 50) * 0.68,
    d = Math.hypot(dx, dy)
  const ang = Math.atan2(7.32 * dx, dx * dx + dy * dy - 13.4)
  return sig(0.44 - 0.18 * d + 0.66 * (ang < 0 ? ang + Math.PI : ang))
}
function log(m, k, s, p, extra = {}) {
  const e = { m: minuteOf(m), k, s, a: p?.id || null, ...extra }
  m.ev.push(e)
  return e
}
const abs = (s, x, y) => (s ? [100 - x, 100 - y] : [x, y])

// Advance one beat. Returns a description for the display, or null once the match is over.
export function step(m) {
  if (m.over) return null
  m.n++
  if (m.period === 5) return shootout(m)
  const beat = m.dead ? restart(m) : openPlay(m)
  beat.n = m.n
  beat.t = clockOf(m)
  beat.p = m.period
  if (m.t >= lengths[m.period]) endPeriod(m, beat)
  return beat
}
function spend(m, sec) {
  m.t += sec
  m.teams[m.s].st[S.possession] += sec
  // Condition falls with time, running demands and age of the legs, tracked per player.
  for (let i = 0; i < 2; i++) {
    const plan = m.plans[i],
      load = 1 + plan.press * 0.13 + plan.tempo * 0.06 + (plan.trans === 'Counter-press' ? 0.05 : 0) + Math.max(0, plan.men) * 0.015 + (plan.free > 0 ? 0.07 : plan.free < 0 ? -0.04 : 0) + (plan.mark === 1 ? 0.05 : plan.mark ? 0.06 : 0)
    for (const p of m.teams[i].on) {
      if (!p) continue
      const sl = plan.slots[p.slot]
      const role = sl.pos === 'GK' ? 0.16 : sl.base === 'CB' ? 0.84 : ['LB', 'RB', 'LW', 'RW', 'CM'].includes(sl.base) ? 1.1 : 1
      p.e = Math.max(5, p.e - (sec / 60) * load * role * m.legs.drain(p.a[A.sta] + m.ease))
    }
  }
  if (Math.floor(clockOf(m) / 120) > m.checked) {
    m.checked = Math.floor(clockOf(m) / 120)
    for (const t of m.teams) t.talk *= 0.955
    refresh(m, 0)
    refresh(m, 1)
  }
}
function turnover(m, side, slot, x, y, live = true) {
  m.brk = null
  m.s = side
  m.c = slot
  m.b = [clamp(x, 1, 99), clamp(y, 2, 98)]
  m.chain = 0
  const own = side ? 100 - x : x,
    plan = m.plans[side],
    foe = m.plans[1 - side]
  // Winning the ball starts a break. Sides that commit men forward are easier to catch.
  let tr = plan.trans === 'Counterattack' ? 2.35 : plan.trans === 'Regroup' ? 1.3 : 1.7
  tr += foe.men * 0.42 + foe.tempo * 0.12 - (foe.trans === 'Regroup' ? 0.35 : foe.trans === 'Counterattack' ? -0.2 : 0)
  // A side that has left its positions is easier to catch than one that kept its shape.
  tr += foe.free * 0.22
  // Man-markers are scattered when they win the ball. A pressing side has team-mates close by.
  tr += plan.mark === 1 ? -0.35 : plan.mark ? 0.05 : 0
  m.tr = live && own > 22 && own < 72 ? Math.max(0, Math.floor(tr + draw(m.rng))) : 0
  m.fast = m.tr > 0
  // Counter-pressing hunts the ball straight away, high up the pitch.
  m.hunt = foe.trans === 'Counter-press' && own < 60 ? 2 : 0
  if (own < 50) m.teams[1 - side].lost[y < 34 ? 0 : y > 66 ? 2 : 1]++
}
function dead(m, k, side, x, y, more = {}) {
  m.brk = null
  m.s = side
  m.b = [x, y]
  m.dead = { k, ...more }
  m.tr = 0
  m.fast = false
  m.chain = 0
  m.c = taker(m, k, side, y)
}
function taker(m, k, side, y) {
  const t = m.teams[side],
    plan = m.plans[side]
  const best = (f) => {
    let b = -1,
      v = -1e9
    for (let i = 0; i < 11; i++) {
      const p = t.on[i]
      if (!p) continue
      const x = f(p, plan.slots[i], i)
      if (x > v) [v, b] = [x, i]
    }
    return b
  }
  const mine = plan.set
  if (mine) {
    // The manager's choice comes first, as long as he is on the pitch.
    const chosen = (ids) => ids.map((id) => (id ? t.on.findIndex((p) => p?.id === id) : -1)).find((i) => i > 0) ?? -1
    const [x, yy] = abs(side, m.b[0], m.b[1])
    let i = -1
    if (k === 'pen') i = chosen(mine.pens)
    else if (k === 'corner') i = chosen([yy < 50 ? mine.corner.left : mine.corner.right])
    else if (k === 'freekick' && x > 66) {
      i = chosen([shootable(x, yy) && mine.free.aim !== 'Cross' ? mine.free.shoot : mine.free.cross])
      if (i < 0 && shootable(x, yy) && mine.free.aim !== 'Cross') i = best((p, s) => (s.pos === 'GK' ? -99 : p.a[A.set] * 0.7 + p.a[A.lon] * 0.3))
    } else if (k === 'freekick') i = best((p, s, j) => -metres(x, yy, m.at[side][j * 2], m.at[side][j * 2 + 1]) - (s.pos === 'GK' && x > 18 ? 99 : 0))
    if (i >= 0) return i
  }
  if (k === 'goalkick') return best((p, s) => (s.pos === 'GK' ? 100 : p.a[A.pas] - 50))
  if (k === 'kickoff') return best((p, s) => s.d)
  if (k === 'throw') {
    const ty = side ? 100 - y : y
    return best((p, s) => (s.pos === 'GK' ? -99 : -Math.abs(s.w - ty) - s.q * 12))
  }
  if (k === 'pen') return best((p, s) => (s.pos === 'GK' ? -99 : p.a[A.fin] + p.a[A.com] + p.a[A.set] * 0.4))
  const delivery = (p, s) => (s.pos === 'GK' || s.base === 'CB' ? -99 : p.a[A.set] * 1.3 + p.a[A.cro] * 0.6 + p.a[A.pas] * 0.4)
  const first = best(delivery)
  // Two players share the corners, one from each side.
  if (k === 'corner' && (side ? 100 - y : y) > 50) {
    const second = best((p, s, i) => (i === first ? -99 : delivery(p, s)))
    return second < 0 ? first : second
  }
  return first
}
function nearestOpp(m, x, y, among = null) {
  // Coordinates are relative to the side in possession.
  const Q = m.at[1 - m.s],
    on = m.teams[1 - m.s].on
  let slot = -1,
    dist = 1e9,
    second = 1e9
  for (let j = 0; j < 11; j++) {
    if (!on[j] || (among && !among(j))) continue
    const g = metres(100 - x, 100 - y, Q[j * 2], Q[j * 2 + 1])
    if (g < dist) {
      second = dist
      dist = g
      slot = j
    } else if (g < second) second = g
  }
  return [slot, dist, second]
}
function openPlay(m) {
  arrange(m)
  const s = m.s,
    T = m.teams[s],
    O = m.teams[1 - s],
    plan = m.plans[s],
    foe = m.plans[1 - s],
    P = m.at[s],
    rnd = () => draw(m.rng)
  let c = T.on[m.c] ? m.c : T.on.findIndex((p) => p && plan.slots[p.slot].pos !== 'GK')
  m.c = c
  const p = T.on[c],
    slot = plan.slots[c],
    from = [...m.b]
  const [bx, by] = abs(s, m.b[0], m.b[1])
  const [near, d1, d2] = nearestOpp(m, bx, by)
  const pressure = clamp((Math.exp(-d1 / 4.6) + 0.55 * Math.exp(-d2 / 5)) * (1 + foe.press * 0.16 + (m.hunt ? 0.22 : 0)), 0, 1.5)
  if (m.hunt) m.hunt--
  const beat = { k: 'pass', s, a: c, f: from, rs: s, r: c, to: from }
  const hold = 1.15 - plan.tempo * 0.24 + rnd() * 0.75
  m.fast = m.tr > 0
  if (m.fast) beat.fast = 1
  if (m.tr > 0) m.tr--
  if (bx > 66 && !m.entered) {
    m.entered = true
    T.lanes[by < 34 ? 0 : by > 66 ? 2 : 1]++
  }
  if (bx < 60) m.entered = false
  if (bx > 83 && by > 21 && by < 79) T.st[S.box]++

  // 1. A challenge on the man in possession
  const defender = O.on[near]
  if (defender && slot.pos !== 'GK') {
    const engage = pressure * (0.115 + foe.press * 0.018) * (foe.slots[near].role === 'Ball winner' ? 1.2 : 1) * (m.fast ? 0.8 : 1)
    if (rnd() < engage) return duel(m, beat, p, defender, near, bx, by, hold)
  }
  // 2. A shot
  const goalDist = metres(bx, by, 100, 50)
  if (goalDist < 33 && slot.pos !== 'GK') {
    const base = chanceQuality(bx, by),
      brave = p.a[A.lon] > 14 && goalDist > 18 ? 1.35 : 1
    let want = goalDist < 18 ? base * 2.6 + 0.05 : (0.045 + base * 2.1) * brave * (1 + plan.men * 0.08) * (1 - pressure * 0.4)
    if (slot.role === 'Shadow striker') want *= 1.14
    if (slot.role === 'Wide playmaker' || slot.role === 'Advanced playmaker') want *= 0.84
    // Bodies behind the ball: a cautious opponent gives up fewer and poorer chances.
    // Gaps in front of goal: a side without a shape leaves some, a strict one hardly any.
    want *= 1 + foe.men * 0.06 + (foe.free > 0 ? 0.09 : foe.free * 0.05) + (plan.free > 0 ? 0.04 : 0) + (foe.mark === 1 ? 0.02 : 0)
    if (rnd() < clamp(want, 0, 0.9)) return shoot(m, beat, c, bx, by, base * (1 - clamp(pressure, 0, 1) * 0.28) * (1 + foe.men * 0.07 + (foe.free > 0 ? 0.1 : foe.free * 0.05) + (foe.mark === 1 ? (m.fast ? 0.05 : 0) : 0) + (plan.free > 0 ? 0.05 : plan.free * 0.01)), 'foot', hold)
  }
  // 3. A cross from wide
  if (bx > 74 && Math.abs(by - 50) > 23 && rnd() < 0.3 * (1 + plan.width * 0.2) * (0.6 + p.a[A.cro] / 30) * (plan.focus === 'Through middle' ? 0.6 : 1))
    return cross(m, beat, c, bx, by, hold, pressure)
  // 4. Carry the ball
  const runner = p.a[A.dri] * 0.6 + p.a[A.pac] * 0.4
  const space = clamp(d1 / 9, 0.2, 1.4)
  let carry = 0.1 + (runner - 11) * 0.016 + space * 0.09 + (m.fast ? 0.13 : 0) - (slot.base === 'CB' ? 0.08 : 0)
  if (slot.role === 'Inside forward' || slot.role === 'Wing-back' || slot.role === 'Mezzala') carry += 0.05
  if (slot.pos !== 'GK' && bx < 93 && rnd() < clamp(carry, 0.02, 0.46)) {
    const go = clamp(4 + space * 5 + (m.fast ? 5 : 0) + rnd() * 4, 3, 17)
    const inside = slot.role === 'Inside forward' || slot.role === 'Inverted full-back' ? 0.5 : 0.16
    const nx = clamp(bx + (go / 1.05) * (bx > 78 ? 0.55 : 1), 2, 93),
      ny = clamp(by + (50 - by) * inside * (go / 18) + (rnd() - 0.5) * 9, 4, 96)
    m.b = abs(s, nx, ny)
    beat.k = 'carry'
    beat.to = [...m.b]
    p.r += 0.004
    spend(m, 0.8 + go / (m.fast ? 7 : 5.6))
    return beat
  }
  // 5. Clear under pressure
  if (bx < 20 && pressure > 0.5 && rnd() < 0.22 - plan.pass * -0.05 + pressure * 0.12 - (p.a[A.com] - 11) * 0.02) return clear(m, beat, bx, by, hold)
  // 6. Pass
  return pass(m, beat, c, bx, by, pressure, hold, P, plan, foe, T)
}
function duel(m, beat, p, q, near, bx, by, hold) {
  const s = m.s,
    rnd = () => draw(m.rng),
    T = m.teams[s],
    O = m.teams[1 - s]
  const att = mix(p, A.dri, 0.42, A.tec, 0.2, A.agi, 0.2, A.str, 0.18),
    def = mix(q, A.tac, 0.5, A.pos, 0.2, A.str, 0.15, A.pac, 0.15)
  const foul = clamp(0.2 + (q.a[A.agg] - 11) * 0.012 - (q.a[A.tac] - 12) * 0.009 + (m.fast ? 0.07 : 0) + (q.e < m.legs.heavy ? 0.04 : 0) - (bx > 83 ? 0.115 : 0), 0.03, 0.42)
  const ax = m.b[0],
    ay = m.b[1]
  spend(m, hold * 0.6 + 0.8)
  injuryRisk(m, 1 - s, q, 0.0011)
  injuryRisk(m, s, p, 0.0016)
  if (rnd() < foul) {
    O.st[S.fouls]++
    q.r -= 0.04
    const inBox = bx > 84.5 && by > 20.5 && by < 79.5
    const danger = m.fast && bx > 55 ? 0.13 : bx > 68 ? 0.06 : 0
    const roll = rnd()
    beat.k = 'foul'
    beat.rs = 1 - s
    beat.r = near
    beat.with = q.id
    const red = 0.0035 + (inBox && m.fast ? 0.03 : 0)
    if (roll < red) dismiss(m, 1 - s, q, 'Serious foul play')
    else if (roll < red + (0.17 + danger) * (q.yel ? 0.27 : 1)) book(m, 1 - s, q)
    m.lostTime += 7
    if (inBox) {
      dead(m, 'pen', s, ...abs(s, 89.5, 50))
      beat.pen = true
      beat.hl = 2
    } else dead(m, 'freekick', s, ax, ay)
    return beat
  }
  const win = clamp(sig((def - att) * 0.17 + 0.12), 0.12, 0.88)
  if (rnd() < win) {
    q.tk++
    q.r += 0.065
    p.r -= 0.03
    O.st[S.tackles]++
    beat.k = 'tackle'
    beat.rs = 1 - s
    beat.r = near
    if (rnd() < 0.2) {
      beat.out = true
      dead(m, 'throw', s, ax, ay < 50 ? 0.5 : 99.5)
      beat.to = [...m.b]
      beat.rs = s
      beat.r = m.c
      return beat
    }
    turnover(m, 1 - s, near, ax + (s ? 1 : -1) * 1.5, ay)
    beat.to = [...m.b]
    return beat
  }
  // Beaten: the runner breaks into the space behind the challenge
  p.r += 0.05
  q.r -= 0.02
  const nx = clamp(bx + (6 + rnd() * 6) * (bx > 78 ? 0.55 : 1), 2, 93),
    ny = clamp(by + (rnd() - 0.5) * 12 + (50 - by) * 0.12, 4, 96)
  m.b = abs(s, nx, ny)
  // Nobody covers behind a man-marker who has lost his duel.
  m.tr = Math.max(m.tr, m.plans[1 - s].mark === 1 ? 2 : 1)
  beat.k = 'dribble'
  beat.to = [...m.b]
  if (T.on[m.c] !== p) m.c = T.on.indexOf(p)
  return beat
}
function pass(m, beat, c, bx, by, pressure, hold, P, plan, foe, T) {
  const s = m.s,
    rnd = () => draw(m.rng),
    p = T.on[c],
    O = m.teams[1 - s]
  const vision = p.a[A.vis] * p.k
  const gain = 0.0085 + plan.men * 0.0014 + plan.pass * 0.0014 + (m.fast ? 0.025 : 0) - (bx > 58 ? 0.004 : 0)
  const reach = 15.5 + plan.pass * 3.5 + (m.fast ? 7 : 0)
  let total = 0
  const w = pass.w,
    open = pass.o,
    dist = pass.d
  for (let j = 0; j < 11; j++) {
    w[j] = 0
    if (j === c || !T.on[j]) continue
    const x = P[j * 2],
      y = P[j * 2 + 1],
      sl = plan.slots[j]
    const d = metres(bx, by, x, y)
    if (sl.pos === 'GK' && (bx > 42 || pressure < 0.45)) continue
    const o = nearestOpp(m, x, y)[1]
    let v = (x - bx) * gain * 1.9 + Math.min(o, 11) * 0.115 - Math.abs(d - reach) * 0.052
    if (d < 5) v -= 1
    if (sl.pos === 'GK') v -= 1.3
    if (sl.role.includes('playmaker') || sl.role === 'Playmaker') v += 0.34
    if (sl.role === 'Target forward' && d > 20) v += 0.4
    // The lone striker is the most closely marked man near goal, which leaves room for runners from deep.
    if (x > 64) v += sl.base === 'ST' ? -1.6 : sl.base === 'LW' || sl.base === 'RW' || sl.base === 'AM' ? 0.2 : sl.base === 'CM' ? 0.35 : 0.2
    if (plan.focus === 'Left flank' && y < 34) v += 0.4
    if (plan.focus === 'Right flank' && y > 66) v += 0.4
    if (plan.focus === 'Through middle' && y > 30 && y < 70) v += 0.32
    open[j] = o
    dist[j] = d
    total += w[j] = Math.exp(v)
  }
  let r = rnd() * total,
    j = -1
  for (let k = 0; k < 11; k++) if (w[k] && ((j = k), (r -= w[k]) <= 0)) break
  if (j < 0) return clear(m, beat, bx, by, hold)
  let x = P[j * 2],
    y = P[j * 2 + 1],
    d = dist[j],
    o = open[j]
  const q = T.on[j],
    sl = plan.slots[j]
  T.st[S.tried]++
  p.pt++
  // A ball in behind the defence for a forward runner
  let through = false
  if (['ST', 'LW', 'RW', 'AM'].includes(sl.base) && x > 54 && bx > 32 && bx < 84 && rnd() < (sl.base === 'ST' ? 0.7 : 1) * (0.05 + (vision - 12) * 0.007 + (m.fast ? 0.09 : 0) + foe.line * 0.03 + plan.men * 0.006 + plan.free * 0.012)) {
    through = true
    const ahead = 7 + rnd() * 8
    x = clamp(x + ahead, 0, 91.5)
    y = clamp(y + (50 - y) * 0.22, 5, 95)
    d = metres(bx, by, x, y)
    if (rnd() < clamp(0.17 + foe.line * 0.05 - (q.a[A.off] - 12) * 0.012, 0.05, 0.35)) {
      T.st[S.offsides]++
      spend(m, hold + 1.6)
      beat.k = 'offside'
      beat.with = q.id
      dead(m, 'freekick', 1 - s, ...abs(s, clamp(x - ahead, 55, 92), y))
      beat.to = [...m.b]
      beat.rs = 1 - s
      beat.r = m.c
      return beat
    }
    const back = nearestOpp(m, x, y)
    const race = mix(q, A.pac, 0.6, A.off, 0.4) - (O.on[back[0]] ? mix(O.on[back[0]], A.pac, 0.45, A.pos, 0.55) : 6)
    o = clamp(back[1] + race * 0.4 + foe.line * 1.2, 0, 12)
  }
  const long = d > 30
  const skill = long ? mix(p, A.pas, 0.6, A.vis, 0.2, A.tec, 0.2) : mix(p, A.pas, 0.55, A.tec, 0.2, A.dec, 0.25)
  const ok = sig(2.62 + plan.ease + (skill - 13) * 0.13 + (Math.min(o, 9) - 4) * 0.17 - Math.max(0, d - 12) * 0.05 - pressure * 0.62 - foe.press * 0.07 - (through ? 1.25 : 0) - plan.tempo * 0.05 - clamp(x - 56, 0, 40) * 0.034 - clamp(x - bx, 0, 30) * 0.016 + (T.fam - 0.8) * 0.5)
  beat.k = through ? 'through' : long ? 'long' : 'pass'
  beat.to = abs(s, x, y)
  spend(m, hold + d / 15)
  if (rnd() < ok) {
    T.st[S.passes]++
    p.ps++
    p.r += 0.0035 + (x - bx > 12 ? 0.004 : 0)
    m.last = p.id
    m.b = abs(s, x, y)
    m.c = j
    m.chain++
    beat.r = j
    // Playing through a high press opens the pitch.
    if ((foe.press > 0 || foe.mark === 2) && pressure > 0.5 && rnd() < (foe.mark === 2 ? 0.065 + Math.max(0, 0.85 - O.fam) * 0.25 : 0.09)) m.tr = Math.max(m.tr, 2)
    if (through) {
      p.kp++
      p.r += 0.05
      m.tr = Math.max(m.tr, 2)
      m.fast = true
      beat.hl = x > 78 ? 1 : 0
    }
    return beat
  }
  p.r -= 0.018
  // Lost: intercepted, out of play or a loose ball
  const roll = rnd(),
    lost = nearestOpp(m, x, y)
  if (roll < 0.2) {
    const wide = y < 50 ? 0.5 : 99.5
    if (x > 90 && rnd() < 0.6) {
      dead(m, 'goalkick', 1 - s, ...abs(s, 94, 50))
      beat.to = abs(s, 99.6, clamp(y, 8, 92))
    } else {
      dead(m, 'throw', 1 - s, ...abs(s, clamp(x, 4, 96), wide))
      beat.to = [...m.b]
    }
    beat.out = true
    beat.rs = 1 - s
    beat.r = m.c
    return beat
  }
  if (roll < 0.29 && T.on[j]) {
    m.b = abs(s, clamp(x - 3, 2, 96), y)
    m.c = j
    beat.r = j
    beat.loose = true
    return beat
  }
  const i = lost[0] < 0 ? 0 : lost[0],
    won = O.on[i]
  if (won) won.r += 0.03
  turnover(m, 1 - s, i, ...abs(s, x, y))
  beat.cut = true
  beat.rs = 1 - s
  beat.r = i
  beat.to = [...m.b]
  return beat
}
pass.w = new Float64Array(11)
pass.o = new Float64Array(11)
pass.d = new Float64Array(11)
function clear(m, beat, bx, by, hold) {
  const s = m.s,
    rnd = () => draw(m.rng)
  const x = clamp(bx + 34 + rnd() * 22, 0, 82),
    y = clamp(by + (rnd() - 0.5) * 46, -4, 104)
  spend(m, hold * 0.6 + 2.6)
  beat.k = 'clear'
  if (y < 1 || y > 99) {
    dead(m, 'throw', 1 - s, ...abs(s, x, y < 1 ? 0.5 : 99.5))
    beat.out = true
    beat.rs = 1 - s
    beat.r = m.c
    beat.to = [...m.b]
    return beat
  }
  return aerial(m, beat, x, y, 0.36)
}
// Contest for a high ball. "share" is the baseline chance for the side in possession.
function aerial(m, beat, x, y, share) {
  const s = m.s,
    P = m.at[s],
    T = m.teams[s],
    plan = m.plans[s]
  let mate = -1,
    d = 1e9
  for (let j = 1; j < 11; j++) {
    if (!T.on[j]) continue
    const g = metres(x, y, P[j * 2], P[j * 2 + 1]) - (plan.slots[j].role === 'Target forward' ? 5 : 0)
    if (g < d) [d, mate] = [g, j]
  }
  const [foe] = nearestOpp(m, x, y, (j) => j > 0)
  const a = mate >= 0 ? mix(T.on[mate], A.hea, 0.45, A.jum, 0.3, A.str, 0.25) : 1,
    b = foe >= 0 ? mix(m.teams[1 - s].on[foe], A.hea, 0.45, A.jum, 0.3, A.str, 0.25) : 1
  const win = clamp(share + (a - b) * 0.028, 0.08, 0.85)
  if (mate >= 0 && draw(m.rng) < win) {
    m.b = abs(s, x, y)
    m.c = mate
    beat.r = mate
    m.tr = Math.max(m.tr, 1)
  } else {
    turnover(m, 1 - s, Math.max(0, foe), ...abs(s, x, y))
    beat.rs = 1 - s
    beat.r = Math.max(0, foe)
    beat.cut = true
  }
  beat.to = [...m.b]
  return beat
}
function cross(m, beat, c, bx, by, hold, pressure, setPiece = false) {
  const s = m.s,
    T = m.teams[s],
    O = m.teams[1 - s],
    plan = m.plans[s],
    rnd = () => draw(m.rng),
    p = T.on[c]
  beat.k = setPiece ? beat.k : 'cross'
  beat.hl = 1
  spend(m, hold + 2.1)
  if (!setPiece) {
    T.st[S.tried]++
    p.pt++
  }
  const candidates = []
  for (let j = 1; j < 11; j++) {
    const q = T.on[j],
      sl = plan.slots[j]
    if (!q || j === c) continue
    const lure = sl.base === 'ST' ? 1.9 : setPiece && sl.base === 'CB' ? 3.6 : ['LW', 'RW', 'AM'].includes(sl.base) ? 2.2 : sl.base === 'CM' ? 1.8 : setPiece ? 0.7 : 0.35
    candidates.push([j, lure * (0.5 + (q.a[A.hea] + q.a[A.off]) / 28)])
  }
  let total = candidates.reduce((a, x) => a + x[1], 0),
    r = rnd() * total,
    j = candidates.at(-1)?.[0] ?? c
  for (const [k, v] of candidates)
    if ((r -= v) <= 0) {
      j = k
      break
    }
  const q = T.on[j]
  const x = 85.5 + rnd() * 8,
    y = 50 + (rnd() - 0.5) * 25
  const defs = O.on.filter((d) => d && ['CB', 'LB', 'RB', 'DM'].includes(m.plans[1 - s].slots[d.slot].base))
  const guard = defs.length ? defs.reduce((a, d) => a + mix(d, A.hea, 0.35, A.mar, 0.35, A.jum, 0.3), 0) / defs.length : 7
  const keeper = O.on[0]
  const quality = mix(p, A.cro, 0.75, A.tec, 0.25) * 0.55 + mix(q, A.off, 0.4, A.hea, 0.35, A.jum, 0.25) * 0.45
  const ok = clamp(0.245 + (quality - guard) * 0.02 - pressure * 0.05 + (setPiece ? 0.015 : 0) + (m.fast ? 0.06 : 0), 0.08, 0.5)
  const at = abs(s, x, y)
  if (rnd() < ok) {
    if (!setPiece) {
      T.st[S.passes]++
      p.ps++
    }
    p.kp++
    p.r += 0.05
    m.last = p.id
    m.b = at
    m.c = j
    m.chain++
    beat.r = j
    beat.to = [...at]
    m.volley = rnd() < 0.68 ? 'head' : 'foot'
    m.dead = { k: 'finish' }
    return beat
  }
  const roll = rnd()
  if (keeper && roll < 0.2 + (keeper.a[A.cmd] - 12) * 0.012) {
    keeper.r += 0.03
    turnover(m, 1 - s, 0, ...abs(s, 96, 50), false)
    beat.rs = 1 - s
    beat.r = 0
    beat.to = [...m.b]
    beat.claim = true
    return beat
  }
  if (roll < 0.44) {
    corner(m, s, y < 50 ? 0 : 1)
    beat.out = true
    beat.to = [...m.b]
    return beat
  }
  if (roll < 0.55) {
    dead(m, 'goalkick', 1 - s, ...abs(s, 94, 50))
    beat.out = true
    beat.to = abs(s, 99.6, clamp(y + (y < 50 ? -14 : 14), 6, 94))
    return beat
  }
  // Headed away: the second ball is contested outside the area
  beat.away = true
  return aerial(m, beat, 74 + rnd() * 9, clamp(50 + (rnd() - 0.5) * 58, 6, 94), 0.38)
}
// A corner or a free kick near the goal, played the way both managers have set it up.
// Returns null when the kick is simply passed to a team-mate.
function setPiece(m, beat, kind, bx, by) {
  const s = m.s,
    o = 1 - s,
    T = m.teams[s],
    O = m.teams[o],
    c = m.c,
    p = T.on[c],
    rnd = () => draw(m.rng)
  const plan = setOf(m, s)[kind === 'corner' ? 'corner' : 'free'],
    jobs = settle(plan, c),
    guard = setOf(m, o).guard.jobs
  if (kind === 'freekick') {
    const far = metres(bx, by, 100, 50)
    if (shootable(bx, by) && (plan.aim === 'Shoot' || (plan.aim === 'Mixed' && rnd() < 0.42 + (p.a[A.set] - 12) * 0.03))) {
      beat.sp = 'shoot'
      return shoot(m, beat, c, bx, by, clamp(0.1 - (far - 18) * 0.0045, 0.035, 0.11), 'foot', 0.8, 'direct')
    }
    if (plan.aim === 'Short' || (plan.aim === 'Mixed' && rnd() > 0.65)) {
      beat.sp = 'short'
      return null
    }
  }
  const zone = ZONE[plan.to] || mixed(jobs, T.on, c, rnd())
  beat.sp = zone
  if (zone === 'short') {
    // The man who comes short, otherwise whoever is closest
    const P = m.at[s],
      j = jobs.findIndex((x, i) => x === 'short' && T.on[i] && i !== c)
    let to = j,
      d = 1e9
    if (to < 0)
      for (let i = 1; i < 11; i++) {
        const g = T.on[i] && i !== c ? metres(bx, by, P[i * 2], P[i * 2 + 1]) : 1e9
        if (g < d) [d, to] = [g, i]
      }
    if (to < 0) return null
    spend(m, 2)
    T.st[S.tried]++
    T.st[S.passes]++
    m.b = abs(s, clamp(bx - 6, 60, 92), by + (50 - by) * 0.3)
    m.c = to
    beat.r = to
    beat.to = [...m.b]
    return beat
  }
  // A side that repeats itself becomes easier to read.
  const used = (T.tricks = T.tricks || {}),
    all = Object.values(used).reduce((a, x) => a + x, 0),
    read = Math.max(0, 2 * (used[zone] || 0) - all)
  used[zone] = (used[zone] || 0) + 1
  const F = odds({ taker: c, attack: jobs, guard, on: T.on, off: O.on, zone, read, bx })
  beat.hl = 1
  spend(m, 3.1)
  if (F.foul && rnd() < F.foul) {
    T.st[S.fouls]++
    beat.foul = true
    dead(m, 'freekick', o, ...abs(s, 95, 50))
    beat.to = [...m.b]
    beat.rs = o
    beat.r = m.c
    return beat
  }
  if (F.men.length) {
    let r = rnd() * F.men.reduce((a, x) => a + x[1], 0)
    const j = (F.men.find((x) => (r -= x[1]) <= 0) || F.men.at(-1))[0]
    if (rnd() < F.win(j)) {
      p.kp++
      p.r += 0.05
      m.last = p.id
      m.b = abs(s, ...arrival(zone, by, rnd(), rnd()))
      m.c = j
      m.chain++
      m.volley = zone !== 'edge' && rnd() < 0.74 ? 'head' : 'foot'
      m.dead = { k: 'finish' }
      m.sp = { k: kind, c, x: bx, y: by }
      beat.r = j
      beat.to = [...m.b]
      return beat
    }
  }
  const roll = rnd()
  if (O.on[0] && roll < F.claim) {
    O.on[0].r += 0.03
    turnover(m, o, 0, ...abs(s, 96, 50), false)
    m.tr = Math.floor(clamp(F.broken * 0.7, 0, 4) + rnd())
    m.brk = { s: o, k: kind === 'corner' ? 'corner' : 'free', c }
    beat.rs = o
    beat.r = 0
    beat.to = [...m.b]
    beat.claim = true
    return beat
  }
  if (roll < F.claim + 0.24) {
    corner(m, s, by < 50 ? 0 : 1)
    beat.out = true
    beat.to = [...m.b]
    return beat
  }
  if (roll < F.claim + (zone === 'far' ? 0.38 : 0.34)) {
    dead(m, 'goalkick', o, ...abs(s, 94, 50))
    beat.out = true
    beat.to = abs(s, 99.6, by < 50 ? 74 : 26)
    return beat
  }
  // Headed away. Men on the edge fight for the second ball, and men who stayed forward start the break.
  beat.away = true
  aerial(m, beat, 75 + rnd() * 9, clamp(50 + (rnd() - 0.5) * 50, 8, 92), F.share)
  if (beat.cut) {
    m.tr = Math.floor(F.broken + rnd())
    m.fast = m.tr > 0
    m.brk = { s: o, k: kind === 'corner' ? 'corner' : 'free', c }
  }
  return beat
}
function corner(m, side, right) {
  m.teams[side].st[S.corners]++
  dead(m, 'corner', side, ...abs(side, 99.5, right ? 99 : 1))
}
function shoot(m, beat, c, bx, by, xg, how, hold, origin = 'open') {
  const s = m.s,
    T = m.teams[s],
    O = m.teams[1 - s],
    p = T.on[c],
    gk = O.on[0],
    rnd = () => draw(m.rng)
  if (how === 'head') xg *= 0.62
  if (m.fast && origin === 'open') xg = Math.min(0.62, xg * 1.22)
  if (origin === 'open' && xg > 0.05) T.st[S.counter] += m.fast ? 1 : 0
  const finishing = origin === 'pen' ? mix(p, A.fin, 0.4, A.com, 0.6) : origin === 'direct' ? mix(p, A.set, 0.7, A.lon, 0.3) : how === 'head' ? mix(p, A.hea, 0.6, A.jum, 0.2, A.com, 0.2) : metres(bx, by, 100, 50) > 18 ? mix(p, A.lon, 0.7, A.fin, 0.3) : mix(p, A.fin, 0.62, A.com, 0.28, A.tec, 0.1)
  const keeping = gk ? (basePos(gk.pos) === 'GK' ? mix(gk, A.ref, 0.45, A.one, 0.2, A.han, 0.2, A.pos, 0.15) : 4) : 2
  const goal = origin === 'pen' ? clamp(0.775 + (finishing - keeping) * 0.012, 0.55, 0.93) : clamp(xg * Math.exp((finishing - 14.4) * 0.05 - (keeping - 14.4) * 0.052), 0.004, 0.86)
  T.st[S.shots]++
  T.st[S.xg] += xg
  p.sh++
  const helper = m.last && m.last !== p.id && origin !== 'pen' && origin !== 'direct' ? T.on.find((q) => q?.id === m.last) : null
  if (helper) {
    helper.kp++
    helper.r += 0.035
  }
  const shot = { m: minuteOf(m), s, a: p.id, x: Math.round(bx * 10) / 10, y: Math.round(by * 10) / 10, xg: Math.round(xg * 1000) / 1000, how, o: '' }
  m.shots.push(shot)
  beat.k = origin === 'pen' ? 'pen' : 'shot'
  beat.how = how
  beat.origin = origin
  beat.xg = xg
  beat.hl = 2
  beat.r = c
  spend(m, hold * 0.6 + 1.6)
  const mouth = 50 + (rnd() - 0.5) * 9.4
  const roll = rnd()
  if (roll < goal) {
    shot.o = beat.o = 'goal'
    T.st[S.target]++
    m.score[s]++
    p.g++
    p.r += origin === 'pen' ? 0.7 : 0.95
    let assist = null
    if (helper) {
      helper.as++
      helper.r += 0.6
      assist = helper.id
    }
    for (const q of O.on) if (q) q.r -= ['GK', 'CB', 'LB', 'RB', 'DM'].includes(m.plans[1 - s].slots[q.slot].base) ? 0.2 : 0.07
    for (const q of T.on) if (q && q !== p) q.r += 0.05
    log(m, 'goal', s, p, { b: assist, x: shot.xg, ...(origin === 'pen' ? { pen: true } : origin === 'direct' ? { fk: true } : how === 'head' ? { head: true } : {}), sc: [...m.score] })
    beat.to = abs(s, 101.2, mouth)
    m.lostTime += 38
    m.last = null
    dead(m, 'kickoff', 1 - s, 50, 50)
    mood(m, s, 0.7)
    mood(m, 1 - s, -0.5)
    return beat
  }
  m.last = null
  if (origin === 'pen') {
    const saved = rnd() < 0.72
    shot.o = beat.o = saved ? 'saved' : 'wide'
    p.r -= 0.6
    log(m, 'penmiss', s, p, { note: saved ? 'Saved' : 'Off target' })
    if (saved && gk) {
      T.st[S.target]++
      O.st[S.saves]++
      gk.sv++
      gk.r += 0.7
      mood(m, 1 - s, 0.5)
    }
    beat.to = abs(s, saved ? 98 : 101, saved ? mouth : mouth < 50 ? 41 : 59)
    if (saved && rnd() < 0.5) corner(m, s, mouth < 50 ? 0 : 1)
    else dead(m, 'goalkick', 1 - s, ...abs(s, 94, 50))
    return beat
  }
  const left = (roll - goal) / (1 - goal),
    far = metres(bx, by, 100, 50),
    block = clamp(0.24 + (far - 14) * 0.008, 0.14, 0.4),
    save = clamp(0.27 + (finishing - 13) * 0.012 + xg * 0.25, 0.14, 0.5)
  if (left < block) {
    shot.o = beat.o = 'block'
    T.st[S.blocked]++
    const [d] = nearestOpp(m, Math.min(97, bx + 3), by, (j) => j > 0)
    if (O.on[d]) O.on[d].r += 0.05
    beat.to = abs(s, Math.min(97, bx + 3.5), by + (50 - by) * 0.25)
    if (rnd() < 0.4) {
      corner(m, s, by < 50 ? 0 : 1)
      return beat
    }
    m.tr = 0
    const x = clamp(bx - 4 + rnd() * 7, 60, 94),
      y = clamp(by + (rnd() - 0.5) * 22, 8, 92),
      [near] = nearestOpp(m, x, y)
    if (rnd() < 0.62) turnover(m, 1 - s, Math.max(0, near), ...abs(s, x, y))
    else m.b = abs(s, x, y)
    return beat
  }
  if (left < block + save) {
    shot.o = beat.o = 'saved'
    T.st[S.target]++
    O.st[S.saves]++
    p.r += 0.07
    if (gk) {
      gk.sv++
      gk.r += 0.1 + xg * 0.7
    }
    beat.to = abs(s, 97.6, mouth)
    const hands = rnd()
    if (hands < 0.52 + (gk ? (gk.a[A.han] - 13) * 0.02 : 0)) turnover(m, 1 - s, 0, ...abs(s, 96, 50), false)
    else if (hands < 0.87) corner(m, s, mouth < 50 ? 0 : 1)
    else {
      m.b = abs(s, 92 + rnd() * 3, 42 + rnd() * 16)
      const box = T.on.map((q, j) => (q && j && ['ST', 'LW', 'RW', 'AM'].includes(m.plans[s].slots[j].base) ? j : -1)).filter((j) => j > 0)
      m.c = box.length ? box[Math.floor(rnd() * box.length)] : c
      if (rnd() < 0.45) {
        m.dead = { k: 'finish' }
        m.volley = 'foot'
      } else turnover(m, 1 - s, 2, ...m.b, false)
      beat.rebound = true
    }
    return beat
  }
  shot.o = beat.o = 'wide'
  p.r -= 0.015
  if (rnd() < 0.035) {
    beat.o = 'post'
    shot.o = 'post'
  }
  beat.to = abs(s, 101, mouth < 50 ? 43.6 - rnd() * 9 : 56.4 + rnd() * 9)
  dead(m, 'goalkick', 1 - s, ...abs(s, 94, 50))
  return beat
}
function mood(m, i, v) {
  m.teams[i].talk = clamp(m.teams[i].talk + v, -3, 3)
  refresh(m, i)
}
function restart(m) {
  const d = m.dead,
    s = m.s,
    rnd = () => draw(m.rng)
  if (d.k === 'finish') {
    arrange(m)
    m.dead = null
    const [x, y] = abs(s, m.b[0], m.b[1]),
      how = m.volley || 'foot'
    const beat = { s, a: m.c, f: [...m.b], rs: s, r: m.c, to: [...m.b] }
    const [, gap] = nearestOpp(m, x, y, (j) => j > 0)
    m.sp = null
    return shoot(m, beat, m.c, x, y, chanceQuality(x, y) * clamp(0.52 + gap * 0.09, 0.5, 1), how, 0.4)
  }
  // Every other restart is a stoppage, so changes can be made.
  const swaps = stoppage(m)
  if (swaps) return swaps
  if (!m.teams[s].on[m.c]) m.c = taker(m, d.k, s, m.b[1])
  arrange(m)
  const beat = { k: d.k, s, a: m.c, f: [...m.b], rs: s, r: m.c, to: [...m.b] }
  const pause = { kickoff: 24, throw: 9, goalkick: 22, corner: 26, freekick: 21, pen: 62 }[d.k]
  m.t += pause * 1.45 * (0.75 + rnd() * 0.5)
  const T = m.teams[s],
    plan = m.plans[s]
  m.dead = null
  if (d.k === 'pen') return shoot(m, beat, m.c, 89.5, 50, 0.78, 'foot', 0.5, 'pen')
  const [bx, by] = abs(s, m.b[0], m.b[1])
  if (planned(m)) {
    const done = d.k === 'corner' || (d.k === 'freekick' && bx > 66) ? setPiece(m, beat, d.k, d.k === 'corner' ? 97 : bx, by) : null
    if (done) return done
  } else if (d.k === 'corner') return cross(m, beat, m.c, 97, by, 1, 0, true)
  else if (d.k === 'freekick' && bx > 66) {
    const far = metres(bx, by, 100, 50),
      p = T.on[m.c]
    if (far < 29 && Math.abs(by - 50) < 24 && rnd() < 0.42 + (p.a[A.set] - 12) * 0.03) return shoot(m, beat, m.c, bx, by, clamp(0.075 - (far - 18) * 0.004, 0.03, 0.09), 'foot', 0.8, 'direct')
    if (rnd() < 0.6) return cross(m, beat, m.c, bx, by, 1, 0, true)
  }
  if (d.k === 'goalkick' && rnd() < 0.36 + plan.pass * 0.22) {
    spend(m, 3)
    T.st[S.tried]++
    beat.long = true
    return aerial(m, beat, 50 + rnd() * 14, 22 + rnd() * 56, 0.43)
  }
  // Short restart to a nearby team-mate
  const P = m.at[s]
  let best = -1,
    v = -1e9
  for (let j = 0; j < 11; j++) {
    if (!T.on[j] || j === m.c || (plan.slots[j].pos === 'GK' && d.k !== 'kickoff')) continue
    const g = metres(bx, by, P[j * 2], P[j * 2 + 1]),
      o = nearestOpp(m, P[j * 2], P[j * 2 + 1])[1],
      x = -Math.abs(g - 13) + Math.min(9, o) * 0.8 + rnd() * 6
    if (x > v) [v, best] = [x, j]
  }
  spend(m, 2)
  T.st[S.tried]++
  T.st[S.passes]++
  if (best >= 0) {
    m.b = abs(s, clamp(P[best * 2], 3, 95), clamp(P[best * 2 + 1], 4, 96))
    m.c = best
  }
  beat.r = m.c
  beat.to = [...m.b]
  return beat
}
function injuryRisk(m, side, p, base) {
  if (p.hurt || p.off != null) return
  const risk = base * p.prone * (p.e < m.legs.spent ? 1.8 : p.e < m.legs.worn ? 1.25 : 1)
  if (draw(m.rng) >= risk) return
  p.hurt = true
  p.e = Math.min(p.e, 18)
  m.lostTime += 55
  log(m, 'injury', side, p, { note: 'Needs treatment' })
  refresh(m, side)
}
function book(m, side, p) {
  m.teams[side].st[S.yellow]++
  p.yel++
  p.r -= 0.2
  if (p.yel > 1) return dismiss(m, side, p, 'Second yellow card')
  log(m, 'yellow', side, p)
}
function dismiss(m, side, p, note) {
  const t = m.teams[side]
  t.st[S.red]++
  p.r -= 1.1
  p.red = true
  log(m, 'red', side, p, { note })
  leave(m, side, p)
  m.lostTime += 50
  // Without a goalkeeper, a substitute keeper replaces an outfield player at the next stoppage.
  if (p.slot === 0) {
    const gk = t.bench.find((q) => q.pos === 'GK')
    const spare = [...t.on].reverse().find((q) => q && ['ST', 'LW', 'RW', 'AM'].includes(m.plans[side].slots[q.slot].base)) || t.on.find((q) => q)
    if (gk && t.used < limit(m)) t.queue = { subs: [[spare.id, gk.id, 0]] }
    else {
      t.on[spare.slot] = null
      spare.slot = 0
      t.on[0] = spare
    }
  }
  mood(m, side, -0.6)
}
function leave(m, side, p) {
  const t = m.teams[side]
  t.on[p.slot] = null
  p.off = Math.floor(clockOf(m) / 60)
  t.out.push(p)
  if (m.s === side && m.c === p.slot && !m.dead) m.c = t.on.findIndex(Boolean)
}
export const limit = (m) => (m.period > 2 ? 6 : 5)
const windowLimit = (m) => (m.period > 2 ? 4 : 3)

// Replacement options for a slot, best first.
export function candidates(t, plan, slot, floor = 0) {
  const pos = plan.slots[slot].pos
  return t.bench
    .filter((p) => p.e > floor && (pos === 'GK') === (p.pos === 'GK'))
    .map((p) => [p, fit(p, pos) * (0.72 + p.e * 0.0028) * strength(p, plan.slots[slot].base)])
    .filter(([p]) => pos === 'GK' || fit(p, pos) > 0.7)
    .sort((a, b) => b[1] - a[1])
    .map(([p]) => p)
}
const strength = (p, pos) => {
  const key = { GK: [23, 24, 25], CB: [6, 7, 8, 13], LB: [6, 7, 18, 4], RB: [6, 7, 18, 4], DM: [0, 6, 13], CM: [0, 10, 19], AM: [0, 11, 1], LW: [2, 18, 1], RW: [2, 18, 1], ST: [3, 14, 12] }[pos]
  return key.reduce((a, i) => a + p.a[i], 0) / key.length
}
function swap(m, side, offId, onId, slot, why, by) {
  const t = m.teams[side],
    out = t.on.find((p) => p?.id === offId),
    i = t.bench.findIndex((p) => p.id === onId)
  if (!out || i < 0 || t.used >= limit(m)) return false
  const place = slot ?? out.slot
  const [sub] = t.bench.splice(i, 1)
  leave(m, side, out)
  if (place !== out.slot && t.on[place]) {
    // The player already in the target slot moves into the vacated one.
    const other = t.on[place]
    other.slot = out.slot
    t.on[out.slot] = other
  }
  sub.slot = place
  sub.in = Math.floor(clockOf(m) / 60)
  t.on[place] = sub
  t.used++
  m.lostTime += 22
  log(m, 'sub', side, sub, { b: out.id, note: why, by })
  return true
}
// Legal moment for changes. Returns a beat when somebody is replaced.
function stoppage(m, interval = false) {
  let changed = null
  for (const side of [0, 1]) {
    const t = m.teams[side]
    let did = false
    if (!interval && t.windows >= windowLimit(m)) {
      // Injured players still leave the pitch even when no window remains.
      if (t.queue) t.queue = null
      for (const p of [...t.on]) if (p?.hurt && p.waited) leave(m, side, p)
      continue
    }
    if (t.queue) {
      const q = t.queue
      t.queue = null
      if (q.setup) {
        t.setup = q.setup
        m.plans[side] = compile(q.setup)
      }
      for (const [off, on, slot] of q.subs || []) did = swap(m, side, off, on, slot, 'Tactical change', t.user ? 'manager' : 'ai') || did
      if (q.order) reorder(t, q.order)
    }
    did = assistant(m, side) || did
    if (did) {
      if (!interval) t.windows++
      refresh(m, side)
      changed = { k: 'sub', s: side, a: m.c, f: [...m.b], rs: m.s, r: m.c, to: [...m.b], hl: 0 }
    }
  }
  if (changed) m.c = m.dead ? taker(m, m.dead.k, m.s, m.b[1]) : m.c
  if (changed && !interval) m.t += 18
  return changed
}
function reorder(t, order) {
  const on = order.map((id) => (id ? t.on.find((p) => p?.id === id) || null : null))
  const missing = t.on.filter((p) => p && !on.includes(p))
  for (const p of missing) {
    const gap = on.findIndex((x) => !x)
    if (gap >= 0) on[gap] = p
  }
  on.forEach((p, i) => p && (p.slot = i))
  t.on = on
}
function assistant(m, side) {
  const t = m.teams[side],
    plan = m.plans[side],
    min = Math.floor(clockOf(m) / 60)
  let did = false
  const rules = t.user ? t.staff || { injury: true, tired: false, threshold: 0 } : null
  const max = limit(m)
  for (const p of [...t.on]) {
    if (!p?.hurt) continue
    if (!t.user || rules.injury) {
      const sub = t.used < max ? candidates(t, plan, p.slot)[0] || (p.slot ? t.bench.find((q) => q.pos !== 'GK') : t.bench[0]) : null
      if (sub) did = swap(m, side, p.id, sub.id, p.slot, 'Injury', t.user ? 'assistant' : 'ai') || did
      else if (p.waited) leave(m, side, p)
      else p.waited = true
    }
  }
  if (t.user) {
    if (rules.tired && min >= 46)
      for (const p of t.on.filter((q) => q && q.slot && !q.hurt && q.e <= rules.threshold).sort((a, b) => a.e - b.e)) {
        if (t.used >= max || (did && t.used >= 5)) break
        const sub = candidates(t, plan, p.slot, rules.threshold)[0]
        if (sub) did = swap(m, side, p.id, sub.id, p.slot, 'Fatigue at ' + Math.round(p.e) + '%', 'assistant') || did
      }
    return did
  }
  return opposition(m, side, min) || did
}
// The AI manager reviews the match at set times and reacts to score, balance of play and tired legs.
function opposition(m, side, min) {
  const t = m.teams[side]
  const mark = min >= 84 ? 4 : min >= 74 ? 3 : min >= 64 ? 2 : min >= 55 ? 1 : 0
  if (mark <= (t.mark || 0)) return false
  t.mark = mark
  const agg = m.aggregate || [0, 0],
    diff = m.score[side] - m.score[1 - side] + agg[side] - agg[1 - side]
  const xg = t.st[S.xg] - m.teams[1 - side].st[S.xg]
  const now = mentalities.indexOf(t.setup.Mentality)
  let want = now
  if (diff < 0) want = Math.min(6, now + (mark >= 3 ? 2 : 1))
  else if (diff === 1 && mark >= 3) want = Math.max(1, now - 1)
  else if (diff > 1) want = Math.max(1, now - (mark >= 3 ? 1 : 0))
  else if (diff === 0 && xg > 0.5) want = Math.min(5, now + 1)
  const setup = { ...t.setup, Mentality: mentalities[want] }
  if (diff < 0 && mark >= 3) Object.assign(setup, { Tempo: 'Higher', Passing: mark >= 4 ? 'More direct' : setup.Passing, Pressing: 'More often' })
  // In the last minutes players may leave their positions to save a match, and keep their shape to win a close one.
  if (setup.Movement && diff < 0 && mark >= 3) setup.Movement = setup.Movement === 'Strict' ? 'Normal' : mark >= 4 ? 'Free' : setup.Movement
  if (setup.Movement && diff === 1 && mark >= 4) setup.Movement = 'Strict'
  // The same goes for the way they defend: press to get the ball back, drop off to protect a lead.
  if (setup.Defending === 'Zonal' && diff < 0 && mark >= 3) setup.Defending = 'Hybrid press'
  if (setup.Defending === 'Hybrid press' && diff > 0 && mark >= 4) setup.Defending = 'Zonal'
  // Chasing a goal, more men go forward for set pieces. With a lead to protect, more stay behind.
  if (setup.set && diff !== 0 && mark >= 3) {
    const push = diff < 0 ? 'More' : 'Fewer'
    setup.set = { ...setup.set, corner: { ...setup.set.corner, push }, free: { ...setup.set.free, push } }
  }
  if (diff > 0 && mark >= 3) Object.assign(setup, { Tempo: 'Lower', 'Defensive line': want < 3 ? 'Low' : setup['Defensive line'], Transition: 'Regroup' })
  if (want !== now || (diff !== 0 && mark >= 3)) {
    t.setup = setup
    m.plans[side] = compile(setup)
    if (want !== now) log(m, 'shift', side, null, { note: setup.Mentality })
  }
  // Changes: two or three around the hour, the rest late on
  let did = false,
    quota = [0, 1, 2, 4, 5][mark]
  const plan = m.plans[side]
  const tired = t.on
    .filter((p) => p && p.slot)
    .map((p) => {
      const base = plan.slots[p.slot].base,
        attacker = ['ST', 'LW', 'RW', 'AM'].includes(base)
      return [p, p.e + (diff < 0 && attacker ? 6 : 0) + (base === 'CB' ? 13 : 0) + (p.yel ? -7 : 0) + (p.r - 6.6) * 5]
    })
    .sort((a, b) => a[1] - b[1])
  for (const [p] of tired) {
    if (t.used >= Math.min(limit(m), quota) || p.e > (mark === 1 ? m.legs.early : 82)) break
    const sub = candidates(t, plan, p.slot, 60)[0]
    if (sub && strength(sub, plan.slots[p.slot].base) * (0.6 + sub.e / 250) > strength(p, plan.slots[p.slot].base) * (0.6 + p.e / 250) * 0.93) did = swap(m, side, p.id, sub.id, p.slot, 'Fresh legs', 'ai') || did
  }
  return did
}
const level = (m) => {
  const a = m.aggregate || [0, 0]
  return m.score[0] + a[0] === m.score[1] + a[1]
}
function endPeriod(m, beat) {
  const over = m.t - lengths[m.period],
    added = m.period < 3 ? clamp(Math.round(m.lostTime / 60) + (m.period === 2 ? 1 : 0), 1, 9) * 60 : 60
  const [x] = abs(m.s, m.b[0], m.b[1])
  // Let an attack or set piece finish, but never run on for long.
  if (over < added || (over < added + 45 && (x > 72 || (m.dead && ['pen', 'corner', 'finish'].includes(m.dead.k))))) return
  if (m.dead?.k === 'pen' || m.dead?.k === 'finish') return
  beat.end = m.period
  const finished = m.period === 2 ? !(m.knockout && level(m)) : m.period === 4 ? !level(m) : false
  if (finished) return finish(m)
  if ((m.period === 2 && !m.extra) || m.period === 4) {
    m.period = 5
    m.pens = { s: [0, 0], k: [[], []], first: draw(m.rng) < 0.5 ? 0 : 1 }
    beat.next = 'pens'
    return
  }
  beat.next = m.period === 1 ? 'half' : m.period === 2 ? 'extra' : 'turn'
  // A short rest, then changes that do not use a window
  for (const t of m.teams) for (const p of [...t.on, ...t.bench]) if (p && !p.hurt && p.in != null) p.e = Math.min(p.start, p.e + (m.period === 1 ? 3 : 1.5))
  m.pause = true
}
// Called when the interval is over (immediately in background matches).
export function resume(m) {
  if (!m.pause) return
  m.pause = false
  m.period++
  m.t = 0
  m.lostTime = m.period === 2 ? 120 : 20
  stoppage(m, true)
  dead(m, 'kickoff', m.period % 2 ? m.first : 1 - m.first, 50, 50)
}
function shootout(m) {
  const k = m.pens,
    n = k.k[0].length + k.k[1].length,
    s = n % 2 ? 1 - k.first : k.first
  const T = m.teams[s],
    gk = m.teams[1 - s].on[0]
  const list = m.plans[s].set?.pens || [],
    turn = (p) => (list.includes(p.id) ? 100 - list.indexOf(p.id) : 0)
  const order = T.on.filter(Boolean).sort((a, b) => turn(b) - turn(a) || b.a[A.com] + b.a[A.fin] + b.a[A.set] * 0.4 - (a.a[A.com] + a.a[A.fin] + a.a[A.set] * 0.4))
  const p = order[k.k[s].length % order.length]
  const skill = p.a[A.com] * 0.6 + p.a[A.fin] * 0.4,
    keep = gk ? gk.a[A.ref] * 0.6 + gk.a[A.one] * 0.4 : 3
  const ok = draw(m.rng) < clamp(0.765 + (skill - 12) * 0.012 - (keep - 13) * 0.012 - (n >= 8 ? 0.03 : 0), 0.45, 0.93)
  k.k[s].push([p.id, ok ? 1 : 0])
  if (ok) k.s[s]++
  m.t += 40
  const beat = { k: 'kick', s, a: p.slot, rs: s, r: p.slot, f: [s ? 10.5 : 89.5, 50], to: abs(s, ok ? 101 : 98, 44 + draw(m.rng) * 12), o: ok ? 'goal' : 'saved', hl: 2, n: m.n, t: clockOf(m), p: 5, sc: [...k.s] }
  const a = k.k[0].length,
    b = k.k[1].length
  const left = [Math.max(0, 5 - a), Math.max(0, 5 - b)]
  const decided = a <= 5 && b <= 5 ? k.s[0] > k.s[1] + left[1] || k.s[1] > k.s[0] + left[0] : a === b && k.s[0] !== k.s[1]
  if (decided) {
    k.w = k.s[0] > k.s[1] ? 0 : 1
    finish(m)
  }
  return beat
}
function finish(m) {
  m.over = true
  m.pause = false
  const a = m.aggregate || [0, 0],
    d = m.score[0] + a[0] - m.score[1] - a[1]
  m.winner = m.pens ? m.pens.w : d > 0 ? 0 : d < 0 ? 1 : null
  m.teams.forEach((t, i) => {
    const gd = m.score[i] - m.score[1 - i]
    for (const p of [...t.on, ...t.out]) {
      if (!p) continue
      p.r += gd > 0 ? 0.22 : gd < 0 ? -0.18 : 0
      if (!m.score[1 - i] && ['GK', 'CB', 'LB', 'RB'].includes(p.pos)) p.r += 0.35
      p.r = Math.round(clamp(p.r, 3.5, 10) * 10) / 10
    }
  })
}
export function play(m) {
  while (!m.over) {
    if (m.pause) resume(m)
    step(m)
    if (m.n > 6000) throw Error('Match did not finish: ' + m.key)
  }
  return m
}

// Team talks and shouts. Effects depend on the situation and are deliberately small.
export const TALKS = {
  Encourage: { line: 'We’re finding space. Keep trusting each other and the chances will come.', fits: (d) => (d <= 0 ? 1.4 : 0.5) },
  'Demand more': { line: 'We have another gear. Win the second balls and close them down faster.', fits: (d, form) => (form > 0.4 && d > 0 ? -0.5 : d < 0 ? 1 : 0.9) },
  'Stay composed': { line: 'Stay patient. Protect the middle and make them chase the ball.', fits: (d) => (d > 0 ? 1.3 : d === 0 ? 0.6 : -0.3) },
  Praise: { line: 'That was outstanding. Same standards for the next forty-five.', fits: (d, form) => (d > 0 ? 1.5 : form > 0.3 ? 0.8 : -0.8) },
  'Show passion': { line: 'I want more from every one of you. This shirt deserves it.', fits: (d) => (d < -1 ? 1.5 : d < 0 ? 0.9 : -0.9) },
}
export function command(m, cmd) {
  const t = m.teams[cmd.side]
  if (cmd.k === 'staff') t.staff = cmd.staff
  if (cmd.k === 'team') {
    // Position changes and instructions apply at once. Substitutions wait for a stoppage.
    if (!cmd.subs?.length) {
      t.setup = cmd.setup
      m.plans[cmd.side] = compile(cmd.setup)
      // A substitution that is still waiting must not bring back older instructions.
      if (cmd.newest && t.queue?.setup) t.queue.setup = cmd.setup
      if (cmd.order) {
        const holder = m.s === cmd.side ? t.on[m.c]?.id : null
        reorder(t, cmd.order)
        if (holder) m.c = Math.max(0, t.on.findIndex((p) => p?.id === holder))
      }
      refresh(m, cmd.side)
    } else {
      t.queue = { setup: cmd.setup, subs: cmd.subs, order: cmd.order }
      if (m.pause) {
        const q = t.queue
        t.queue = null
        t.setup = q.setup
        m.plans[cmd.side] = compile(q.setup)
        for (const [off, on, slot] of q.subs) swap(m, cmd.side, off, on, slot, 'Half-time change', 'manager')
        if (q.order) reorder(t, q.order)
        refresh(m, cmd.side)
      }
    }
  }
  if (cmd.k === 'talk' || cmd.k === 'shout') {
    const d = m.score[cmd.side] - m.score[1 - cmd.side],
      form = t.st[S.xg] - m.teams[1 - cmd.side].st[S.xg]
    const base = TALKS[cmd.tone] ? TALKS[cmd.tone].fits(d, form) : 0.5
    const lead = Math.max(0, ...t.on.map((p) => (p ? p.a[A.lea] : 0)))
    const worth = cmd.k === 'talk' ? 1.5 : 0.65 / (1 + (t.shouts || 0) * 0.5)
    const v = (base + (lead - 14) * 0.05 + (draw(m.rng) - 0.5) * 0.7) * worth
    if (cmd.k === 'shout') t.shouts = (t.shouts || 0) + 1
    t.reaction = v
    mood(m, cmd.side, v)
  }
}
// Compact outcome for the season database. Display-only state is dropped.
export function report(m) {
  const lines = m.teams.map((t) => {
    const rows = {}
    for (const p of [...t.on, ...t.out]) {
      if (!p) continue
      const end = p.off ?? Math.round(clockOf(m) / 60)
      rows[p.id] = { min: clamp(end - p.in, 1, 120), start: p.in === 0, g: p.g, as: p.as, r: p.r, e: Math.round(p.e), y: p.yel, red: !!p.red, hurt: p.hurt, sh: p.sh, kp: p.kp, tk: p.tk, sv: p.sv, ps: p.ps, pt: p.pt, slot: p.slot }
    }
    return rows
  })
  const total = m.teams[0].st[0] + m.teams[1].st[0] || 1
  return {
    score: [...m.score],
    pens: m.pens ? [...m.pens.s] : null,
    aet: m.period > 2 && (m.period < 5 || m.extra),
    winner: m.winner,
    ev: m.ev.filter((e) => e.k !== 'shift'),
    stats: m.teams.map((t) => t.st.map((v, i) => (i === 0 ? Math.round((v / total) * 100) : i === S.xg ? Math.round(v * 100) / 100 : v))),
    shots: m.shots,
    lines,
    lanes: m.teams.map((t) => t.lanes),
    lost: m.teams.map((t) => t.lost),
    setups: m.teams.map((t) => t.setup.Formation),
  }
}
