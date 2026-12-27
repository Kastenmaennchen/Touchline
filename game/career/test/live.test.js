import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { Live, ahead, talkGiven } from '../core/live.js'
import { analyse, commentary } from '../core/analyst.js'
import { nextFrame } from '../core/viewer.js'
import { matchInput } from '../core/results.js'
import { finishUserMatch } from '../core/advance.js'
import { table } from '../core/competitions.js'

const w = start(),
  f = toMatch(w),
  input = matchInput(w, f)
const names = Object.fromEntries([...input.home.xi, ...input.home.bench, ...input.away.xi, ...input.away.bench].map((p) => [p.id, p.name])),
  clubs = [w.clubs[f.h].name, w.clubs[f.a].name]
const watch = (live, detail) => {
  const seen = []
  let resumed = true,
    guard = 0
  while (!live.over && guard++ < 5000) {
    const step = nextFrame(live, detail, resumed)
    resumed = false
    if (!step) {
      resumed = true
      continue
    }
    assert.ok(step.to > live.at)
    assert.ok(step.dur > 0)
    live.at = step.to
    seen.push(step)
  }
  return seen
}

test('every viewing speed shows the same match and reaches full-time', () => {
  const ref = new Live(copy(input))
  const steps = {}
  for (const d of ['Key moments', 'Extended', 'Full match']) {
    const live = new Live(copy(input))
    steps[d] = watch(live, d)
    assert.ok(live.over)
    assert.deepEqual(live.report, ref.report)
  }
  assert.ok(steps['Key moments'].length < steps.Extended.length && steps.Extended.length < steps['Full match'].length)
  assert.equal(steps['Full match'].length, ref.beats.length - 1)
})

test('key moments never hides a goal', () => {
  const live = new Live(copy(input))
  let resumed = true
  while (!live.over) {
    const step = nextFrame(live, 'Key moments', resumed)
    resumed = !step
    if (!step) continue
    if (step.skip) for (let k = live.at + 1; k <= step.to; k++) assert.notEqual(live.beats[k].o, 'goal')
    live.at = step.to
  }
})

test('orders change only the future, and a saved match resumes identically', () => {
  const live = new Live(copy(input))
  live.at = 300
  const past = copy(live.beats.slice(0, 301))
  live.order({ k: 'team', side: 0, setup: { ...live.snap.setup[0], Mentality: 'Very Attacking', Tempo: 'Higher' } })
  assert.deepEqual(copy(live.beats.slice(0, 301)), past)
  const saved = copy(live.save()),
    again = new Live(saved.input, saved.log, saved.at)
  assert.deepEqual(again.report, live.report)
  assert.equal(again.at, 300)
})

test('orders given while the match is paused survive a reload', () => {
  const live = new Live(copy(input))
  live.at = live.snaps.findIndex((s) => s.pause)
  // The small record is written when half-time is reached, the full career after the talk.
  const record = { fixture: f.id, ...copy(live.save()) }
  assert.equal(talkGiven(live, 0), null)
  live.order({ k: 'talk', side: 0, tone: 'Encourage' })
  const career = { id: f.id, ...copy(live.save()) }
  assert.equal(ahead(record, career), false)
  assert.equal(ahead({ ...record, log: career.log, at: career.at + 5 }, career), true)
  assert.equal(ahead({ ...record, fixture: 'other', at: 5000 }, career), false)
  const again = new Live(career.input, career.log, career.at)
  assert.equal(talkGiven(again, 0).tone, 'Encourage')
  assert.equal(talkGiven(again, 1), null)
  assert.equal(again.log.filter((c) => c.k === 'talk').length, 1)
})

test('analyst notes and commentary are complete at every point of a match', () => {
  const live = new Live(copy(input))
  for (let i = 0; i < live.beats.length; i++) {
    const [a, b] = commentary(live, i, names, clubs)
    assert.ok(a && b && !/undefined|NaN|null/.test(a + b), a + b)
    if (i % 40) continue
    live.at = i
    for (const side of [0, 1]) {
      const r = analyse(live, side, names)
      assert.ok(r.good.length && r.bad.length)
      for (const x of [...r.good, ...r.bad]) assert.ok(!/undefined|NaN|null/.test(x.text), x.text)
    }
  }
})

test('a result can only be posted once', () => {
  const c = copy(w),
    g = c.fixtures ? Object.values(c.fixtures).find((x) => x.id === f.id) : null
  const live = new Live(copy(input))
  const target = g || f,
    world = g ? c : w
  finishUserMatch(world, target, live.report)
  const before = copy(table(world, 'eng-1'))
  try {
    finishUserMatch(world, target, live.report)
  } catch {}
  assert.deepEqual(copy(table(world, 'eng-1')), before)
})
