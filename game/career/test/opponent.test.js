import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, until, copy } from './helpers.js'
import { advance, userFixture, finishUserMatch } from '../core/advance.js'
import { createMatch, play } from '../core/match.js'
import { matchInput, quick } from '../core/results.js'
import { available } from '../core/tactics.js'
import { squad } from '../core/world.js'
import { assistantPlan, planMatch, usePlan } from '../core/assistant.js'
import { scoutReport, ensureScout } from '../core/opponent.js'
import { envelope, validate } from '../core/validate.js'
import { addDays } from '../core/util.js'
import { settings, shapes, mentalities } from '../../data.js'
import { formations } from '../../coaching.js'
import { MOVEMENT } from '../core/freedom.js'
import { DEFENDING } from '../core/marking.js'
import { A } from '../core/players.js'

const mine = (w) => w.fixtures.filter((f) => f.s && [f.h, f.a].some((x) => x === w.me.club || x === w.me.nation))
test('a report on every opponent arrives the day before the match, once', () => {
  const w = start({ seed: 'scout', nation: 'nat:ENG' })
  w.quickAll = true
  until(w, '2026-11-20', quick)
  const reports = w.inbox.filter((m) => m.rep),
    games = mine(w).filter((f) => f.d > '2026-07-02')
  assert.ok(games.length > 20)
  for (const f of games) {
    const found = reports.filter((m) => m.rep.f === f.id)
    assert.equal(found.length, 1, f.id + ' has ' + found.length + ' reports')
    assert.equal(found[0].d, addDays(f.d, -1), f.id)
    assert.ok(found[0].urgent && found[0].from && found[0].text.length > 40)
  }
  assert.ok(reports.some((m) => m.rep.me === 'nat:ENG') && reports.some((m) => m.rep.me === w.me.club))
  assert.ok(validate(envelope(copy(w))))
})
test('reports are true: every finding names a player with the numbers it gives', () => {
  const w = start({ seed: 'scout2' })
  let n = 0
  for (const f of w.fixtures.filter((f) => f.c === 'eng-1' && (f.h === w.me.club || f.a === w.me.club))) {
    const r = scoutReport(w, f, w.me.club)
    assert.ok(r.up.length + r.down.length >= 2, f.id)
    assert.equal(r.xi.length, 11)
    for (const x of [...r.up, ...r.down]) {
      assert.ok(x.tip && !/undefined|NaN/.test(x.text), x.text)
      if (!x.p) continue
      const p = w.players[x.p],
        numbers = [...x.text.matchAll(/ (\d+)(?=[ .,])/g)].map((m) => +m[1])
      assert.ok(p.club === r.id || p.loan?.to === r.id)
      if (['pace', 'cover'].includes(x.k)) assert.ok(numbers.includes(Math.round(p.a[A.pac])), x.text)
      n++
    }
  }
  assert.ok(n > 60)
})
test('the scout finds a real weakness, and a better scout reports more', () => {
  const w = start({ seed: 'scout3' }),
    f = toMatch(w),
    id = f.h === w.me.club ? f.a : f.h
  const slow = copy(w)
  for (const p of squad(slow, id)) if (['CB', 'LB', 'RB'].includes(p.pos)) p.a[A.pac] = 8
  slow.plRev = (slow.plRev || 0) + 1
  const r = scoutReport(slow, f, w.me.club)
  assert.equal(r.down[0].k, 'cover')
  assert.equal(planMatch({ w: slow, players: squad(slow, w.me.club).filter((p) => available(p, f.c)), setup: slow.tactic.setup, fams: slow.tactic.fam, report: r, why: () => '' }).setup.Passing, 'More direct')
  const count = (rating) => {
    w.staff.opposition.rating = rating
    const x = scoutReport(w, f, w.me.club)
    return Math.max(x.up.length, x.down.length)
  }
  assert.ok(count(18) > count(4) && count(4) <= 2)
  // Careers from before the job existed get a scout.
  delete w.staff.opposition
  assert.ok(ensureScout(w) && w.staff.opposition.rating > 2 && !ensureScout(w))
})
test('the assistant only proposes real options, available players and reasons', () => {
  const w = start({ seed: 'plan', nation: 'nat:ENG' }),
    lists = { ...settings, ...formations, Movement: MOVEMENT, Defending: DEFENDING, Mentality: mentalities, Formation: Object.keys(shapes) }
  const f = toMatch(w),
    hurt = squad(w, w.me.club).find((p) => p.id === w.tactic.xi[9])
  hurt.inj = { t: 'Test', until: '2027-01-01' }
  for (const [national, g] of [[false, f], [true, w.fixtures.find((x) => !x.s && (x.h === w.me.nation || x.a === w.me.nation))], [false, null]]) {
    const r = assistantPlan(w, { national, f: g })
    for (const x of r.reasons) assert.ok(lists[x.key].includes(x.value) && x.text.length > 10, x.key + ' ' + x.value)
    assert.equal(new Set(r.reasons.map((x) => x.key)).size, 11)
    assert.equal(new Set(r.xi.map((p) => p.id)).size, 11)
    assert.ok(!r.xi.includes(hurt) && !r.bench.some((p) => r.xi.includes(p)))
    assert.ok(r.liked >= 8)
    const before = copy(national ? w.natTactic : w.tactic)
    usePlan(w, r, national)
    const T = national ? w.natTactic : w.tactic
    assert.deepEqual([T.setup.set, T.rules], [before.setup.set, before.rules])
    assert.ok(play(createMatch(matchInput(w, f))).over)
  }
})
test('he saves energy with a tired team and reacts to the score', () => {
  const w = start({ seed: 'tired' }),
    f = toMatch(w),
    list = squad(w, w.me.club)
  for (const p of list) p.fit = 66
  const r = assistantPlan(w, { f })
  assert.equal(r.setup.Tempo, 'Lower')
  assert.notEqual(r.setup.Pressing, 'More often')
  const xi = r.xi,
    ask = (diff, min) => mentalities.indexOf(planMatch({ w, players: xi, xi, setup: r.setup, formation: r.F, fams: { [r.F]: 0.9 }, report: r.report, state: { diff, min }, why: () => '' }).setup.Mentality)
  assert.ok(ask(-1, 80) > ask(0, 80) && ask(0, 80) > ask(1, 80) && ask(-1, 20) === ask(1, 20))
})
test('his plan is better than the standard tactics', () => {
  for (const club of ['club:pl:3', 'club:pl:88']) {
    const w = start({ seed: 'worth', club }),
      T = JSON.stringify(w.tactic)
    let plan = 0,
      plain = 0
    for (const f of w.fixtures.filter((x) => x.c === 'eng-1' && (x.h === club || x.a === club))) {
      const s = f.h === club ? 0 : 1,
        run = (input) => [0, 1, 2].reduce((sum, k) => ((m) => sum + m.teams[s].st[3] - m.teams[1 - s].st[3])(play(createMatch({ ...copy(input), key: f.id + k }))), 0)
      w.tactic = JSON.parse(T)
      plain += run(matchInput(w, f))
      usePlan(w, assistantPlan(w, { f }))
      plan += run(matchInput(w, f))
    }
    assert.ok(plan > plain + 5, club + ': ' + [plan, plain])
  }
})
test('a career continues the same after a reload on the day of a report', () => {
  const a = start({ seed: 'same' })
  a.quickAll = true
  while (advance(a).stop !== 'mail' || !a.inbox[0].rep) if (userFixture(a)) finishUserMatch(a, userFixture(a), quick(a, userFixture(a)))
  const b = copy(a)
  for (const w of [a, b]) until(w, addDays(w.date, 6), quick)
  assert.equal(JSON.stringify(a.inbox), JSON.stringify(b.inbox))
  assert.equal(JSON.stringify(a.fixtures.filter((f) => f.s)), JSON.stringify(b.fixtures.filter((f) => f.s)))
})
