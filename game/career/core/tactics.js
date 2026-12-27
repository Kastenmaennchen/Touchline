import { shapes, defaults, mentalities } from '../../data.js'
import { clamp, avg } from './util.js'
import { fit, rate, ability } from './players.js'

export const FORMATIONS = Object.keys(shapes)
// A ban covers league games only, all domestic matches, or European matches. A player can hold one of each.
export const european = (comp) => /^(ucl|uel|uecl|usc)$/.test(comp)
export const bans = (p) => (p.ban ? [].concat(p.ban) : [])
export const covers = (ban, comp) => {
  const euro = european(comp)
  return ban.k === 'eur' ? euro : ban.k === 'lg' ? /^[a-z]{3}-\d$/.test(comp) : !euro && !comp.startsWith('nat')
}
export const banned = (p, comp) => bans(p).some((b) => !comp || covers(b, comp))
// A missed match serves one ban at a time.
export function serveBan(p, comp) {
  const list = bans(p),
    i = list.findIndex((b) => !b.fresh && covers(b, comp))
  if (i < 0) return
  const next = list.map((b, j) => (j === i ? { ...b, n: b.n - 1 } : b)).filter((b) => b.n > 0)
  p.ban = next.length ? next : 0
}
export function addBan(p, k, n) {
  const list = bans(p),
    old = list.find((b) => b.k === k)
  p.ban = old ? list.map((b) => (b === old ? { k, n: b.n + n, fresh: 1 } : b)) : [...list, { k, n, fresh: 1 }]
}
export const available = (p, comp) => !p.inj && !p.away && !banned(p, comp)
// Fills a formation from a list of players. Scarce slots are filled first, then swaps improve the total.
export function pickXI(players, formation, { score, fixed = [] } = {}) {
  const slots = shapes[formation].map((s) => s[0])
  const worth = score || ((p, pos) => rate(p, pos) * (0.62 + clamp(p.fit, 30, 100) * 0.0038) * (0.94 + p.sharp * 0.0007))
  const xi = slots.map((_, i) => fixed[i] || null),
    used = new Set(xi.filter(Boolean).map((p) => p.id))
  const pool = players.filter((p) => !used.has(p.id))
  const open = slots.map((pos, i) => i).filter((i) => !xi[i])
  const scarcity = (i) => pool.filter((p) => fit(p, slots[i]) > 0.85).length
  open.sort((a, b) => (slots[a] === 'GK' ? -1 : slots[b] === 'GK' ? 1 : scarcity(a) - scarcity(b)))
  for (const i of open) {
    let best = null,
      v = -1
    for (const p of pool) {
      if (used.has(p.id)) continue
      const x = worth(p, slots[i])
      if (x > v) [best, v] = [p, x]
    }
    if (best) {
      xi[i] = best
      used.add(best.id)
    }
  }
  // Two-way improvement between slots
  for (let pass = 0; pass < 2; pass++)
    for (let i = 1; i < 11; i++)
      for (let j = i + 1; j < 11; j++) {
        if (!xi[i] || !xi[j] || fixed[i] || fixed[j]) continue
        const now = worth(xi[i], slots[i]) + worth(xi[j], slots[j]),
          then = worth(xi[j], slots[i]) + worth(xi[i], slots[j])
        if (then > now + 0.01) [xi[i], xi[j]] = [xi[j], xi[i]]
      }
  return xi
}
export function pickBench(players, xi, size = 9) {
  const left = players.filter((p) => !xi.includes(p)).sort((a, b) => ability(b) * (0.6 + b.fit * 0.004) - ability(a) * (0.6 + a.fit * 0.004))
  const bench = []
  const want = [['GK'], ['CB'], ['LB', 'RB'], ['DM', 'CM'], ['CM', 'AM'], ['LW', 'RW'], ['ST']]
  for (const group of want) {
    const p = left.find((x) => !bench.includes(x) && group.includes(x.pos))
    if (p && bench.length < size) bench.push(p)
  }
  for (const p of left) if (bench.length < size && !bench.includes(p) && (p.pos !== 'GK' || left.length < size)) bench.push(p)
  return bench
}
export const xiStrength = (xi, formation) => avg(xi.map((p, i) => (p ? rate(p, shapes[formation][i][0]) : 40)), (x) => x)
export function bestFormation(players, options = FORMATIONS) {
  let best = options[0],
    v = -1
  for (const f of options) {
    const x = xiStrength(pickXI(players, f), f)
    if (x > v) [best, v] = [f, x]
  }
  return best
}
// AI match plan from the strength gap, venue and the manager's own preferences.
export function planFor(club, gap, home, rng) {
  const style = club.style || 0
  const edge = gap * 0.16 + (home ? 0.45 : -0.35) + style * 0.5 + rng.range(-0.5, 0.5)
  const level = clamp(Math.round(3 + edge * 0.75), 1, 5)
  return {
    ...defaults,
    roles: {},
    Formation: club.formation,
    Mentality: mentalities[level],
    Passing: club.passing || (edge > 0.6 ? 'Shorter' : edge < -0.8 ? 'More direct' : 'Mixed'),
    Tempo: edge > 0.9 ? 'Higher' : edge < -1 ? 'Lower' : 'Standard',
    Pressing: edge > 0.8 ? 'More often' : edge < -0.9 ? 'Less often' : 'Standard',
    'Defensive line': edge > 1 ? 'High' : edge < -0.8 ? 'Low' : 'Standard',
    Width: club.width || 'Standard',
    Transition: edge < -0.5 ? 'Counterattack' : edge > 0.9 ? 'Counter-press' : 'Regroup',
    Focus: 'Mixed',
  }
}
