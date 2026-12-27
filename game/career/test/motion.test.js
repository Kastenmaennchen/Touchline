import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { Live } from '../core/live.js'
import { Motion } from '../core/motion.js'
import { nextFrame } from '../core/viewer.js'
import { matchInput } from '../core/results.js'

const w = start({ seed: 'motion' }),
  input = matchInput(w, toMatch(w))
const metres = (a, b, i, j) => Math.hypot((a[i * 2] - b[j * 2]) * 1.05, (a[i * 2 + 1] - b[j * 2 + 1]) * 0.68)
// Shows a match the way the screen does and reports how everybody moved.
function show(live, detail, { dt = 1 / 40, from = 0, order } = {}) {
  live.at = from
  const m = new Motion(live),
    out = { top: 0, sum: 0, n: 0, jumps: 0, off: [], time: 0, runs: 0, moves: new Set() }
  let resumed = true,
    prev = null
  for (let guard = 0; !live.over && guard < 9000; guard++) {
    const frame = nextFrame(live, detail, resumed)
    resumed = false
    if (!frame) {
      resumed = true
      continue
    }
    if (m.begin(frame, detail)) prev = null
    const b = live.beats[frame.to]
    let done = false
    for (let t = -(frame.wait || 0); t < frame.dur + frame.hold; t += dt) {
      m.step(dt, frame, t)
      m.spread(3.4, dt)
      out.time += dt
      const on = live.snaps[live.at].on
      for (let n = 0; n < 22; n++) {
        if (!on[n > 10 ? 1 : 0][n % 11]) continue
        const x = m.at[n * 2],
          y = m.at[n * 2 + 1]
        assert.ok(x > -8 && x < 108 && y > -10 && y < 110, 'player ' + n + ' at ' + x + ',' + y)
        if (prev) {
          const v = metres(m.at, prev, n, n) / dt
          out.top = Math.max(out.top, v)
          out.sum += v
          out.n++
        }
      }
      if (!frame.skip && t <= 0 && t + dt > 0 && b.a != null && b.k !== 'sub' && b.p < 5) out.off.push(metres(m.at, b.f, b.s * 11 + b.a, 0))
      for (const a of m.act) if (a) out.moves.add(a.k)
      prev = Float64Array.from(m.at)
      if (t >= frame.dur && !done) {
        done = true
        live.at = frame.to
      }
    }
    live.at = frame.to
    if (order && live.at > order.after && !order.done) {
      order.done = true
      live.order({ ...order.cmd })
    }
  }
  assert.ok(live.over)
  out.runs = m.runs
  out.avg = out.sum / out.n
  out.off.sort((a, b) => a - b)
  return out
}
test('players move like people and still arrive where the match needs them', () => {
  const live = new Live(copy(input)),
    r = show(live, 'Key moments')
  assert.ok(r.avg > 2.5 && r.avg < 6, 'average speed ' + r.avg)
  assert.ok(r.top < 24, 'top speed ' + r.top)
  assert.ok(r.off[Math.floor(r.off.length * 0.9)] < 4, 'the man on the ball is ' + r.off[Math.floor(r.off.length * 0.9)] + ' m away')
  assert.ok(r.time > 100 && r.time < 600, r.time + ' s')
  for (const k of ['behind', 'overlap', 'short', 'swap', 'arrive']) assert.ok(r.moves.has(k), 'no ' + k)
  assert.ok(r.runs > 60, r.runs + ' runs')
})
test('watching never changes the match', () => {
  const live = new Live(copy(input)),
    before = JSON.stringify([live.report, live.beats.length])
  show(live, 'Extended', { dt: 0.1 })
  assert.equal(JSON.stringify([live.report, live.beats.length]), before)
})
test('movement survives orders, fast playback, dismissals and a shoot-out', () => {
  const live = new Live(copy(input)),
    side = input.home.user ? 0 : 1
  show(live, 'Key moments', { dt: 0.2, order: { after: 500, cmd: { k: 'team', side, setup: { ...input[side ? 'away' : 'home'].setup, Mentality: 'Attacking', Formation: '3-5-2' } } } })
  let red = 0,
    pens = 0
  for (let i = 0; i < 400 && !(red && pens); i++) {
    const x = new Live({ ...copy(input), key: 'hunt' + i, knockout: true })
    const r = x.m.teams.some((t) => t.on.some((p) => !p)),
      p = !!x.report.pens
    if ((r && !red) || (p && !pens)) {
      red += r
      pens += p
      show(x, 'Key moments', { dt: 0.05, from: Math.max(0, x.beats.length - 700) })
    }
  }
  assert.ok(red && pens)
})
