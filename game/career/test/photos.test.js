import test from 'node:test'
import assert from 'node:assert/strict'
import { closeSync, openSync, readdirSync, readSync, statSync } from 'node:fs'
import { start } from './helpers.js'
import { photoOf, creditOf, PHOTOS } from '../data/photos.js'
import { pool } from '../core/nations.js'

const dir = new URL('../../public/', import.meta.url)
test('every photo belongs to a player, has its picture and names its source', () => {
  const w = start(),
    files = new Set(readdirSync(new URL('players/', dir)).filter((f) => !f.startsWith('.')).map((f) => 'players/' + f)),
    used = new Set()
  assert.equal(files.size, PHOTOS)
  const people = [...Object.values(w.players), ...Object.keys(w.nations).flatMap((id) => pool(w, id))]
  for (const p of people) {
    const f = photoOf(p.id)
    if (!f || used.has(f)) continue
    used.add(f)
    assert.ok(files.has(f), p.name)
    assert.ok(!p.photo, p.name + ' has a supplied photo already')
    assert.ok(!p.flags?.includes('generated'), p.name + ' is invented')
    const c = creditOf(p.id)
    assert.ok(c.by && /^(public domain|cc0|cc by(-sa)? \d)/i.test(c.licence), p.name + ' ' + c.licence)
    assert.match(c.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:\S+$/)
    if (/^cc by/i.test(c.licence)) assert.match(c.terms, /^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\/\d\.\d\/([a-z]+\/)?$/, c.licence)
  }
  assert.ok(used.size > PHOTOS * 0.97, used.size + ' of ' + PHOTOS + ' photos are used')
  const head = Buffer.alloc(12)
  for (const f of files) {
    const h = openSync(new URL(f, dir), 'r')
    readSync(h, head, 0, 12, 0)
    closeSync(h)
    assert.equal(head.toString('latin1', 4, 12), 'ftypavif', f)
    assert.ok(statSync(new URL(f, dir)).size < 14000, f)
  }
})
test('players without a photo have none', () => {
  for (const id of [undefined, null, '', 'g:eng:nor:3', 'y:2027:eng:nor:1', 'r:nobody', 'x:ENG:GK0']) {
    assert.equal(photoOf(id), null)
    assert.equal(creditOf(id), null)
  }
})
