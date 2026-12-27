import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy, simulate, toMatch } from './helpers.js'
import { advance, userFixture, finishUserMatch } from '../core/advance.js'
import { mySquad } from '../core/world.js'
import { apply, acceptJob, leaveClub, objectiveState } from '../core/board.js'
import { takeNation, leaveNation, natVacancies, applyNation, person } from '../core/nations.js'
import { validate, envelope } from '../core/validate.js'

const base = start()
const fresh = () => copy(base)
test('a manager can leave, apply for a vacancy and start at a new club', () => {
  const w = until(fresh(), '2026-10-20'),
    id = w.comps['eng-2'].teams[5]
  leaveClub(w, 'Resigned')
  assert.equal(w.me.club, null)
  until(w, '2026-11-10')
  assert.equal(w.date, '2026-11-10', 'the calendar runs without a club')
  w.clubs[id].coach = null
  w.jobs = [{ club: id, d: w.date, open: true }]
  assert.ok(apply(w, id).ok)
  assert.ok(acceptJob(w, id).ok)
  assert.equal(w.me.club, id)
  assert.equal(w.tactic.xi.filter(Boolean).length, 11)
  assert.ok(w.me.goals.length)
  assert.ok(objectiveState(w, w.me.goals[0]))
  const f = toMatch(w, 'eng-2')
  assert.ok(f.h === id || f.a === id)
  finishUserMatch(w, f, simulate(w, f))
  assert.ok(validate(envelope(w)))
  assert.ok(w.me.jobs.some((j) => j.why === 'Resigned'))
})

test('a national team can be managed alongside a club', () => {
  const w = fresh()
  takeNation(w, 'nat:ENG')
  assert.equal(w.natSquad.length, 25)
  assert.equal(w.natTactic.xi.length, 11)
  assert.ok(w.natSquad.every((id) => person(w, id)?.nat === 'ENG'))
  let played = 0
  for (let i = 0; i < 260 && played < 4; i++) {
    const r = advance(w)
    if (r.stop !== 'match') continue
    const f = userFixture(w)
    if (f.h === 'nat:ENG' || f.a === 'nat:ENG') {
      const club = mySquad(w).filter((p) => p.away)
      assert.ok(w.natSquad.some((id) => w.players[id]?.away === 'ENG'))
      assert.ok(club.length < mySquad(w).length)
      played++
    }
    finishUserMatch(w, f, simulate(w, f))
  }
  assert.equal(played, 4)
  assert.ok(validate(envelope(w)))
  const v = natVacancies(w)
  assert.ok(v.length)
  applyNation(w, { ...v[0], chance: 100 })
  assert.equal(w.me.nation, v[0].id)
  leaveNation(w, 'Resigned')
  assert.equal(w.me.nation, null)
  until(w, w.date.slice(0, 8) + '28')
})
