import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, ARS } from './helpers.js'
import { placeBid, agreeTerms } from '../core/market.js'
import { squad } from '../core/world.js'
import { ability } from '../core/players.js'

test('a loan ends on 30 June and the player returns', () => {
  const w = start()
  w.clubs[ARS].wb *= 1.5
  const p = Object.values(w.players).find((q) => q.club && w.clubs[q.club].league === 'eng-1' && q.club !== ARS && ability(q) < 70 && !q.loan && q.pos !== 'GK'),
    home = p.club
  p.listed = true
  placeBid(w, p.id, { type: 'loan', split: 1 })
  until(w, '2026-07-03')
  const b = w.market.bids.find((x) => x.p === p.id)
  assert.equal(b.stage, 'terms')
  assert.ok(agreeTerms(w, b.id, { role: 3 }).ok)
  assert.ok(squad(w, ARS).some((q) => q.id === p.id))
  assert.equal(p.club, home)
  until(w, '2027-07-02')
  const after = w.players[p.id]
  assert.ok(!after || !after.loan)
  assert.ok(!squad(w, ARS).some((q) => q.id === p.id) || after.club === ARS)
})

