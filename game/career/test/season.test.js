import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy } from './helpers.js'
import { table, compFixtures, clubFixtures, index } from '../core/competitions.js'
import { validate, envelope } from '../core/validate.js'
import { LEAGUES } from '../data/leagues.js'
import { daysBetween } from '../core/util.js'

const w = until(start(), '2027-06-19')

test('a full Premier League season is complete and consistent', () => {
  const list = compFixtures(w, 'eng-1')
  assert.equal(list.length, 380)
  assert.equal(new Set(list.map((f) => f.id)).size, 380)
  assert.equal(new Set(list.map((f) => f.h + f.a)).size, 380)
  assert.ok(list.every((f) => f.s))
  const t = table(w, 'eng-1'),
    total = (k) => t.reduce((a, r) => a + r[k], 0)
  assert.equal(t.length, 20)
  assert.ok(t.every((r) => r.p === 38 && r.w + r.d + r.l === 38 && r.pts === r.w * 3 + r.d))
  assert.equal(total('gf'), total('ga'))
  assert.equal(total('w'), total('l'))
  assert.equal(total('gd'), 0)
})
test('every division finishes with the right number of matches', () => {
  for (const [key, L] of Object.entries(LEAGUES)) {
    const t = table(w, key)
    assert.equal(t.length, L.size)
    assert.ok(t.every((r) => r.p === (L.size - 1) * 2), L.name)
  }
})
test('cups, European competitions and play-offs all have a winner', () => {
  for (const k of ['fac', 'lcup', 'ucl', 'uel', 'uecl', 'po-eng-2', 'po-eng-3', 'po-eng-4', 'lib', 'acl', 'cafcl', 'ccc', 'ofccl']) assert.ok(w.clubs[w.comps[k].winner], k)
  assert.equal(w.comps.fac.rounds.map((r) => r.ties.length).join(), '40,20,32,16,8,4,2,1')
  for (const k of ['ucl', 'uel']) {
    const league = compFixtures(w, k).filter((f) => f.tie == null)
    assert.equal(league.length, 144)
    const played = {}
    for (const f of league) for (const c of [f.h, f.a]) played[c] = (played[c] || 0) + 1
    assert.ok(Object.values(played).every((n) => n === 8))
  }
})
test('no club plays twice within two days', () => {
  for (const id of w.comps['eng-1'].teams) {
    const list = clubFixtures(w, id).filter((f) => f.c !== 'fri')
    list.forEach((f, i) => i && assert.ok(daysBetween(list[i - 1].d, f.d) >= 2, w.clubs[id].name + ' ' + list[i - 1].d + ' ' + f.d))
  }
})
test('player totals match the goals that were scored', () => {
  const goals = compFixtures(w, 'eng-1').reduce((a, f) => a + f.e.filter((e) => e[0] !== 'r').length, 0)
  assert.equal(goals, compFixtures(w, 'eng-1').reduce((a, f) => a + f.s[0] + f.s[1], 0))
  for (const p of Object.values(w.players)) assert.ok([p.fit, p.sharp, p.mor, p.st.m, p.st.rt].every(Number.isFinite), p.name)
})
test('a finished season survives export and import', () => {
  const text = JSON.stringify(envelope(w)),
    back = validate(JSON.parse(text))
  assert.deepEqual(table(back, 'eng-1'), table(w, 'eng-1'))
  assert.equal(JSON.stringify(back), JSON.stringify(w))
})
test('the next season starts with promoted and relegated clubs', () => {
  const down = table(w, 'eng-1').slice(-3).map((r) => r.id),
    up = [...table(w, 'eng-2').slice(0, 2).map((r) => r.id), w.comps['po-eng-2'].winner]
  const n = until(copy(w), '2027-07-02')
  assert.equal(n.season, 2027)
  for (const id of down) assert.equal(n.clubs[id].league, 'eng-2')
  for (const id of up) assert.equal(n.clubs[id].league, 'eng-1')
  for (const [key, L] of Object.entries(LEAGUES)) assert.equal(n.comps[key].teams.length, L.size)
  for (const k of ['ucl', 'uel', 'uecl']) assert.equal(new Set(n.comps[k].teams).size, 36)
  assert.equal(table(n, 'eng-1').reduce((a, r) => a + r.p, 0), 0)
  assert.equal(n.history.seasons.length, 1)
  assert.equal(index(n).id.size, n.fixtures.length)
})
test('damaged and foreign files are refused', () => {
  assert.throws(() => validate({}), /not a Touchline/)
  assert.throws(() => validate({ app: 'touchline-career', world: { schema: 99 } }), /newer version/)
  const bad = copy(envelope(w))
  bad.world.fixtures.push(bad.world.fixtures[0])
  assert.throws(() => validate(bad), /appears twice/)
  const lost = copy(envelope(w))
  delete lost.world.players
  assert.throws(() => validate(lost), /"players" is missing/)
})
