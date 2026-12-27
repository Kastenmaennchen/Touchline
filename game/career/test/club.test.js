import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy, ARS } from './helpers.js'
import { placeBid, reviseBid, agreeTerms, asking, demands, interest, renew, respondOffer, seen, assign, windowOf, knowledge } from '../core/market.js'
import { squad, mySquad } from '../core/world.js'
import { wageBill } from '../core/economy.js'
import { ability } from '../core/players.js'
import { chat, candidatesFor, hire, staffLevel } from '../core/people.js'
import { request } from '../core/board.js'

const days = (w, n) => {
  for (let i = 0; i < n; i++) until(w, new Date(Date.parse(w.date) + 864e5).toISOString().slice(0, 10))
}
const base = start()
const fresh = () => copy(base)
const target = (w) => {
  const c = w.clubs[ARS]
  return Object.values(w.players).filter((p) => p.club && p.club !== ARS && !p.loan && asking(w, p) < c.tb * 0.5 && interest(w, p, ARS) > 55 && demands(w, p, ARS).w < c.wb * 0.03).sort((a, b) => ability(b) - ability(a))[0]
}

test('a full-price bid is accepted, terms are agreed and both clubs are settled', () => {
  const w = fresh(),
    p = target(w),
    from = p.club,
    fee = Math.min(w.clubs[ARS].tb, asking(w, p) * 1.2)
  const before = [w.clubs[ARS].tb, squad(w, ARS).length]
  assert.ok(placeBid(w, p.id, { fee }).ok)
  assert.equal(placeBid(w, p.id, { fee }).ok, false, 'a second bid is refused')
  assert.equal(w.players[p.id].club, from, 'nothing moves before terms are agreed')
  days(w, 2)
  const b = w.market.bids.find((x) => x.p === p.id)
  assert.equal(b.stage, 'terms')
  w.clubs[ARS].wb = Math.max(w.clubs[ARS].wb, wageBill(w, ARS) * 1.2)
  const d = demands(w, w.players[p.id], ARS)
  assert.equal(agreeTerms(w, b.id, { wage: Math.round(d.w * 0.6), years: d.years, role: d.role }).ok, false, 'a poor wage is refused')
  const r = agreeTerms(w, b.id, { wage: d.w, years: d.years, role: d.role })
  assert.ok(r.ok, r.text)
  assert.equal(w.players[p.id].club, ARS)
  assert.equal(squad(w, ARS).length, before[1] + 1)
  assert.ok(Math.abs(before[0] - fee - w.clubs[ARS].tb) < 2)
  assert.ok(!squad(w, from).some((q) => q.id === p.id))
  assert.equal(new Set(squad(w, ARS).map((q) => q.num)).size, squad(w, ARS).length, 'shirt numbers stay unique')
  assert.equal(agreeTerms(w, b.id, { wage: d.w, years: d.years, role: d.role }).ok, false, 'a finished deal cannot be repeated')
})

test('low bids are countered or rejected, and budgets and windows are enforced', () => {
  const w = fresh(),
    p = target(w),
    ask = asking(w, p)
  assert.equal(placeBid(w, p.id, { fee: w.clubs[ARS].tb + 1 }).ok, false)
  placeBid(w, p.id, { fee: Math.round(ask * 0.85) })
  days(w, 2)
  const b = w.market.bids[0]
  assert.equal(b.stage, 'counter')
  assert.ok(b.ask >= ask)
  w.clubs[ARS].tb = Math.max(w.clubs[ARS].tb, b.ask)
  assert.ok(reviseBid(w, b.id, b.ask).ok)
  days(w, 2)
  assert.equal(b.stage, 'terms')
  w.clubs[ARS].tb = 0
  assert.equal(agreeTerms(w, b.id, { wage: 1e6, years: 4, role: 0 }).ok, false, 'the money must still be there')
  const low = Object.values(w.players).find((q) => q.club && q.club !== ARS && asking(w, q) > 2e7)
  w.clubs[ARS].tb = 1e9
  placeBid(w, low.id, { fee: 1e6 })
  days(w, 2)
  assert.equal(w.market.bids.find((x) => x.p === low.id).stage, 'rejected')
  w.date = '2026-10-10'
  assert.equal(windowOf(w.date), null)
  assert.match(placeBid(w, target(w)?.id ?? low.id, { fee: 1 }).text, /window is closed|budget/)
})

