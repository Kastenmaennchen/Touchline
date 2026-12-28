import { clamp, ageOn, sum } from './util.js'
import { Rng } from './rng.js'
import { namesFor } from '../data/names.js'

// Attributes use a 1-20 scale and are stored as a plain array in this order.
export const ATTR = [
  'Passing', 'Technique', 'Dribbling', 'Finishing', 'Crossing', 'Long shots', 'Tackling', 'Marking', 'Heading', 'Set pieces',
  'Decisions', 'Vision', 'Composure', 'Positioning', 'Off the ball', 'Work rate', 'Aggression', 'Leadership',
  'Pace', 'Stamina', 'Strength', 'Jumping', 'Agility',
  'Reflexes', 'Handling', 'One on ones', 'Kicking', 'Command',
]
export const ATTR_SHORT = 'Pas Tec Dri Fin Cro Lon Tac Mar Hea Set Dec Vis Com Pos Off Wor Agg Lea Pac Sta Str Jum Agi Ref Han One Kic Cmd'.split(' ')
export const A = {
  pas: 0, tec: 1, dri: 2, fin: 3, cro: 4, lon: 5, tac: 6, mar: 7, hea: 8, set: 9, dec: 10, vis: 11, com: 12, pos: 13, off: 14,
  wor: 15, agg: 16, lea: 17, pac: 18, sta: 19, str: 20, jum: 21, agi: 22, ref: 23, han: 24, one: 25, kic: 26, cmd: 27,
}
export const GROUPS = {
  Technical: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  Mental: [10, 11, 12, 13, 14, 15, 16, 17],
  Physical: [18, 19, 20, 21, 22],
  Goalkeeping: [23, 24, 25, 26, 27],
}
export const POSITIONS = ['GK', 'RB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST']
const W = {
  GK: { ref: 5, han: 4, one: 3, cmd: 3, pos: 3, kic: 1.5, dec: 2, com: 1.5, agi: 2, jum: 1 },
  CB: { mar: 4, tac: 4, pos: 4, hea: 3.5, str: 3, jum: 2, dec: 2.5, com: 2, pac: 2, pas: 1.5, agg: 1, wor: 1 },
  RB: { tac: 3, mar: 2.5, pos: 2.5, cro: 2.5, pac: 3, sta: 3, wor: 2, pas: 2, dri: 1.5, dec: 2, tec: 1, agi: 1 },
  DM: { tac: 3.5, pos: 3.5, pas: 3, dec: 3, wor: 2.5, sta: 2.5, mar: 2, com: 2, str: 2, vis: 1.5, tec: 1.5, agg: 1 },
  CM: { pas: 4, dec: 3, vis: 2.5, tec: 2.5, sta: 2.5, wor: 2.5, tac: 1.8, com: 2, off: 1.3, dri: 1.3, lon: 1.2, pos: 1.2 },
  AM: { vis: 3.5, pas: 3.5, tec: 3.5, dri: 2.5, dec: 2.5, off: 2.5, com: 2, fin: 2, lon: 1.5, agi: 1.5, pac: 1.2 },
  RW: { pac: 3.5, dri: 4, tec: 2.5, cro: 2.2, off: 2.5, agi: 2, fin: 2.2, dec: 1.7, pas: 1.7, sta: 1.4, wor: 1.2 },
  ST: { fin: 5, off: 3.8, com: 3, pac: 2.7, tec: 2, hea: 2, str: 2, dri: 1.8, dec: 2, agi: 1, jum: 1, wor: 1 },
}
W.LB = W.RB
W.LW = W.RW
const weightRows = Object.fromEntries(
  Object.entries(W).map(([pos, w]) => {
    const row = Object.entries(w).map(([k, v]) => [A[k], v]),
      total = sum(row, (r) => r[1])
    return [pos, row.map(([i, v]) => [i, v / total])]
  }),
)
// The attributes that matter most in a position, most important first
export const keyAttributes = (pos) => [...weightRows[basePos(pos)]].sort((a, b) => b[1] - a[1]).slice(0, 8).map((r) => r[0])
// Formation slots map to the ten squad positions.
export const slotPos = { LWB: 'LB', RWB: 'RB', LM: 'LW', RM: 'RW' }
export const basePos = (slot) => slotPos[slot] || slot
// How well a natural position transfers to another. Symmetric unless listed twice.
const near = {
  'RB-LB': 0.86, 'RB-CB': 0.84, 'LB-CB': 0.84, 'CB-DM': 0.82, 'DM-CM': 0.93, 'CM-AM': 0.89, 'AM-RW': 0.88, 'AM-LW': 0.88,
  'RW-LW': 0.93, 'RW-ST': 0.84, 'LW-ST': 0.84, 'AM-ST': 0.84, 'DM-AM': 0.78, 'RB-RW': 0.8, 'LB-LW': 0.8, 'CM-RW': 0.77,
  'CM-LW': 0.77, 'RB-DM': 0.78, 'LB-DM': 0.78, 'CM-CB': 0.7, 'CM-RB': 0.74, 'CM-LB': 0.74,
}
// Every position a player knows, his main one first. Older saves only stored one extra position in "alt".
export const places = (p) => [p.pos, ...(p.alts || (p.alt ? [p.alt] : []))]
export const plays = (p, pos) => p.pos === pos || p.alt === pos || !!p.alts?.includes(pos)
export function fit(p, slot) {
  const pos = basePos(slot)
  if (p.pos === pos) return 1
  if (plays(p, pos)) return 0.96
  if (p.pos === 'GK' || pos === 'GK') return 0.3
  const one = (a) => near[a + '-' + pos] || near[pos + '-' + a] || 0.62
  let best = one(p.pos)
  for (const x of p.alts || (p.alt ? [p.alt] : [])) best = Math.max(best, one(x) * 0.96)
  return best
}
export function raw(attrs, pos) {
  let v = 0
  for (const [i, w] of weightRows[pos]) v += attrs[i] * w
  return v
}
// 0-100 current ability for a slot, before condition or morale.
export const rate = (p, slot) => raw(p.a, basePos(slot)) * 5 * fit(p, slot)
export const ability = (p) => raw(p.a, p.pos) * 5

