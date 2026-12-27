import { A } from './players.js'
import { clamp, lerp } from './util.js'

// How the team defends. "Zonal" is the engine's usual behaviour: everybody guards an area, the last line picks up runners
// who enter it and the nearest man goes to the ball. "Man to man" gives every player one opponent to follow. "Hybrid press"
// keeps a zonal block and turns to man-to-man marking around the ball. The choice lives in the tactical setup under
// "Defending". A setup without it comes from a match that started before the setting existed and plays as Zonal.
export const DEFENDING = ['Zonal', 'Man to man', 'Hybrid press']
export const marking = (setup) => Math.max(0, DEFENDING.indexOf(setup?.Defending))
export const MEANING = {
  Zonal: 'Everyone guards an area and passes runners on. Compact and hard to pull apart, but opponents get more time on the ball.',
  'Man to man': 'Everyone follows one opponent wherever he goes, with a spare defender behind when possible. Opponents get little time, but a lost duel opens a gap.',
  'Hybrid press': 'Near the ball, players press together and mark man to man. The others hold their zones. It wins the ball early, but costs energy and needs teamwork.',
}
const X = 1.05,
  Y = 0.68,
  long = (x, y) => Math.sqrt(x * x + y * y)
const runner = (p) => ((p.a[A.off] + p.a[A.pac] + p.a[A.agi]) / 3) * p.k,
  marker = (p) => (p.a[A.mar] * 0.45 + p.a[A.pac] * 0.3 + p.a[A.pos] * 0.25) * p.k

