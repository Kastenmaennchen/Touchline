import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy, quick } from './helpers.js'
import { financeOf } from '../data/finance.js'
import { FIXTURES } from '../data/fixtures.js'
import { LEAGUES, TOP, CUPS, NATIONAL_CUP } from '../data/leagues.js'
import { wageBill } from '../core/economy.js'
import { full } from '../core/results.js'
import { EURO } from '../core/util.js'
import { validate, envelope } from '../core/validate.js'

const m = (v) => (v * EURO) / 1e6
const w = start({ seed: 'money', club: 'club:esp:rma' })
const top = Object.values(w.clubs).filter((c) => TOP.includes(c.league))
test('every club of the five big leagues opens with its researched finances and facilities', () => {
  assert.equal(top.length, 96)
  for (const c of top) {
    const f = financeOf(c.id)
    assert.ok(f, c.name)
    assert.ok(Math.abs(m(c.tb) - f.spend) < 0.2, c.name + ' transfer budget ' + m(c.tb))
    const wages = m(wageBill(w, c.id) * 52)
    // Loans move part of a wage bill, and very low published figures are raised to a quarter of the income.
    assert.ok(wages > f.wages * 0.8 && wages < Math.max(f.wages * 1.35, m(c.inc) * 0.35), c.name + ' wages ' + wages.toFixed(1) + ', researched ' + f.wages)
    assert.deepEqual(c.fac, f.fac)
    assert.ok(c.bal > c.tb && c.wb > 0, c.name)
  }
  const by = (id) => w.clubs['club:' + id]
  assert.ok(by('esp:rma').inc > by('esp:get').inc * 10 && by('fra:psg').inc > by('fra:ang').inc * 15)
  assert.ok(by('esp:sev').wb * 52 <= wageBill(w, 'club:esp:sev') * 52 * 1.01, 'Sevilla have no room for wages')
})
test('all five leagues follow their real calendars and play full matches', () => {
  for (const k of TOP) {
    const list = w.fixtures.filter((f) => f.c === k)
    assert.equal(list.length, LEAGUES[k].size * (LEAGUES[k].size - 1))
    if (FIXTURES[k]) assert.deepEqual([list[0].d, list[0].h.slice(9).toUpperCase()], [FIXTURES[k][0][3], FIXTURES[k][0][1]])
    assert.ok(full(w, list[0]), LEAGUES[k].name)
  }
  assert.ok(!full(w, w.fixtures.find((f) => f.c === 'eng-3')))
})
test('every big league has a national cup whose winners reach Europe', () => {
  const x = start({ seed: 'cups', club: 'club:ita:nap' })
  x.quickAll = true
  assert.ok(x.me.goals.some((g) => g.k === 'coppa'))
  until(x, '2027-07-03', quick)
  const e = x.history.seasons.at(-1)
  for (const k of TOP) {
    const cup = NATIONAL_CUP[LEAGUES[k].nation],
      id = e.champs[cup]
    assert.ok(id && x.clubs[id].nation === LEAGUES[k].nation, CUPS[cup].name)
    if (x.clubs[id].league && TOP.includes(x.clubs[id].league)) assert.ok(['ucl', 'uel', 'uecl'].some((c) => x.comps[c].teams.includes(id)), CUPS[cup].name + ' winners')
  }
  for (const k of ['shield', 'sesp', 'sita', 'sger', 'sfra']) assert.ok(x.comps[k].alive.length || x.comps[k].rounds.length, k)
  // Money stays within reach of real life after a season.
  for (const c of Object.values(x.clubs).filter((c) => TOP.includes(c.league) && c.id !== x.me.club)) assert.ok(m(c.tb) < Math.max(m(c.inc) * 0.6, (financeOf(c.id)?.spend || 10) * 2 + 15) && c.bal > -c.inc * 0.2, c.name + ' ' + Math.round(m(c.tb)) + ' of ' + Math.round(m(c.inc)))
})
test('careers from before the researched finances keep their money and carry on', () => {
  const old = copy(start({ seed: 'old', club: 'club:pl:43' }))
  for (const c of Object.values(old.clubs)) for (const k of ['tv', 'com', 'tick', 'opx', 'own', 'wr', 'pay', 'inc', 'cr', 'lg', 'euro', 'para']) delete c[k]
  const b = validate(copy(envelope(old))),
    before = [b.clubs[b.me.club].tb, b.clubs[b.me.club].wb]
  b.quickAll = true
  until(b, '2026-08-20', quick)
  assert.ok(b.clubs[b.me.club].inc > 0)
  assert.equal(b.clubs[b.me.club].wb, before[1])
  assert.ok(Number.isFinite(b.clubs[b.me.club].bal))
})
