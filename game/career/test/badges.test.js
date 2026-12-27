import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { start } from './helpers.js'
import { badgeOf, CREDITS } from '../data/badges.js'

const dir = new URL('../../public/badges/', import.meta.url)
test('every badge belongs to a club in the game and has its file', () => {
  const w = start(),
    files = readdirSync(dir).filter((f) => !f.startsWith('.')),
    used = new Set()
  for (const c of Object.values(w.clubs)) {
    const b = badgeOf(c.id)
    if (!b) continue
    assert.ok(!c.crest, c.name + ' already has a supplied crest')
    assert.ok(existsSync(new URL(b[0], dir)), c.name)
    const head = readFileSync(new URL(b[0], dir)).subarray(0, 3).toString('hex')
    assert.ok(head === '89504e' || head === 'ffd8ff', c.name + ' is not an image')
    used.add(b[0])
  }
  assert.ok(used.size > 100)
  assert.deepEqual(files.filter((f) => !used.has(f)), [])
  assert.equal(badgeOf(undefined), null)
  assert.equal(badgeOf('nat:ENG'), null)
})
test('licences that ask for credit are named with author, terms and source', () => {
  assert.ok(CREDITS.length > 0)
  for (const [club, by, licence, terms, page] of CREDITS) {
    assert.ok(club && by && /^CC BY/.test(licence), club)
    assert.match(terms, /^https?:\/\/creativecommons\.org\//)
    assert.match(page, /^https:\/\/commons\.wikimedia\.org\//)
  }
})
