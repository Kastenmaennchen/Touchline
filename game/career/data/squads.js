import world from './world.js'
// Real squads read from Wikipedia by tools/squads. Rows are compact arrays, see build.mjs for the order.
const F = { id: 0, name: 1, short: 2, club: 3, pos: 4, alt: 5, num: 6, born: 7, nat: 8, abi: 9, pot: 10, h: 11, caps: 12, goals: 13, hint: 14, plays: 15, more: 16 }
function read(r) {
  const g = (k) => r[F[k]] || null,
    club = r[F.club] >= 0 ? world.clubs[r[F.club]] : null
  return {
    id: 'r:' + r[0],
    name: r[1],
    short: g('short') || r[1],
    club,
    // Where he plays this season. Different from "club" while he is on loan.
    plays: g('plays') ? world.clubs[r[F.plays] - 1] : club,
    pos: r[F.pos],
    alt: g('alt'),
    num: g('num'),
    born: g('born'),
    nat: r[F.nat],
    abi: r[F.abi],
    pot: g('pot') || undefined,
    height: g('h') || 0,
    caps: [r[F.caps] || 0, r[F.goals] || 0],
    hint: g('hint') ? [g('hint'), 20] : undefined,
    more: g('more'),
  }
}
const byClub = new Map()
for (const r of world.players) {
  const p = read(r)
  byClub.has(p.plays) ? byClub.get(p.plays).push(p) : byClub.set(p.plays, [p])
}
const byNation = Object.fromEntries(Object.entries(world.nations).map(([code, rows]) => [code, rows.map(read)]))
export const VERSION = world.version
export const SNAPSHOT = world.snapshot
export const squadRows = (id) => byClub.get(id) || []
export const nationRows = (code) => byNation[code] || []
export const managerOf = (id) => world.managers[id] || null
export const coachOf = (code) => world.bosses[code] || null
export const groundOf = (id) => world.grounds[id] || null
// Corrections and additions for players in the supplied Premier League pack
export const packLoan = (id) => world.loans[id] || null
export const packTraits = (id) => world.traits[id] || null
export const packNation = (id) => world.natFix[id] || null
export const packCaps = (id) => world.caps[id] || null
export const packRoles = (id) => world.roles[id] || null
// All positions of a real player by save id, main one first. Null for invented players.
const byId = new Map([...world.players, ...Object.values(world.nations).flat()].map((r) => [r[0], r]))
export const ROLES = 1
export function knownRoles(id, pos) {
  if (id.startsWith('player:')) return packRoles(id) ? [pos, ...packRoles(id).split('/')] : null
  const r = byId.get(id.startsWith('x:') ? id.split(':')[2] : id.startsWith('r:') ? id.slice(2) : '')
  return r ? [r[F.pos], ...(r[F.alt] ? r[F.alt].split('/') : [])] : null
}