// Who follows whom. The most advanced opponents are picked up first, by the nearest free man, who then stays with his
// opponent. Against fewer strikers than centre-backs, one centre-back stays free and their deepest man is left alone.
export function pair(team, plan, foePlan, Q, P, foes) {
  const on = team.on,
    marks = (team.marks = team.marks || Array(11).fill(-1)),
    old = [...marks],
    men = []
  marks.fill(-1)
  let strikers = 0
  for (let k = 1; k < 11; k++)
    if (foes[k]) {
      men.push(k)
      if (foePlan.slots[k].base === 'ST') strikers++
    }
  men.sort((a, b) => P[b * 2] - P[a * 2])
  const backs = []
  for (let j = 1; j < 11; j++) if (on[j] && plan.slots[j].base === 'CB') backs.push(j)
  let spare = -1
  if (backs.length > strikers && backs.length > 1) {
    // The one who has least to do
    let most = -1
    for (const j of backs) {
      let near = 40
      for (const k of men.slice(0, 4)) near = Math.min(near, long((100 - P[k * 2] - Q[j * 2]) * X, (100 - P[k * 2 + 1] - Q[j * 2 + 1]) * Y))
      if (j === team.spare) near += 6
      if (near > most) [most, spare] = [near, j]
    }
    if (men.length > 9) men.pop()
  }
  team.spare = spare
  for (const k of men) {
    let best = -1,
      d0 = 1e9
    for (let j = 1; j < 11; j++) {
      if (!on[j] || j === spare || marks[j] >= 0) continue
      const d = long((100 - P[k * 2] - Q[j * 2]) * X, (100 - P[k * 2 + 1] - Q[j * 2 + 1]) * Y) - (old[j] === k ? 8 : 0)
      if (d < d0) [d0, best] = [d, j]
    }
    if (best >= 0) marks[best] = k
  }
  // Two markers change opponents when that clearly saves them ground, so nobody crosses the whole pitch.
  const cost = (j, k) => ((100 - P[k * 2] - Q[j * 2]) * X) ** 2 + ((100 - P[k * 2 + 1] - Q[j * 2 + 1]) * Y) ** 2 - (old[j] === k ? 90 : 0)
  for (let pass = 0; pass < 2; pass++)
    for (let a = 1; a < 11; a++)
      for (let b = 1; b < a; b++) {
        const [k, l] = [marks[a], marks[b]]
        if (k >= 0 && l >= 0 && cost(a, l) + cost(b, k) < cost(a, k) + cost(b, l) - 60) [marks[a], marks[b]] = [l, k]
      }
  return marks
}
// Moves everybody to his man, goal side. A quick runner gets away from a slow marker, a tight marker hardly loses him.
// How far up the pitch they follow depends on the pressing. "late" is how much of a break is still going on.
export function follow(team, plan, foePlan, Q, P, foes, by, late) {
  const marks = pair(team, plan, foePlan, Q, P, foes)
  let last = 100
  for (let j = 1; j < 11; j++) {
    const k = marks[j]
    if (k < 0 || !team.on[j]) continue
    const x = 100 - P[k * 2],
      y = 100 - P[k * 2 + 1],
      slip = clamp(1.5 + (runner(foes[k]) - marker(team.on[j])) * 0.38 + (foePlan.free > 0 ? 0.6 : foePlan.free < 0 ? -0.3 : 0), 0.4, 6),
      w = (x < 50 ? 0.88 : x < 68 ? 0.8 + plan.press * 0.08 : 0.6 + plan.press * 0.18) * (1 - Math.min(0.7, late * 0.24))
    Q[j * 2] = clamp(lerp(Q[j * 2], x - 0.6 - slip * 0.8, w), 3, 92)
    Q[j * 2 + 1] = clamp(lerp(Q[j * 2 + 1], y + (50 - y) * 0.03 * slip, w), 4, 96)
    last = Math.min(last, Q[j * 2])
  }
  if (team.spare > 0) {
    const j = team.spare
    Q[j * 2] = clamp(Math.min(Q[j * 2], last + 1), 4, 60)
    Q[j * 2 + 1] = lerp(Q[j * 2 + 1], 50 + (by - 50) * 0.4, 0.5)
  }
}
// How hard a hybrid side jumps at the moment, 0 to about 1.2: high up the pitch and near the touchline more than close to
// its own goal, and only as well as the players know each other. x and y are the ball as the defending side sees it.
export const jump = (press, fam, x, y) => ((x > 62 ? 1 : x > 40 ? 0.82 : x > 28 ? 0.5 : 0.25) + press * 0.12 + (Math.abs(y - 50) > 30 && x > 28 ? 0.14 : 0)) * clamp(0.7 + (fam - 0.5) * 0.75, 0.6, 1.05)
export function trap(team, plan, Q, P, foes, c, x, y, late) {
  const on = team.on,
    go = jump(plan.press, team.fam, x, y) * (1 - Math.min(0.9, late * 0.5)),
    used = new Set(),
    near = []
  const far = (j, u, v) => long((Q[j * 2] - u) * X, (Q[j * 2 + 1] - v) * Y)
  let first = -1,
    d0 = 1e9
  for (let j = 1; j < 11; j++)
    if (on[j]) {
      const d = far(j, x, y)
      if (d < d0) [d0, first] = [d, j]
    }
  used.add(first) // The engine sends him to the ball.
  // The three nearest passing options are marked man to man.
  for (let k = 1; k < 11; k++) {
    if (!foes[k] || k === c) continue
    const d = long((100 - P[k * 2] - x) * X, (100 - P[k * 2 + 1] - y) * Y)
    if (d < 27) near.push([d, k])
  }
  near.sort((a, b) => a[0] - b[0])
  for (const [, k] of near.slice(0, 3)) {
    const u = 100 - P[k * 2],
      v = 100 - P[k * 2 + 1]
    let best = -1,
      most = 17
    for (let j = 1; j < 11; j++) {
      if (!on[j] || used.has(j)) continue
      const d = far(j, u, v) + (plan.slots[j].base === 'CB' ? 11 : 0)
      if (d < most) [most, best] = [d, j]
    }
    if (best < 0) continue
    used.add(best)
    Q[best * 2] = lerp(Q[best * 2], lerp(u, x, 0.1) - 1.6, clamp(0.7 * go, 0, 0.88))
    Q[best * 2 + 1] = lerp(Q[best * 2 + 1], lerp(v, y, 0.1), clamp(0.7 * go, 0, 0.88))
  }
  // A second man helps to close down the ball, and the rest squeeze the space around it.
  let help = -1,
    most = 20
  for (let j = 1; j < 11; j++) {
    if (!on[j] || used.has(j) || plan.slots[j].base === 'CB') continue
    const d = far(j, x, y)
    if (d < most) [most, help] = [d, j]
  }
  for (let j = 1; j < 11; j++) {
    if (!on[j] || used.has(j)) continue
    if (j === help) {
      Q[j * 2] = lerp(Q[j * 2], x - 2.8, 0.5 * go)
      Q[j * 2 + 1] = lerp(Q[j * 2 + 1], y, 0.5 * go)
    } else {
      Q[j * 2] = Math.min(90, Q[j * 2] + 0.6 * go)
      Q[j * 2 + 1] = lerp(Q[j * 2 + 1], y, 0.06 * go)
    }
  }
}
// What an opposing manager chooses: mostly zones, a few convinced man-markers, and pressing sides among the stronger ones.
export function chooseDefending(gap, club = '') {
  // The same club always gets the same number from 0 to 99, and similar names get different ones.
  let h = [...club].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261)
  h = Math.imul(h ^ (h >>> 13), 1540483477)
  const seed = ((h ^ (h >>> 15)) >>> 0) % 100
  return seed < 16 ? 'Man to man' : seed + gap * 2.2 > 60 ? 'Hybrid press' : 'Zonal'
}
// Advice for the manager, from the same things the engine uses. "rival" is { name, xi, bases }, where bases are the positions
// of their eleven, and "bases" those of our own.
const mean = (list) => (list.length ? list.reduce((sum, x) => sum + x, 0) / list.length : 0)
const BACK = new Set(['CB', 'LB', 'RB', 'DM', 'CM']),
  FRONT = new Set(['ST', 'LW', 'RW', 'AM', 'CM'])
