import { A } from './players.js'
import { clamp, lerp } from './util.js'

// How freely the players may leave their positions. "Normal" is the engine's usual behaviour: everybody decides from the
// situation. "Free" lets them roam into space and press wherever it helps, within limits. "Strict" allows runs and
// rotations as long as the shape stays complete. The choice lives in the tactical setup under "Movement". A setup without
// it comes from a match that started before the setting existed and plays as Normal.
export const MOVEMENT = ['Strict', 'Normal', 'Free']
export const freedom = (setup) => (setup?.Movement === 'Free' ? 1 : setup?.Movement === 'Strict' ? -1 : 0)
export const EFFECT = {
  Strict: 'The shape stays complete. Players still make runs and swap places, but someone covers every gap. Harder to break down, with fewer surprises in attack.',
  Normal: 'Players read the game and decide for themselves when to hold their position and when to leave it.',
  Free: 'No fixed shape. Players roam into space and hunt the ball where it helps most, while two or three stay back. More danger for both teams, and it costs energy.',
}
// Free movement needs players who see what is happening and use the space they find.
export function minds(xi) {
  const men = xi.filter((p, i) => p && i)
  return men.reduce((sum, p) => sum + (p.a[A.dec] + p.a[A.vis] + p.a[A.off] + p.a[A.tec]) / 4, 0) / (men.length || 1)
}
const TYPICAL = 15.45 // the same average in a match between two equal sides, on the engine's scale
export const insight = (xi) => clamp((minds(xi) - TYPICAL) / 1.5, -1, 1)

// How far a player drifts from the place his position gives him, in metres
const RANGE = { CB: 4, LB: 11, RB: 11, DM: 9, CM: 14, AM: 16, LW: 16, RW: 16, ST: 13 }
const STEPS = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [3, -3], [-3, 3], [-3, -3]]
const X = 1.05,
  Y = 0.68,
  long = (x, y) => Math.sqrt(x * x + y * y)