test('contract renewals follow demands and never exceed the wage budget', () => {
  const w = fresh()
  w.clubs[ARS].wb *= 1.4
  const p = mySquad(w).find((q) => ability(q) < 84 && q.mor > 60)
  p.per[0] = 8
  const d = demands(w, p, ARS)
  assert.equal(renew(w, p.id, { wage: Math.round(d.w * 0.7), years: d.years, role: d.role }).ok, false)
  assert.ok(renew(w, p.id, { wage: d.w, years: d.years, role: d.role }).ok)
  assert.equal(p.con.w, d.w)
  assert.ok(p.con.end > '2027-06-30' || d.years === 1)
  assert.equal(renew(w, p.id, { wage: 1e8, years: 4, role: 0 }).ok, false)
})

test('selling a player posts the money once', () => {
  const w = fresh(),
    p = mySquad(w).find((q) => !q.loan && q.pos !== 'GK'),
    to = 'club:pl:' + (ARS.endsWith(':1') ? 2 : 1),
    bal = w.clubs[ARS].bal
  const item = { act: { k: 'offer', p: p.id, club: to, amount: 12e6, type: 'buy', max: 13e6 } }
  assert.ok(respondOffer(w, item, 'accept').ok)
  assert.equal(p.club, to)
  assert.equal(w.clubs[ARS].bal, bal + 12e6)
  assert.ok(!w.tactic.xi.includes(p.id) && !w.tactic.bench.includes(p.id))
  assert.equal(respondOffer(w, item, 'accept').ok, false)
  assert.equal(w.clubs[ARS].bal, bal + 12e6)
})

test('scouting narrows what the user knows', () => {
  const w = fresh(),
    p = Object.values(w.players).find((q) => q.club && w.clubs[q.club].league === 'ita-1' && ability(q) > 72)
  const a = seen(w, p),
    k = knowledge(w, p)
  assert.ok(assign(w, { p: p.id }).ok)
  assert.equal(assign(w, { p: p.id }).ok, false)
  assert.ok(assign(w, { region: 'Spain', pos: 'ST', age: 25 }).ok)
  const known = w.market.short.length
  days(w, 32)
  const b = seen(w, w.players[p.id])
  assert.ok(knowledge(w, w.players[p.id]) > k)
  // Current ability is always exact. Scouting narrows the estimate of his potential.
  assert.equal(a.mid, Math.round(ability(p)))
  assert.ok(b.pot[1] - b.pot[0] < a.pot[1] - a.pot[0])
  assert.ok(w.market.short.length > known)
  assert.equal(w.scout.tasks.length, 0)
})

test('staff, conversations and board requests change the club', () => {
  const w = fresh(),
    best = candidatesFor(w, 'attack').sort((a, b) => b.rating - a.rating)[0]
  hire(w, 'attack', best)
  assert.equal(staffLevel(w, 'attack'), best.rating)
  const p = mySquad(w)[0]
  p.form = [7.4, 7.6]
  p.mor = 60
  assert.ok(chat(w, p.id, 'praise').ok)
  assert.ok(p.mor > 60)
  assert.equal(chat(w, p.id, 'praise').ok, false, 'one talk a fortnight')
  w.me.board = 90
  w.clubs[ARS].bal = 4e8
  const level = w.clubs[ARS].fac.train
  if (level < 20) {
    assert.ok(request(w, 'train').ok)
    assert.equal(request(w, 'train').ok, false)
    days(w, 122)
    assert.equal(w.clubs[ARS].fac.train, level + 1)
  }
})