export const markers = (xi, bases) => Math.round(5 * mean(xi.map((p, i) => (p && BACK.has(bases[i]) ? p.a[A.mar] * 0.45 + p.a[A.pac] * 0.3 + p.a[A.pos] * 0.25 : null)).filter((x) => x != null)))
export const runners = (xi, bases) => Math.round(5 * mean(xi.map((p, i) => (p && FRONT.has(bases[i]) ? (p.a[A.off] + p.a[A.pac] + p.a[A.agi]) / 3 : null)).filter((x) => x != null)))
export function adviseDefending(way, { xi, bases, fam, formation, rival, legs, movement }) {
  const known = Math.round(fam * 100),
    ours = markers(xi, bases),
    theirs = rival ? runners(rival.xi, rival.bases) : ours,
    who = rival?.name
  if (way === 'Man to man') {
    if (rival && theirs - ours > 6) return { tone: 'bad', text: 'Risky. ' + who + '’s runners rate ' + theirs + ', our markers only ' + ours + '. They will get away from us.' }
    if (movement === 'Strict') return { tone: 'warn', text: 'Clashes with Strict movement: to follow his man, a marker has to leave his position.' }
    if (rival && ours >= theirs - 1) return { tone: 'good', text: 'Suits us. Our markers (' + ours + ') can keep up with ' + who + '’s runners (' + theirs + ').' }
    return { tone: 'warn', text: rival ? 'Close duels everywhere. Our markers rate ' + ours + ', ' + who + '’s runners ' + theirs + '.' : 'Our markers rate ' + ours + ' for marking, pace and positioning.' }
  }
  if (way === 'Hybrid press') {
    if (fam < 0.65) return { tone: 'bad', text: 'Too early. They only know ' + formation + ' ' + known + '%, so the press will be badly timed.' }
    if (legs < 76) return { tone: 'warn', text: 'Costly today. Our players average ' + Math.round(legs) + '% condition, and pressing together tires them faster.' }
    return { tone: fam >= 0.8 ? 'good' : 'warn', text: fam >= 0.8 ? 'Suits us. They know ' + formation + ' well (' + known + '%) and will press at the right moment.' : 'Possible. They know ' + formation + ' ' + known + '%. It works better from about 80%.' }
  }
  if (rival && theirs - ours > 6) return { tone: 'good', text: 'Sensible. ' + who + '’s runners (' + theirs + ') are better than our markers (' + ours + '), so it is safer to guard space.' }
  return { tone: 'good', text: 'The safe choice against any opponent.' }
}
