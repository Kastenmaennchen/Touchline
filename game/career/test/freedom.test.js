import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { Live } from '../core/live.js'
import { Motion } from '../core/motion.js'
import { nextFrame } from '../core/viewer.js'
import { compile, createMatch, step } from '../core/match.js'
import { matchInput } from '../core/results.js'
import { advise, MOVEMENT } from '../core/freedom.js'

const w = start({ seed: 'free' }),
  base = matchInput(w, toMatch(w)),
  me = base.home.user ? 0 : 1
const withLevel = (mine, his = 'Normal', key = base.key) => {
  const input = { ...copy(base), key }
  input[me ? 'away' : 'home'].setup.Movement = mine
  input[me ? 'home' : 'away'].setup.Movement = his
  return input
}
const mean = (l) => l.reduce((a, x) => a + x, 0) / l.length
const REST = new Set(['corner', 'freekick', 'throw', 'goalkick', 'kickoff', 'pen', 'kick', 'sub'])
// Shows part of a match and measures how far the players are from the places the formation gives them, with the formation
// laid over the team. Players on the ball or about to get it are left out. "swapped" allows two players to have changed places.
function watch(level) {
  const live = new Live(withLevel(level)),
    m = new Motion(live),
    out = { own: [], swapped: [], guard: [], back: [], moves: {} },
    seen = new Set()
  let resumed = true
  for (let n = 0; live.at < 330; ) {
    const frame = nextFrame(live, 'Full match', resumed)
    resumed = false
    if (!frame) {
      resumed = true
      continue
    }
    m.begin(frame, 'Full match')
    for (let t = -(frame.wait || 0); t < frame.dur + frame.hold; t += 1 / 30) {
      m.step(1 / 30, frame, t)
      for (let i = 1; i < 11; i++) {
        const a = m.act[me * 11 + i]
        if (a && !seen.has(a)) seen.add(a), (out.moves[a.k] = (out.moves[a.k] || 0) + 1)
      }
      const b = live.beats[frame.to],
        on = live.snaps[live.at].on[me]
      if (++n % 20 || REST.has(b.k) || m.cheer) continue
      const slots = compile(live.snaps[live.at].setup[me]).slots,
        ball = me ? 105 - m.ball[0] : m.ball[0],
        men = [...Array(11).keys()].filter((i) => i && on[i] && m.busy[me * 11 + i] < 0.25)
      if (men.length < 8) continue
      const P = men.map((i) => m.rel(me, me * 11 + i)),
        S = men.map((i) => [slots[i].q * 38, (slots[i].w - 50) * 0.68 * (b.s === me ? 1 : 0.76)]),
        mid = (l) => [mean(l.map((p) => p[0])), mean(l.map((p) => p[1]))],
        [a, c] = [mid(P), mid(S)],
        k = Math.max(0.3, Math.min(1.3, mean(P.map((p, i) => (p[0] - a[0]) * (S[i][0] - c[0]))) / mean(S.map((p) => (p[0] - c[0]) ** 2)))),
        gap = (i, j) => Math.hypot(P[i][0] - a[0] - (S[j][0] - c[0]) * k, P[i][1] - a[1] - (S[j][1] - c[1])),
        who = P.map((_, i) => i)
      ;(b.s === me ? out.own : out.guard).push(mean(P.map((_, i) => gap(i, i))))
      if (b.s !== me) continue
      for (let pass = 0; pass < 6; pass++) for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) if (gap(i, who[j]) + gap(j, who[i]) < gap(i, who[i]) + gap(j, who[j])) [who[i], who[j]] = [who[j], who[i]]
      out.swapped.push(mean(P.map((_, i) => gap(i, who[i]))))
      if (ball > 60) out.back.push([...Array(10).keys()].filter((i) => on[i + 1] && m.rel(me, me * 11 + i + 1)[0] < ball - 2).length)
    }
    live.at = frame.to
  }
  return { own: mean(out.own), swapped: mean(out.swapped), guard: mean(out.guard), back: out.back.sort((a, b) => a - b), moves: out.moves }
}
test('strict keeps the shape, free gives it up, and both still run and rotate', () => {
  const [strict, normal, free] = MOVEMENT.map(watch)
  assert.ok(strict.own < normal.own * 0.88 && normal.own < free.own * 0.88, 'in attack: ' + [strict.own, normal.own, free.own])
  assert.ok(strict.guard < normal.guard && normal.guard < free.guard, 'in defence: ' + [strict.guard, normal.guard, free.guard])
  // Whoever leaves his place in a strict side, somebody else fills it.
  assert.ok(strict.swapped < 5 && strict.swapped < free.swapped * 0.7, 'shape ' + [strict.swapped, normal.swapped, free.swapped])
  for (const k of ['swap', 'behind', 'overlap', 'fill']) assert.ok(strict.moves[k], 'no ' + k + ' in a strict side')
  assert.ok(free.moves.roam > 20 && !strict.moves.roam && !normal.moves.roam)
  // Free, but not too free: at least two players are nearly always behind the ball.
  assert.ok(free.back[Math.floor(free.back.length * 0.05)] >= 2, 'behind the ball: ' + free.back[Math.floor(free.back.length * 0.05)])
})
test('a match without the setting plays exactly like Normal', () => {
  const old = withLevel('Normal')
  delete old.home.setup.Movement
  delete old.away.setup.Movement
  const run = (input) => {
    const { beats, report } = new Live(input)
    return JSON.stringify([beats.slice(0, 900), report.score[0] >= 0])
  }
  // Late in the match, opponents who know the setting may use it. Until then nothing differs.
  assert.equal(run(old), run(withLevel('Normal')))
})
test('free costs more energy than strict', () => {
  const left = (level) =>
    mean(
      Array.from({ length: 12 }, (_, i) => {
        const m = createMatch(withLevel(level, 'Normal', 'legs' + i))
        // Compared at the interval, before tired players are replaced
        while (!m.pause) step(m)
        return mean(m.teams[me].on.filter((p) => p && p.slot && p.in === 0).map((p) => p.e))
      }),
    )
  const [strict, normal, free] = MOVEMENT.map(left)
  assert.ok(strict > normal && normal > free && strict - free < 8, [strict, normal, free].join())
})
test('the setting can change during a match and survives a reload', () => {
  const live = new Live(withLevel('Strict'))
  live.at = 300
  const before = JSON.stringify(live.beats.slice(0, 301))
  live.order({ k: 'team', side: me, newest: true, setup: { ...live.snap.setup[me], Movement: 'Free' } })
  assert.equal(JSON.stringify(live.beats.slice(0, 301)), before)
  assert.equal(live.snaps[302].setup[me].Movement, 'Free')
  const { input, log, at } = copy(live.save())
  assert.equal(JSON.stringify(new Live(input, log, at).report), JSON.stringify(live.report))
})
test('opponents use all three levels', () => {
  const n = { Strict: 0, Normal: 0, Free: 0 }
  for (const f of w.fixtures.filter((f) => f.c === 'eng-1' && f.h !== w.me.club && f.a !== w.me.club).slice(0, 120)) {
    const input = matchInput(w, f)
    n[input.home.setup.Movement]++
    n[input.away.setup.Movement]++
  }
  assert.ok(n.Normal > n.Free && n.Normal > n.Strict && n.Free > 12 && n.Strict > 12, JSON.stringify(n))
})
test('the advice fits the situation', () => {
  const xi = base.home.xi,
    weak = xi.map((p) => ({ ...p, a: p.a.map((x) => Math.max(1, x - 3)) })),
    say = (level, o) => advise(level, { xi, fam: 0.9, formation: '4-3-3 DM Wide', rival: { name: 'City', xi: weak }, legs: 95, ...o }).tone
  assert.equal(say('Free'), 'good')
  assert.equal(say('Free', { fam: 0.45 }), 'bad')
  assert.equal(say('Free', { legs: 60 }), 'warn')
  assert.equal(say('Free', { xi: weak, fam: 0.8, rival: { name: 'City', xi } }), 'bad')
  assert.equal(say('Strict', { fam: 0.45 }), 'good')
  assert.equal(say('Free', { rival: null }), 'warn')
})
