import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy, simulate, pack, ARS } from './helpers.js'
import { table } from '../core/competitions.js'
import { advance, userFixture, finishUserMatch } from '../core/advance.js'
import { validate, envelope } from '../core/validate.js'

test('the round 12 start keeps all 110 supplied results', () => {
  const x = start({ start: 'now', seed: 'r12' })
  const real = pack.fixtures.filter((f) => f[5])
  assert.equal(real.length, 110)
  for (const [id, r, h, a, , score] of real) {
    const f = x.fixtures.find((y) => y.id === 'eng-1:2026:' + r + ':' + id)
    assert.deepEqual([f.h, f.a, f.s], ['club:pl:' + h, 'club:pl:' + a, score])
  }
  assert.ok(table(x, 'eng-1').every((r) => r.p === 11))
  assert.equal(x.me.club, ARS)
  assert.ok(x.statsFrom)
  assert.ok(Object.values(x.players).every((p) => p.st.ap === 0))
})
test('saving and reloading does not change what happens next', () => {
  const a = until(start({ seed: 'reload' }), '2026-09-10'),
    b = validate(JSON.parse(JSON.stringify(envelope(a))))
  // One copy continues normally. The other is reloaded from text before every step.
  let c = b
  until(a, '2026-10-20')
  while (c.date < '2026-10-20') {
    c = copy(c)
    if (advance(c).stop === 'match') {
      c = copy(c)
      const f = userFixture(c)
      finishUserMatch(c, f, simulate(c, f))
    }
  }
  // Every part of the save has to match, not only the results.
  const x = copy(a)
  c = copy(c)
  for (const key of new Set([...Object.keys(x), ...Object.keys(c)])) assert.ok(JSON.stringify(c[key]) === JSON.stringify(x[key]), key + ' differs after reloading')
})
