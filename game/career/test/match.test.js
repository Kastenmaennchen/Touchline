import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy, simulate } from './helpers.js'
import { matchInput, postResult } from '../core/results.js'
import { finishUserMatch } from '../core/advance.js'
import { table } from '../core/competitions.js'
import { Live } from '../core/live.js'
import { createMatch, step, resume, play, report, hydrate, STAT } from '../core/match.js'

const w = start(),
  f = toMatch(w),
  input = matchInput(w, f)
const side = f.h === w.me.club ? 0 : 1

test('watched, stepped and instant matches give the same report', () => {
  const instant = report(play(createMatch(copy(input))))
  const live = new Live(copy(input))
  assert.deepEqual(copy(live.report), copy(instant))
  assert.deepEqual(copy(simulate(copy(w), f)), copy(instant))
  live.at = live.beats.length - 1
  assert.deepEqual(live.snap.score, instant.score)
})
test('a match can be saved at any beat, at half-time and reloaded', () => {
  const full = report(play(createMatch(copy(input))))
  for (const stop of [1, 200, 'half', 900]) {
    let m = createMatch(copy(input)),
      n = 0
    while (!m.over && (stop === 'half' ? !m.pause : n < stop)) {
      if (m.pause) resume(m)
      step(m)
      n++
    }
    m = hydrate(copy(m))
    assert.deepEqual(copy(report(play(m))), copy(full), 'stopped at ' + stop)
  }
})
test('orders change the future and never the past', () => {
  const live = new Live(copy(input))
  live.at = 500
  const before = copy(live.beats.slice(0, 501)),
    snap = copy(live.snap)
  const setup = { ...input[side ? 'away' : 'home'].setup, Mentality: 'Very Attacking', Tempo: 'Higher' }
  live.order({ k: 'team', side, setup })
  assert.deepEqual(copy(live.beats.slice(0, 501)), before)
  assert.deepEqual(copy(live.snaps[500]), snap)
  assert.equal(live.snaps[501].setup[side].Mentality, 'Very Attacking')
  // Reloading the saved position rebuilds the same match, including the order
  const again = new Live(...Object.values(copy(live.save())))
  assert.deepEqual(copy(again.report), copy(live.report))
  assert.equal(again.at, 500)
})
test('substitutions are made at a stoppage and respect the limit', () => {
  const live = new Live(copy(input))
  live.at = live.snaps.findIndex((s) => s.pause)
  const s = live.snap,
    off = s.on[side].filter(Boolean).slice(-6).map((p) => p.id),
    bench = s.bench[side].filter((id) => w.players[id].pos !== 'GK')
  live.order({ k: 'team', side, setup: s.setup[side], subs: off.slice(0, 6).map((id, i) => [id, bench[i], null]).filter((x) => x[1]) })
  const end = live.snaps.at(-1)
  assert.ok(end.used[side] <= 5, 'used ' + end.used[side])
  assert.ok(live.snaps[live.at + 1].on[side].some((p) => p?.id === bench[0]))
  assert.equal(new Set(end.on[side].filter(Boolean).map((p) => p.id)).size, end.on[side].filter(Boolean).length)
})
test('team talks are recorded and replay the same way', () => {
  const live = new Live(copy(input))
  live.at = live.snaps.findIndex((s) => s.pause)
  live.order({ k: 'talk', side, tone: 'Encourage' })
  assert.equal(typeof live.snaps[live.at + 1].react[side], 'number')
  assert.deepEqual(copy(new Live(...Object.values(copy(live.save()))).report), copy(live.report))
})
test('knockout matches finish with a winner after extra time or penalties', () => {
  let extra = 0,
    pens = 0
  for (let i = 0; i < 120; i++) {
    const r = report(play(createMatch({ ...copy(input), key: 'cup' + i, knockout: true })))
    assert.ok(r.winner === 0 || r.winner === 1)
    extra += r.aet ? 1 : 0
    if (r.pens) {
      pens++
      assert.notEqual(r.pens[0], r.pens[1])
      assert.equal(r.score[0], r.score[1])
    }
    for (const l of r.lines) for (const p of Object.values(l)) assert.ok(Number.isFinite(p.min) && Number.isFinite(p.r) && Number.isFinite(p.e))
  }
  assert.ok(extra > 5 && pens > 1, extra + ' extra time, ' + pens + ' shootouts')
})
test('report numbers agree with each other', () => {
  for (let i = 0; i < 40; i++) {
    const r = report(play(createMatch({ ...copy(input), key: 'n' + i })))
    const goals = r.ev.filter((e) => e.k === 'goal')
    for (const s of [0, 1]) {
      const st = Object.fromEntries(STAT.map((k, j) => [k, r.stats[s][j]])),
        shots = r.shots.filter((x) => x.s === s)
      assert.equal(goals.filter((e) => e.s === s).length, r.score[s])
      assert.equal(shots.length, st.shots)
      assert.ok(st.target >= r.score[s] && st.shots >= st.target && st.tried >= st.passes)
      assert.equal(Object.values(r.lines[s]).reduce((a, p) => a + p.g, 0), r.score[s])
      assert.equal(st.target, r.score[s] + r.stats[1 - s][STAT.indexOf('saves')])
    }
    assert.equal(r.stats[0][0] + r.stats[1][0], 100)
  }
})
test('a result can be posted only once and reopening a report changes nothing', () => {
  const x = copy(w),
    g = x.fixtures.find((y) => y.id === f.id),
    rep = simulate(x, g)
  finishUserMatch(x, g, rep)
  const before = copy(table(x, 'eng-1'))
  assert.throws(() => postResult(x, g, rep), /already posted/)
  assert.deepEqual(copy(table(x, 'eng-1')), before)
  assert.deepEqual(g.rep.score, rep.score)
})
