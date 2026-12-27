import { shapes } from '../../data.js'
import { A, ability, basePos, plays, rate } from './players.js'
import { clamp } from './util.js'
import { drainRate } from './match.js'
import { available, banned, pickBench } from './tactics.js'
import { squad } from './world.js'
import { person } from './nations.js'

// The assistant's best eleven for the chosen formation. A player is worth his ability in the position, less what
// tired legs will cost him over ninety minutes. That cost comes from the match engine's own fatigue rules.
export function freshness(p, slot) {
  const pos = basePos(slot),
    role = pos === 'GK' ? 0.16 : pos === 'CB' ? 0.84 : ['LB', 'RB', 'LW', 'RW', 'CM'].includes(pos) ? 1.1 : 1,
    loss = drainRate(p.a[A.sta], ability(p)) * role
  let sum = 0
  for (let min = 0; min <= 90; min += 15) {
    const e = Math.max(5, p.fit - loss * min)
    sum += e >= 75 ? 1 : 1 - (75 - e) * 0.0042
  }
  // Starting below 75% also raises the risk of an injury.
  return (sum / 7) * (1 - clamp(75 - p.fit, 0, 60) * 0.0035)
}
export const worth = (p, slot) => rate(p, slot) * freshness(p, slot)
// Finds the eleven with the highest total for the formation (Hungarian method, so no better combination exists).
export function bestXI(players, formation) {
  const slots = shapes[formation].map((s) => s[0]),
    n = 11,
    m = Math.max(n, players.length)
  const cost = slots.map((slot) => Array.from({ length: m }, (_, j) => (players[j] ? 200 - worth(players[j], slot) + ((slot === 'GK') !== (players[j].pos === 'GK') ? 500 : 0) : 900)))
  const u = Array(n + 1).fill(0),
    v = Array(m + 1).fill(0),
    match = Array(m + 1).fill(0),
    way = Array(m + 1).fill(0)
  for (let i = 1; i <= n; i++) {
    match[0] = i
    let j0 = 0
    const min = Array(m + 1).fill(Infinity),
      used = Array(m + 1).fill(false)
    do {
      used[j0] = true
      const i0 = match[j0]
      let delta = Infinity,
        j1 = 0
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const x = cost[i0 - 1][j - 1] - u[i0] - v[j]
        if (x < min[j]) [min[j], way[j]] = [x, j0]
        if (min[j] < delta) [delta, j1] = [min[j], j]
      }
      for (let j = 0; j <= m; j++)
        if (used[j]) {
          u[match[j]] += delta
          v[j] -= delta
        } else min[j] -= delta
      j0 = j1
    } while (match[j0])
    do {
      const j1 = way[j0]
      match[j0] = match[j1]
      j0 = j1
    } while (j0)
  }
  const xi = Array(n).fill(null)
  for (let j = 1; j <= m; j++) if (match[j] && players[j - 1]) xi[match[j] - 1] = players[j - 1]
  return xi
}
// The full proposal: eleven, bench and a reason for every change from the current team.
export function propose(players, formation, current = [], seats = 9, why = () => '') {
  const xi = bestXI(players, formation),
    bench = pickBench(players, xi, seats),
    slots = shapes[formation].map((s) => s[0]),
    now = current.slice(0, 11)
  const outs = now.filter((p) => p && !xi.includes(p)),
    ins = xi.filter((p) => p && !now.includes(p))
  const changes = ins.map((p) => {
    const slot = slots[xi.indexOf(p)],
      // The man he replaces: from the same slot if possible, otherwise from the closest role
      i = outs.indexOf(now[xi.indexOf(p)]) >= 0 ? outs.indexOf(now[xi.indexOf(p)]) : outs.reduce((a, q, k) => (plays(q, basePos(slot)) && !plays(outs[a], basePos(slot)) ? k : a), 0),
      [out] = outs.splice(i, 1)
    if (!out) return { slot, in: p, out: null, why: 'Fills an empty place' }
    const gone = why(out),
      a = Math.round(rate(p, slot)),
      b = Math.round(rate(out, slot))
    const legs = [p, out].map((q) => Math.round(q.a[A.sta]))
    const reason =
      gone ||
      (out.fit < p.fit - 4 && b >= a - 1
        ? out.short + ' is only at ' + Math.round(out.fit) + '% condition'
        : a > b
          ? 'Better there: ' + a + ' to ' + b
          : legs[0] > legs[1]
            ? 'Lasts longer: stamina ' + legs[0] + ' to ' + legs[1]
            : 'Lets others play in their best positions')
    return { slot, in: p, out, why: reason }
  })
  return { xi, bench, changes, moved: xi.filter((p, i) => p && now.includes(p) && now.indexOf(p) !== i).length }
}
// Why a player cannot be picked, in a few words
export const absent = (p, comp) => (p.inj ? 'Injured' : p.away ? 'Away with his country' : comp && banned(p, comp) ? 'Suspended' : '')
// The assistant's proposal for the next match, with the formation and the current team of the manager's choice
export function assistantTeam(w, { national = false, comp = 'eng-1', formation, current } = {}) {
  const T = national ? w.natTactic : w.tactic,
    get = (id) => (national ? person(w, id) : w.players[id]) || null
  const pool = national ? (w.nations[w.me.nation].sq?.length ? w.nations[w.me.nation].sq : w.natSquad).map(get).filter((p) => p && !p.inj) : squad(w, w.me.club).filter((p) => available(p, comp))
  return propose(pool, formation || T.setup.Formation, (current || T.xi).map(get), national ? 12 : 9, (p) => absent(p, national ? null : comp))
}
export function useTeam(w, r, national = false) {
  const T = national ? w.natTactic : w.tactic
  T.xi = r.xi.map((p) => p?.id || null)
  T.bench = r.bench.map((p) => p.id)
}
