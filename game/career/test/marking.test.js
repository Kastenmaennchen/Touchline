import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { Live } from '../core/live.js'
import { Motion } from '../core/motion.js'
import { nextFrame } from '../core/viewer.js'
import { createMatch, play, step } from '../core/match.js'
import { matchInput } from '../core/results.js'
import { adviseDefending, DEFENDING } from '../core/marking.js'

const w = start({ seed: 'mark' }),
  base = matchInput(w, toMatch(w)),
  me = base.home.user ? 0 : 1
const withWay = (mine, key = base.key, his = 'Zonal') => {
  const input = { ...copy(base), key }
  Object.assign(input[me ? 'away' : 'home'].setup, { Defending: mine, Movement: 'Normal' })
  Object.assign(input[me ? 'home' : 'away'].setup, { Defending: his, Movement: 'Normal' })
  return input
}
const mean = (l) => l.reduce((a, x) => a + x, 0) / l.length,
  middle = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]
const REST = new Set(['corner', 'freekick', 'throw', 'goalkick', 'kickoff', 'pen', 'kick', 'sub'])
// Shows part of a match and looks at our players while the opponents have the ball.
function watch(way) {
  const live = new Live(withWay(way)),
    m = new Motion(live),
    out = { man: [], near: [], marked: [], same: [] },
    last = {}
  let resumed = true,
    since = 0,
    owner = -1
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
      const b = live.beats[frame.to],
        on = live.snaps[live.at].on
      if (b.s !== owner) [owner, since] = [b.s, 0]
      since += 1 / 30
      if (++n % 20 || b.s === me || REST.has(b.k) || m.cheer || since < 3) continue
      const gap = (a, x, y) => Math.hypot(m.x[a * 2] - x, m.x[a * 2 + 1] - y),
        ours = [...Array(10).keys()].filter((i) => on[me][i + 1]).map((i) => me * 11 + i + 1),
        // The seven opponents nearest to our goal
        theirs = [...Array(10).keys()]
          .filter((i) => on[1 - me][i + 1])
          .map((i) => (1 - me) * 11 + i + 1)
          .sort((a, b) => m.rel(me, a)[0] - m.rel(me, b)[0])
          .slice(0, 7)
      out.near.push(ours.filter((a) => gap(a, ...m.ball) < 12).length)
      out.marked.push(mean(theirs.map((o) => Math.min(...ours.map((a) => gap(a, m.x[o * 2], m.x[o * 2 + 1]))))))
      if (way !== 'Man to man') continue
      const men = ours.map((a) => m.guard[a]).filter((g) => g >= 0)
      assert.equal(new Set(men).size, men.length, 'two players follow the same man')
      for (const a of ours) {
        const g = m.guard[a]
        if (g < 0) continue
        out.man.push(gap(a, m.x[g * 2], m.x[g * 2 + 1]))
        if (last[a] != null) out.same.push(last[a] === g ? 1 : 0)
        last[a] = g
      }
    }
    live.at = frame.to
  }
  return out
}
test('markers follow their man, a hybrid press gathers around the ball, zones stay zones', () => {
  const [zonal, man, hybrid] = DEFENDING.map(watch)
  assert.ok(middle(man.man) < 6, 'a marker is ' + middle(man.man) + ' m from his man')
  assert.ok(mean(man.same) > 0.85, 'keeps his man ' + mean(man.same))
  assert.ok(mean(man.marked) < mean(zonal.marked) * 0.8, 'opponents are ' + [mean(man.marked), mean(zonal.marked)] + ' m from the nearest defender')
  assert.ok(mean(hybrid.near) > mean(zonal.near) * 1.25, 'near the ball ' + [mean(hybrid.near), mean(zonal.near)])
})
test('a match without the setting plays exactly like Zonal', () => {
  const old = withWay('Zonal')
  for (const t of [old.home, old.away]) delete t.setup.Defending
  // Late in the match, opponents who know the setting may use it. Until then nothing differs.
  const run = (input) => JSON.stringify(new Live(input).beats.slice(0, 900))
  assert.equal(run(old), run(withWay('Zonal')))
})
test('close marking disturbs their passing and costs energy', () => {
  const play12 = (way) => {
    const left = [],
      r = Array.from({ length: 16 }, (_, i) => {
        const m = createMatch(withWay(way, 'pass' + i))
        // Energy is compared at the interval, before tired players are replaced.
        while (!m.pause) step(m)
        left.push(mean(m.teams[me].on.filter((p) => p && p.slot && p.in === 0).map((p) => p.e)))
        return play(m)
      })
    return { pass: mean(r.map((m) => m.teams[1 - me].st[6] / m.teams[1 - me].st[7])), left: mean(left) }
  }
  const [zonal, man, hybrid] = DEFENDING.map(play12)
  assert.ok(man.pass < zonal.pass && hybrid.pass < zonal.pass, [zonal.pass, man.pass, hybrid.pass].join())
  assert.ok(man.left < zonal.left && hybrid.left < zonal.left && zonal.left - hybrid.left < 8, [zonal.left, man.left, hybrid.left].join())
})
test('every way works with every formation, movement level, and a man short', () => {
  for (const [i, Formation] of ['4-3-3 DM Wide', '4-2-3-1 Wide', '4-4-2 Flat', '3-5-2'].entries())
    for (const way of DEFENDING)
      for (const Movement of ['Strict', 'Free']) {
        const input = withWay(way, 'form' + i, DEFENDING[i % 3])
        Object.assign(input[me ? 'away' : 'home'].setup, { Formation, Movement })
        if (i % 2) input[me ? 'home' : 'away'].xi[9] = null
        const m = play(createMatch(input))
        assert.ok(m.over && m.at.every((side) => [...side].every(Number.isFinite)))
        assert.ok(m.teams.every((t) => [...t.on, ...t.out].filter(Boolean).every((p) => Number.isFinite(p.r) && Number.isFinite(p.e))))
      }
})
test('the setting can change during a match and survives a reload', () => {
  const live = new Live(withWay('Zonal'))
  live.at = 300
  const before = JSON.stringify(live.beats.slice(0, 301))
  live.order({ k: 'team', side: me, newest: true, setup: { ...live.snap.setup[me], Defending: 'Man to man' } })
  assert.equal(JSON.stringify(live.beats.slice(0, 301)), before)
  assert.ok(live.snaps.slice(301).some((s) => s.marks[me]))
  const { input, log, at } = copy(live.save())
  assert.equal(JSON.stringify(new Live(input, log, at).report), JSON.stringify(live.report))
})
test('opponents use all three ways and keep to their own', () => {
  const by = {}
  for (const f of w.fixtures.filter((f) => /^eng-/.test(f.c) && f.h !== w.me.club && f.a !== w.me.club).filter((_, i) => i % 9 === 0)) {
    const input = matchInput(w, f)
    for (const s of ['home', 'away']) (by[input[s].setup.Defending] ??= new Set()).add(input[s].id)
  }
  assert.ok(DEFENDING.every((d) => by[d]?.size >= 5), JSON.stringify(Object.entries(by).map(([k, v]) => [k, v.size])))
})
test('the advice fits the situation', () => {
  const xi = base.home.xi,
    bases = ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'RW', 'ST', 'LW'],
    shift = (n) => xi.map((p) => ({ ...p, a: p.a.map((x) => Math.max(1, Math.min(20, x + n))) })),
    say = (way, o) => adviseDefending(way, { xi, bases, fam: 0.9, formation: '4-3-3 DM Wide', rival: { name: 'City', xi: shift(-4), bases }, legs: 95, movement: 'Normal', ...o }).tone
  assert.equal(say('Man to man'), 'good')
  assert.equal(say('Man to man', { xi: shift(-4), rival: { name: 'City', xi: shift(3), bases } }), 'bad')
  assert.equal(say('Man to man', { movement: 'Strict' }), 'warn')
  assert.equal(say('Hybrid press'), 'good')
  assert.equal(say('Hybrid press', { fam: 0.5 }), 'bad')
  assert.equal(say('Hybrid press', { legs: 60 }), 'warn')
  assert.equal(say('Zonal', { rival: null }), 'good')
})
