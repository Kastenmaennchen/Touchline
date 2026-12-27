import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy } from './helpers.js'
import { acceptJob } from '../core/board.js'
import { envelope, validate } from '../core/validate.js'
import { squad } from '../core/world.js'

// Compact results keep these season changes quick. The full engine is covered by season.test.js.
const finish = (club, league) => {
  const w = start({ club })
  w.quickAll = true
  // A patient board: a poor run of results must not cost the manager his job before the relegation this is about.
  for (const month of ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']) {
    until(w, month + '-01')
    w.me.board = 90
  }
  until(w, '2027-05-20')
  assert.equal(w.me.club, club)
  w.me.board = 90
  w.comps[league].deduct[club] = 200
  return until(w, '2027-07-03')
}

test('a manager whose club leaves the simulated leagues can carry on elsewhere', () => {
  for (const [club, league] of [['club:eng:acc', 'eng-4'], ['club:ger:tsg', 'ger-1']]) {
    const w = finish(club, league)
    assert.equal(w.season, 2027)
    assert.equal(w.clubs[club].league, null)
    assert.equal(w.me.club, null)
    assert.ok(w.inbox.some((m) => /leave the playable leagues/.test(m.title)))
    const offers = w.jobs.filter((j) => j.open)
    assert.equal(offers.length, 2)
    assert.ok(validate(envelope(copy(w))))
    assert.ok(acceptJob(w, offers[0].club).ok)
    assert.equal(w.me.club, offers[0].club)
    assert.ok(w.me.goals.length)
    until(w, '2027-07-20')
  }
})
test('the Community Shield and the Super Cup open the next season', () => {
  const w = start()
  w.quickAll = true
  until(w, '2027-06-19')
  const { ucl, uel, fac } = w.comps,
    pair = [ucl.winner, uel.winner]
  assert.ok(fac.winner)
  until(w, '2027-08-28')
  const cup = w.comps.usc
  assert.deepEqual([cup.rounds[0].ties[0].h, cup.rounds[0].ties[0].a].sort(), [...pair].sort())
  assert.ok(pair.includes(cup.winner))
  assert.ok(w.clubs[w.comps.shield.winner])
  // Every computer club brings through young players, and none is left short.
  for (const id of w.comps['eng-3'].teams) assert.ok(squad(w, id).length >= 18, w.clubs[id].name)
})
