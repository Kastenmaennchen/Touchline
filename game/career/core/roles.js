import { shapes } from '../../data.js'
import { roleOptions } from '../../coaching.js'
import { HAND } from '../data/roles.js'
import { A, basePos, fit, places, plays, raw } from './players.js'

// Which roles a player likes. Every role asks for certain attributes. A player prefers the one he is made for compared with
// others in his position. About 200 well-known players have their roles set by hand. All of this is a Touchline estimate.
const ASKS = {
  Goalkeeper: { ref: 4, han: 4, pos: 2, cmd: 2 },
  'Sweeper keeper': { one: 3, kic: 3, dec: 2, pac: 1, pas: 1, agi: 1 },
  'Central defender': { mar: 4, pos: 4, dec: 2, com: 1 },
  'Ball-playing defender': { pas: 4, tec: 3, com: 3, vis: 2, dec: 1 },
  Stopper: { tac: 3, str: 3, hea: 3, agg: 2, jum: 2 },
  'Full-back': { mar: 3, tac: 3, pos: 3, dec: 1, str: 1 },
  'Wing-back': { pac: 3, sta: 3, cro: 3, dri: 2, off: 1 },
  'Inverted full-back': { pas: 3, tec: 3, dec: 2, com: 2, vis: 1 },
  Anchor: { pos: 4, mar: 3, tac: 2, str: 2, dec: 1 },
  'Deep playmaker': { pas: 4, vis: 3, tec: 3, com: 2 },
  'Ball winner': { tac: 4, agg: 2, wor: 3, sta: 2, str: 1 },
  'Box-to-box': { sta: 4, wor: 4, off: 1, tac: 1, str: 1, pac: 1 },
  Playmaker: { pas: 4, vis: 4, tec: 3, com: 1 },
  Mezzala: { dri: 3, off: 3, tec: 1, pac: 1, lon: 1, fin: 1 },
  'Advanced playmaker': { vis: 4, pas: 4, dec: 2, com: 1 },
  'Shadow striker': { off: 4, fin: 4, pac: 2, sta: 1 },
  Trequartista: { tec: 3, dri: 4, agi: 2, lon: 1 },
  Winger: { pac: 4, cro: 4, sta: 1, wor: 1 },
  'Inside forward': { fin: 4, off: 3, dri: 2, lon: 2 },
  'Wide playmaker': { vis: 4, pas: 4, tec: 2, dec: 1 },
  'Advanced forward': { fin: 4, off: 3, pac: 4 },
  'False nine': { tec: 3, vis: 3, pas: 3, dri: 2 },
  'Target forward': { str: 4, hea: 4, jum: 3 },
  'Pressing forward': { wor: 4, sta: 3, agg: 2, pac: 1 },
}
const rows = Object.fromEntries(
  Object.entries(ASKS).map(([role, w]) => {
    const total = Object.values(w).reduce((a, x) => a + x, 0)
    return [role, Object.entries(w).map(([k, v]) => [A[k], v / total])]
  }),
)
export const asks = (role) => rows[role].map((r) => r[0])
const score = (p, role) => rows[role].reduce((sum, [i, w]) => sum + p.a[i] * w, 0)
// What a typical player of each position reaches in each role compared with his overall ability, and how much that varies.
// Measured over all squads in the game.
const TYPICAL = {
  GK: [[0.33, 0.42], [-1.2, 0.58]],
  CB: [[-0.13, 0.59], [-2.11, 0.63], [0.77, 0.53]],
  RB: [[-0.62, 0.54], [0.3, 0.52], [-0.95, 0.61]],
  DM: [[0.11, 0.48], [-0.56, 0.59], [0.43, 0.56]],
  CM: [[-0.01, 0.61], [0.3, 0.55], [-0.37, 0.65], [-0.8, 0.63]],
  AM: [[0.23, 0.55], [-0.95, 0.71], [0.49, 0.64]],
  RW: [[0.43, 0.68], [-0.62, 0.64], [-0.96, 0.68]],
  ST: [[0.15, 0.62], [-1.42, 0.64], [0.01, 0.99], [-1.01, 0.81]],
}
TYPICAL.LB = TYPICAL.RB
TYPICAL.LW = TYPICAL.RW
export const LEVELS = ['Not his role', 'Can do it', 'Suits him', 'Favourite']
// How much of his ability a player shows in a role of each level
export const EFFECT = [0.975, 0.99, 1.006, 1.02]
export const optionsFor = (pos) => roleOptions[basePos(pos)]
// The same player always has the same small personal taste.
function taste(id, role) {
  let h = 2166136261
  for (const c of id + role) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 13), 1540483477)
  return ((((h ^ (h >>> 15)) >>> 0) % 1000) / 1000 - 0.5) * 0.7
}
// All roles of a position for this player, the one he likes most first: [{ role, level }]. Level 3 is his favourite, 2 suits
// him well, 1 he can do, 0 is not for him. In a position he only covers, nothing is a favourite.
export function rolesOf(p, slot) {
  const pos = basePos(slot),
    options = roleOptions[pos],
    level = raw(p.a, pos),
    list = options.map((role, i) => ({ role, v: (score(p, role) - level - TYPICAL[pos][i][0]) / TYPICAL[pos][i][1] + taste(p.id, role) }))
  const hand = HAND[p.name] && places(p).some((x) => roleOptions[x].includes(HAND[p.name][0])) ? HAND[p.name] : [],
    known = hand.filter((r) => options.includes(r))
  const rank = (x) => (known.includes(x.role) ? 100 - known.indexOf(x.role) : 0)
  list.sort((a, b) => rank(b) - rank(a) || b.v - a.v)
  const own = plays(p, pos),
    top = list[0].v
  return list.map((x, i) => {
    let l = i === 0 ? 3 : known.length ? (known.includes(x.role) ? 2 : x.v > -0.6 ? 1 : 0) : top - x.v < 0.95 ? 2 : top - x.v < 2.1 ? 1 : 0
    if (!own && l === 3) l = 2
    return { role: x.role, level: l }
  })
}
export const levelIn = (p, slot, role) => rolesOf(p, slot).find((x) => x.role === role)?.level ?? 1
// The levels of every position a player can fill, in the order of the role lists. Travels with him into a match, where the
// engine reads it. A match that started before roles mattered has none and plays as before.
export function roleCard(p) {
  const card = {}
  for (const pos of Object.keys(TYPICAL)) {
    if (fit(p, pos) < 0.8) continue
    const list = rolesOf(p, pos)
    card[pos] = roleOptions[pos].map((r) => list.find((x) => x.role === r).level).join('')
  }
  return card
}
export const roleEffect = (card, pos, role) => EFFECT[card?.[pos] ? +card[pos][roleOptions[pos].indexOf(role)] : 1] ?? 1
// Gives everybody in a team the role he likes most in his place. Duties stay as they are.
export function favourites(xi, setup) {
  const roles = { ...setup.roles }
  shapes[setup.Formation].forEach(([pos], i) => {
    const p = xi[i],
      key = setup.Formation + '/' + i
    if (p) roles[key] = { ...roles[key], role: rolesOf(p, pos)[0].role }
  })
  return roles
}
