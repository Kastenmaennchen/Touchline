import { squadRows, managerOf, knownRoles, VERSION, ROLES } from '../data/squads.js'
import { roles } from './players.js'
import { realSquad, squad, owned, touchPlayers } from './world.js'
import { select } from './nations.js'
import { sum } from './util.js'

const invented = (p) => p.flags?.includes('generated') && !p.youth
// Careers started before real squads existed can take them over during their first season.
export const canUpgrade = (w) => w.data.world !== VERSION && w.season === 2026 && Object.values(w.players).some(invented)
// Replaces the generated players of every other club. The user's own squad, results and tables stay as they are.
export function useRealSquads(w) {
  if (!canUpgrade(w)) return { ok: false, text: 'Real squads can only be added during the first season of a career.' }
  const busy = new Set(w.market.bids.filter((b) => ['club', 'counter', 'terms'].includes(b.stage)).map((b) => b.p))
  let clubs = 0
  for (const c of Object.values(w.clubs)) {
    if (c.group === 'nation' || c.id === w.me.club || !squadRows(c.id).length) continue
    for (const p of owned(w, c.id)) if (invented(p) && p.loan?.to !== w.me.club && !busy.has(p.id)) delete w.players[p.id]
    touchPlayers(w)
    if (!realSquad(w, c.id, w.me.club)) continue
    touchPlayers(w)
    clubs++
    if (managerOf(c.id) && c.coach && !c.coach.user && c.coach.since === '2026-07-01') Object.assign(c.coach, { name: managerOf(c.id), real: 1 })
    c.wb = Math.round((sum(owned(w, c.id), (p) => p.con.w) * 1.12) / 1e4) * 1e4
  }
  const here = (id) => w.players[id]
  w.market.short = w.market.short.filter(here)
  w.market.listed = w.market.listed.filter(here)
  w.market.bids = w.market.bids.filter((b) => here(b.p))
  w.scout.tasks = w.scout.tasks.filter((t) => !t.p || here(t.p))
  for (const id in w.scout.know) if (!here(id)) delete w.scout.know[id]
  for (const [id, n] of Object.entries(w.nations)) {
    if (id === w.me.nation) continue
    delete n.extra
    if (n.sq) n.sq = n.sq.filter(here)
  }
  for (const p of Object.values(w.players)) if (p.away && !w.nations['nat:' + p.away]?.sq?.includes(p.id)) delete p.away
  if (w.me.nation && !w.nations[w.me.nation].sq) {
    delete w.nations[w.me.nation].extra
    w.natSquad = select(w, w.me.nation).map((p) => p.id)
  }
  w.data.world = VERSION
  touchPlayers(w)
  return { ok: true, clubs, text: 'Real squads added for ' + clubs + ' clubs.' }
}
// Careers from before players could know several positions learn the real ones when they are opened.
// Nothing else about the player changes, and nobody loses a position he already had.
export function learnRoles(w) {
  if (w.data.roles === ROLES) return 0
  let n = 0
  const people = [...Object.values(w.players), ...Object.values(w.nations).flatMap((x) => x.extra || [])]
  for (const p of people) {
    const known = knownRoles(p.id, p.pos)
    if (!known) continue
    const next = [...new Set([...(p.alts || (p.alt ? [p.alt] : [])), ...known])].filter((x) => x !== p.pos && (x === 'GK') === (p.pos === 'GK')).slice(0, 4)
    if (!next.length) continue
    delete p.alts
    Object.assign(p, roles(next))
    n++
  }
  w.data.roles = ROLES
  touchPlayers(w)
  return n
}
export { squad }