// Typical differences between attributes for each position, relative to the player's level.
const shape = {
  GK: { ref: 1.5, han: 1, one: 0.6, cmd: 0.4, kic: 0, pos: 0.8, agi: 0.6, jum: 0.5, pas: -4, tec: -5, dri: -8, fin: -10, cro: -9, lon: -9, tac: -9, mar: -9, hea: -9, set: -8, off: -10, wor: -3, sta: -3, vis: -4, pac: -4, dec: 0, com: 0.4, str: -1, agg: -4 },
  CB: { mar: 1, tac: 1, pos: 1, hea: 1.2, str: 1.4, jum: 1.3, pas: -1.4, tec: -2, dri: -4.5, fin: -6, cro: -5.5, lon: -5, set: -6, vis: -3.4, off: -5.5, pac: -0.8, agi: -1.6, sta: -0.5, agg: 0.5 },
  RB: { pac: 1.2, sta: 1.6, cro: 0.4, tac: 0.3, wor: 1, hea: -2.4, fin: -5, lon: -4, set: -3.5, str: -1.3, jum: -1.5, vis: -1.6, off: -1.4, mar: -0.3, agi: 0.6, dri: -0.3 },
  DM: { tac: 0.9, pos: 0.8, wor: 0.8, sta: 0.8, fin: -4.5, cro: -3.2, dri: -1.6, hea: -1, lon: -1.6, off: -3, pac: -1.4, set: -2.6, vis: -0.5, agi: -0.8 },
  CM: { pas: 0.9, sta: 0.7, wor: 0.4, vis: 0.4, fin: -2.6, hea: -2.8, mar: -2.2, tac: -0.9, jum: -2, cro: -1.4, str: -1.2, set: -1.2, pac: -1, lon: -0.4 },
  AM: { tec: 0.9, vis: 1, pas: 0.5, dri: 0.5, tac: -5, mar: -6, hea: -4, str: -3, jum: -3.4, pos: -4.5, agg: -2.4, fin: -0.7, set: 0, lon: 0.2, cro: -0.8, agi: 0.5, wor: -0.8 },
  RW: { pac: 1.6, dri: 1.1, agi: 1, cro: 0.2, tac: -5, mar: -6, hea: -4.4, str: -3, jum: -3, pos: -4.8, vis: -0.8, pas: -0.7, fin: -0.7, lon: -0.8, set: -1.6 },
  ST: { fin: 1.3, off: 1, com: 0.5, tac: -7, mar: -7.5, pos: -6, cro: -3.4, pas: -1.8, vis: -2, set: -2.6, hea: 0, str: 0.2, jum: 0, lon: -0.8, sta: -0.6, dri: -0.2 },
}
shape.LB = shape.RB
shape.LW = shape.RW
const KEYS = Object.keys(A)
export function makeAttributes(rng, pos, target, { hint = [0, 0], age = 26, height = 0, traits = null } = {}) {
  const level = target / 5,
    s = shape[pos],
    // Tall players win headers and duels. Short players turn faster.
    tall = height ? clamp((height - (pos === 'GK' ? 190 : 182)) / 10, -1.6, 1.6) : 0,
    reach = { jum: 1.4, hea: 1.2, str: 1, agi: -0.9 },
    needed = new Set(weightRows[pos].map((r) => r[0]))
  const a = ATTR.map((_, i) => {
    const key = KEYS[i]
    if (i >= 23 && pos !== 'GK') return Math.round(rng.range(1, 3.4) * 10) / 10
    const spread = i === A.lea ? 3 : i === A.agg ? 2.2 : 1.35
    let v = level + (s[key] ?? -0.6) + rng.normal(0, spread)
    if (i === A.lea) v += (age - 27) * 0.35 - 2
    if ([A.pac, A.agi, A.sta].includes(i) && age > 30) v -= (age - 30) * 0.45
    if (tall && reach[key]) v += tall * reach[key]
    // Top players stand out in what their position asks for, not in everything.
    return needed.has(i) || v < 11 ? v : 11 + (v - 11) * 0.76
  })
  // Season indicators nudge finishing and creativity for real players.
  if (pos !== 'GK' && (hint[0] || hint[1])) {
    a[A.fin] += clamp((hint[0] - 25) / 22, -1.2, 1.8)
    a[A.off] += clamp((hint[0] - 25) / 28, -0.8, 1.4)
    a[A.vis] += clamp((hint[1] - 20) / 16, -1, 1.8)
    a[A.cro] += clamp((hint[1] - 20) / 18, -0.8, 1.6)
  }
  // Signature attributes stay as given. The others make up the difference.
  const set = new Set()
  for (const k in traits || {}) {
    a[A[k]] = traits[k]
    set.add(A[k])
  }
  const free = weightRows[pos].filter(([i]) => !set.has(i)),
    share = sum(free, (r) => r[1]) || 1
  // Scale until the position-weighted average equals the target ability.
  for (let pass = 0; pass < (set.size ? 14 : 6); pass++) {
    const d = (level - raw(a, pos)) / (set.size ? share : 1)
    for (const [i] of free) a[i] = clamp(a[i] + d, 1, 20)
  }
  return a.map((v) => Math.round(clamp(v, 1, 20) * 10) / 10)
}
export function growthRoom(rng, age, abi) {
  const years = Math.max(0, 25 - age)
  const extra = years * rng.range(0.3, 2.1) + (rng.chance(0.06) ? years * 1.2 : 0)
  return Math.round(clamp(abi + extra, abi, 95) * 10) / 10
}
// Market value grows steeply with ability and falls with age and short contracts.
export function valueOf(p, date) {
  const abi = ability(p),
    age = ageOn(p.born, date)
  const base = 2.1e6 * Math.exp((abi - 66) * 0.168)
  const ageFactor = age <= 20 ? 1.25 : age <= 23 ? 1.3 : age <= 26 ? 1.15 : age <= 28 ? 1 : age <= 30 ? 0.74 : age <= 32 ? 0.45 : age <= 34 ? 0.24 : 0.1
  const room = 1 + clamp((p.pot - abi) * 0.045, 0, 0.9)
  const left = p.con ? (Date.parse(p.con.end) - Date.parse(date)) / 31557600000 : 0
  const contract = left > 3 ? 1.08 : left > 2 ? 1 : left > 1 ? 0.86 : left > 0.5 ? 0.62 : 0.4
  const keeper = p.pos === 'GK' ? 0.62 : 1
  const v = base * ageFactor * room * contract * keeper
  return v > 1e7 ? Math.round(v / 1e6) * 1e6 : v > 1e6 ? Math.round(v / 1e5) * 1e5 : Math.max(1e4, Math.round(v / 1e4) * 1e4)
}
// Weekly wage expectation in pounds.
// "pay" is how a club pays compared with others of its reputation.
export function wageFor(abi, rep = 70, age = 27, pay = 1) {
  const w = pay * 1050 * Math.exp((abi - 52) * 0.146) * (0.62 + rep / 180) * (age < 21 ? 0.55 : age < 23 ? 0.8 : 1)
  return w > 1e5 ? Math.round(w / 5e3) * 5e3 : w > 1e4 ? Math.round(w / 1e3) * 1e3 : Math.max(250, Math.round(w / 50) * 50)
}
// Extra positions can be one name, several joined by a slash, or a list. "alts" is only stored when there is more than one.
export const roles = (alt) => {
  const list = (Array.isArray(alt) ? alt : alt ? String(alt).split('/') : []).filter(Boolean)
  return { ...(list.length ? { alt: list[0] } : {}), ...(list.length > 1 ? { alts: list } : {}) }
}
// "solid" is a second source of chance for real players, so their attributes are the same in every career.
export function newPlayer(rng, { id, club, nat, pos, alt, abi, age, date, name, born, pot, photo, num, short, flags, hint, height, traits, solid = rng }) {
  const [first, last] = namesFor(nat)
  const full = name || rng.pick(first) + ' ' + rng.pick(last)
  const dob =
    born ||
    (() => {
      const y = +date.slice(0, 4) - age - (solid.chance(0.5) ? 1 : 0),
        d = y + '-' + String(solid.int(1, 12)).padStart(2, '0') + '-' + String(solid.int(1, 28)).padStart(2, '0')
      return d
    })()
  const years = ageOn(dob, date),
    a = makeAttributes(solid, pos, abi, { hint, age: years, height, traits })
  return {
    id,
    name: full,
    short: short || full.split(' ').slice(1).join(' ') || full,
    club,
    pos,
    ...roles(alt),
    num: num || null,
    photo: photo || null,
    born: dob,
    nat,
    a,
    ...(height ? { h: height } : {}),
    pot: pot ?? growthRoom(solid, years, abi),
    // Personality on 1-20: ambition, loyalty, professionalism, temperament
    per: [solid.int(5, 18), solid.int(4, 18), solid.int(6, 18), solid.int(4, 18)],
    prone: Math.round(clamp(rng.normal(1, 0.28), 0.5, 1.9) * 100) / 100,
    fit: 100,
    sharp: 60,
    mor: Math.round(rng.range(58, 78)),
    rel: 50,
    inj: null,
    ban: 0,
    st: blank(),
    hist: [],
    ...(flags ? { flags } : {}),
  }
}
// Season line: appearances, starts, goals, assists, clean sheets, yellows, reds, rating total, rated games, minutes
export const blank = () => ({ ap: 0, s: 0, g: 0, as: 0, cs: 0, y: 0, r: 0, rt: 0, rn: 0, m: 0 })
export const stars = (abi, reference) => clamp(Math.round((3 + (abi - reference) / 5) * 2) / 2, 0.5, 5)
// Moves one attribute by a tenth. Position weights decide what matters; a focus group is favoured when set.
export function nudge(p, rng, dir, focus = null, physical = false) {
  const row = physical ? [[A.pac, 3], [A.sta, 3], [A.agi, 2], [A.jum, 1], [A.str, 1]] : weightRows[p.pos]
  const wanted = focus && !physical ? focus : null
  const [i] = rng.weighted(row, ([k, w]) => w * (wanted?.includes(k) ? 3 : 1) * (dir > 0 && p.a[k] >= 19.5 ? 0.1 : 1))
  p.a[i] = Math.round(clamp(p.a[i] + dir * 0.1, 1, 20) * 10) / 10
}
