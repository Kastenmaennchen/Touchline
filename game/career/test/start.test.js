import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy, pack, ARS } from './helpers.js'
import { matchdays } from '../core/advance.js'
import { table } from '../core/competitions.js'
import { validate, envelope } from '../core/validate.js'
import { LEAGUES } from '../data/leagues.js'
import { squad } from '../core/world.js'

// Everything before the first day has been played, and nothing after it.
function clean(w) {
  assert.deepEqual(w.fixtures.filter((f) => f.d < w.date && !f.s).map((f) => f.id), [])
  assert.deepEqual(w.fixtures.filter((f) => f.d >= w.date && f.s).map((f) => f.id), [])
  assert.equal(w.quiet, undefined)
}
const goals = (w, key) => w.fixtures.filter((f) => f.c === key && f.s).reduce((n, f) => n + f.s[0] + f.s[1], 0)

test('every league offers all its matchdays in order', () => {
  for (const [key, L] of Object.entries(LEAGUES)) {
    const days = matchdays(pack, key)
    assert.equal(days.length, 2 * (L.size - 1), L.name)
    days.forEach((d, i) => {
      assert.equal(d.r, i + 1)
      assert.ok(d.start <= d.first && d.first <= d.last, L.name + ' ' + d.r)
      if (i) assert.ok(d.start > days[i - 1].last && d.start > days[i - 1].start, L.name + ' ' + d.r)
    })
  }
})
test('a career can begin at a matchday, with the season so far simulated', () => {
  const from = { c: 'eng-1', r: 12 },
    w = start({ from, seed: 'md12' })
  assert.equal(w.date, matchdays(pack, 'eng-1')[11].start)
  clean(w)
  const t = table(w, 'eng-1')
  // Cup ties can move a match, so a club may have one in hand.
  assert.ok(t.every((r) => r.p >= 10 && r.p <= 12) && t.filter((r) => r.p === 11).length >= 14)
  assert.equal(w.me.club, ARS)
  assert.deepEqual(w.from, from)
  // Every goal of the simulated season belongs to a player. Loan players score for the club they play at.
  const at = (p) => w.clubs[p.loan ? p.loan.to : p.club],
    g = Object.values(w.players).reduce((n, p) => n + (at(p)?.league === 'eng-1' ? p.lg?.g || 0 : 0), 0)
  assert.ok(Math.abs(g - goals(w, 'eng-1')) <= goals(w, 'eng-1') * 0.05, g + ' of ' + goals(w, 'eng-1'))
  assert.ok(goals(w, 'eng-1') / w.fixtures.filter((f) => f.c === 'eng-1' && f.s).length > 2.2)
  // Nobody has changed clubs, and the inbox holds only the new manager's mail.
  const fresh = start({ seed: 'md12' })
  assert.deepEqual(squad(w, ARS).map((p) => p.id).sort(), squad(fresh, ARS).map((p) => p.id).sort())
  assert.ok(w.inbox.length <= 4)
  // The same choice gives the same season, and a saved copy carries on identically.
  const b = validate(copy(envelope(w)))
  until(w, '2026-12-20')
  until(b, '2026-12-20')
  assert.deepEqual(copy(table(b, 'eng-1')), copy(table(w, 'eng-1')))
})
test('a late start allows for what the manager inherits', () => {
  const w = start({ from: { c: 'eng-2', r: 44 }, club: 'club:eng:nor', seed: 'late' })
  clean(w)
  const t = table(w, 'eng-2'),
    pos = t.findIndex((r) => r.id === 'club:eng:nor') + 1,
    goal = w.me.goals[0]
  assert.ok(goal.k === 'league' && goal.pos >= pos - 2, 'goal ' + goal.pos + ', position ' + pos)
  assert.ok(w.inbox.some((m) => m.k === 'youth'), 'the academy intake of 15 March is there')
  until(w, '2027-07-05')
  assert.equal(w.season, 2027)
  assert.equal(w.history.seasons.length, 1)
})
test('foreign clubs and countries can start during the season too', () => {
  const g = start({ from: { c: 'ger-1', r: 20 }, club: 'club:ger:fcb', seed: 'ger' })
  clean(g)
  // Clubs that are a match short still have it on the calendar.
  for (const r of table(g, 'ger-1')) assert.equal(r.p + g.fixtures.filter((f) => f.c === 'ger-1' && f.r < 20 && !f.s && [f.h, f.a].includes(r.id)).length, 19)
  const n = start({ from: { c: 'eng-1', r: 33 }, club: null, nation: 'nat:SCO', seed: 'sco' })
  clean(n)
  assert.equal(n.me.nation, 'nat:SCO')
  assert.ok(n.natTactic)
  until(n, '2027-06-10')
})