// Players without the ball look for a better place a few metres away: away from opponents, clear of team-mates, close enough
// to be found. P holds the shape of the side in possession and receives the result, Q the opponents seen from their end.
export function roam(team, plan, P, Q, foes, c, bx, by, turn) {
  const off = (team.roam = team.roam || Array(22).fill(0)),
    on = team.on
  let behind = 0
  for (let j = 1; j < 11; j++) if (on[j] && P[j * 2] < bx - 3) behind++
  for (let j = 1; j < 11; j++) {
    if (!on[j] || j === c) continue
    const k = j * 2,
      slot = plan.slots[j],
      reach = RANGE[slot.base] || 8,
      hx = P[k],
      hy = P[k + 1]
    if ((j + turn) % 2) {
      let best = -1e9,
        u = off[k] * 0.8,
        v = off[k + 1] * 0.8
      const from = [u, v]
      for (const [du, dv] of STEPS) {
        const a = from[0] + du,
          b = from[1] + dv,
          far = long(a, b)
        if (far > reach) continue
        const x = hx + a / X,
          y = hy + b / Y
        if (x < 3 || x > 95 || y < 4 || y > 96) continue
        // Somebody always stays behind the ball.
        if (a > 2 && behind < 4 && hx < bx - 3 && x > bx - 3) continue
        let space = 12,
          crowd = 0
        for (let i = 1; i < 11; i++) {
          if (foes[i]) space = Math.min(space, long((x - 100 + Q[i * 2]) * X, (y - 100 + Q[i * 2 + 1]) * Y))
          if (i !== j && on[i]) crowd += Math.max(0, 9 - long((x - P[i * 2]) * X, (y - P[i * 2 + 1]) * Y))
        }
        const ball = long((x - bx) * X, (y - by) * Y),
          v0 = space * 0.42 - crowd * 0.3 - Math.max(0, ball - 18) * 0.12 - Math.max(0, 7 - ball) * 0.4 + a * (slot.up > 0.3 ? 0.07 : 0.01) - (far / reach) ** 2 * 1.5
        if (v0 > best) {
          best = v0
          u = a
          v = b
        }
      }
      off[k] = u
      off[k + 1] = v
    }
    P[k] = clamp(hx + off[k] / X, 3, 96)
    P[k + 1] = clamp(hy + off[k + 1] / Y, 4, 96)
  }
}
// Without the ball, players who roamed need a moment to get back. The nearest ones hunt the ball together.
export function hunt(team, plan, Q, bx, by) {
  const off = (team.roam = team.roam || Array(22).fill(0)),
    on = team.on,
    near = []
  for (let j = 1; j < 11; j++) {
    if (!on[j]) continue
    const k = j * 2
    off[k] *= 0.62
    off[k + 1] *= 0.62
    Q[k] = clamp(Q[k] + off[k] / X, 3, 90)
    Q[k + 1] = clamp(Q[k + 1] + off[k + 1] / Y, 4, 96)
    const d = long((Q[k] - bx) * X, (Q[k + 1] - by) * Y)
    if (d < (plan.slots[j].base === 'CB' ? 11 : 21)) near.push([d, j])
  }
  near.sort((a, b) => a[0] - b[0])
  // The closest man is sent to the ball by the engine itself.
  near.slice(1, 3).forEach(([, j], i) => {
    const w = (i ? 0.2 : 0.32) + plan.press * 0.05
    Q[j * 2] = lerp(Q[j * 2], bx - 3, w)
    Q[j * 2 + 1] = lerp(Q[j * 2 + 1], by, w)
  })
}
// A strict side keeps the lines of its formation when it attacks, except for the men who must be in the box for a cross.
// back and front are the first and last line of the side.
export function keep(team, plan, P, by, back, front, box) {
  for (let j = 1; j < 11; j++) {
    if (!team.on[j]) continue
    const k = j * 2,
      s = plan.slots[j],
      w = box ? (s.q > 0.4 ? 0.12 : 0.4) : 0.45
    P[k] = lerp(P[k], back + s.q * (front - back) + s.dx, w)
    P[k + 1] = lerp(P[k + 1], 50 + (s.w - 50) * (0.96 + plan.width * 0.12) + (by - 50) * 0.17, w)
  }
}
// Without the ball it stays compact.
export function hold(team, Q) {
  let sum = 0,
    n = 0
  for (let j = 1; j < 11; j++)
    if (team.on[j]) {
      sum += Q[j * 2]
      n++
    }
  for (let j = 1; j < 11; j++) {
    if (!team.on[j]) continue
    Q[j * 2] = lerp(Q[j * 2], sum / n, 0.07)
    Q[j * 2 + 1] = lerp(Q[j * 2 + 1], 50, 0.05)
  }
}
// What an opposing manager chooses. Clever, stronger sides are trusted to roam. Underdogs keep their shape.
export function chooseMovement(gap, club = '') {
  const seed = [...club].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5) % 100,
    taste = (seed - 50) / 50 // the manager's own preference, always the same
  const v = gap * 0.09 + taste
  return v > 0.95 ? 'Free' : v < -0.85 ? 'Strict' : 'Normal'
}
// Advice for the manager, from the same things the engine uses: who reads the game better, how well the players know the
// formation, and how fresh they are. "rival" is { name, xi }, "legs" the average condition of the outfield players.
export function advise(level, { xi, fam, formation, rival, legs }) {
  const known = Math.round(fam * 100),
    us = Math.round(minds(xi) * 5),
    them = rival ? Math.round(minds(rival.xi) * 5) : us,
    compare = rival ? ' (' + us + ' to ' + them + ')' : '',
    edge = ((us - them) / 15) * 0.16 + (fam - 0.8) * 0.6
  if (level === 'Free') {
    if (fam < 0.65) return { tone: 'bad', text: 'Too early. They only know ' + formation + ' ' + known + '%, so passes will go astray.' }
    if (legs < 76) return { tone: 'warn', text: 'Costly today. Our players average ' + Math.round(legs) + '% condition, and roaming tires them faster.' }
    if (rival && edge < -0.07) return { tone: 'bad', text: 'Risky. ' + rival.name + ' read the game better than we do (' + them + ' to ' + us + ') and will find the gaps.' }
    if (rival && us > them) return { tone: 'good', text: 'Suits us. We read the game better than ' + rival.name + compare + '.' }
    return { tone: 'warn', text: rival ? 'An even bet. We read the game about as well as ' + rival.name + compare + '.' : 'They know ' + formation + ' well enough to try it (' + known + '%).' }
  }
  if (level === 'Strict') {
    if (fam < 0.65) return { tone: 'good', text: 'A safe choice while they learn ' + formation + ' (' + known + '% familiar).' }
    if (rival && us - them > 4) return { tone: 'warn', text: 'Perhaps too careful. We read the game better than ' + rival.name + compare + ' and could use more freedom.' }
    if (rival && them - us > 1) return { tone: 'good', text: 'Sensible. ' + rival.name + ' read the game better than we do (' + them + ' to ' + us + ').' }
    return { tone: 'good', text: 'Solid at the back, with a little less going forward.' }
  }
  return { tone: 'good', text: 'Works for any team and any opponent.' }
}
