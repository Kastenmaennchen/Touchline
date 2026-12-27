import test from 'node:test'
import assert from 'node:assert/strict'
import { profiles, opponents, defaults, shapes } from './data.js'
import { advance, fallback, offset, lookup } from './coaching.js'
const initial = { squad: profiles.slice(0, 20), setup: defaults, off: [] }

test('Both squad lists and the six shapes have valid slots', () => {
  assert.equal(profiles.length, 33)
  assert.equal(opponents.length, 28)
  assert.equal(new Set([...profiles, ...opponents].map((p) => p.id)).size, 61)
  assert.equal(Object.keys(shapes).length, 6)
  for (const Formation in shapes) {
    const setup = { ...defaults, Formation }
    assert.equal(shapes[Formation].length, 11)
    shapes[Formation].forEach((_, i) => {
      const { key, roles, duties } = lookup(setup, i)
      for (const role of roles)
        for (const duty of duties) {
          assert.ok(
            offset({ ...setup, roles: { [key]: { role, duty } } }, i).every(
              Number.isFinite,
            ),
          )
        }
    })
  }
})
test('Injury and fatigue controls operate independently', () => {
  const injury = advance(initial, 41, 60, { ...fallback, tired: false })
  assert.deepEqual(injury.updated.off, [profiles[1].id])
  assert.equal(injury.updated.squad[1].short, 'White')
  const tired = advance(initial, 41, 60, { ...fallback, injury: false })
  assert.equal(tired.updated.squad[1].injured, true)
  assert.ok(tired.updated.off.includes(profiles[4].id))
  const manual = advance(initial, 41, 89, {
    ...fallback,
    injury: false,
    tired: false,
  })
  assert.equal(manual.updated.off.length, 0)
})
test('Threshold, shared cap and eligibility apply to fast-forwarded play', () => {
  const delayed = advance(initial, 41, 60, { ...fallback, threshold: 50 })
  assert.equal(delayed.updated.off.length, 1)
  const full = advance(initial, 41, 90, fallback).updated
  assert.equal(full.off.length, 5)
  assert.equal(full.squad.length, 15)
  assert.ok(full.squad.every((p) => !full.off.includes(p.id)))
  assert.equal(full.squad[0].pos, 'GK')
  const limited = advance(
    { ...initial, off: ['a', 'b', 'c', 'd'] },
    41,
    89,
    fallback,
  ).updated
  assert.equal(limited.off.length, 5)
  assert.equal(limited.squad[1].short, 'White')
})
