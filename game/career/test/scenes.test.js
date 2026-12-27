import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { matchInput } from '../core/results.js'
import { Live } from '../core/live.js'
import { nextFrame } from '../core/viewer.js'
import { SCENES, countScenes, mainScene, sceneNote, sceneResult, watching } from '../core/scenes.js'
import { STAT } from '../core/match.js'

const w = start(),
  f = toMatch(w),
  input = matchInput(w, f)

test('every moment of a match belongs to a named scene', () => {
  for (let i = 0; i < 6; i++) {
    const live = new Live({ ...copy(input), key: 'sc' + i }),
      { list, at } = live.scenes
    assert.equal(at.length, live.beats.length)
    live.beats.forEach((b, n) => {
      const x = list[at[n]]
      assert.ok(SCENES[x.k] && n >= x.from && n <= x.to, 'beat ' + n)
      assert.equal(x.s, b.s)
      if (b.o === 'goal' && b.k === 'shot') assert.equal(x.k, 'goal')
      if (b.k === 'corner') assert.equal(x.k, 'corner')
    })
    // Counts match the official numbers, except for a corner won with the last kick of a half.
    const n = countScenes(live.scenes, live.beats.length)
    for (const s of [0, 1]) {
      const won = live.report.stats[s][STAT.indexOf('corners')]
      assert.ok(n[s].corner <= won && n[s].corner >= won - 2)
      assert.ok(n[s].attack > 30 && n[s].danger > 5 && n[s].danger < 90)
    }
    list.forEach((x, k) => {
      const text = sceneResult(live.scenes, live.beats, k) + sceneNote(x)
      assert.ok(!/undefined|null/.test(text), text)
    })
    assert.ok(mainScene(live.scenes, 1, 200))
  }
})
test('corners and near free kicks are shown in full unless they are switched off', () => {
  assert.deepEqual(watching({}), ['corner', 'freeNear'])
  assert.deepEqual(watching({ scenes: { corner: false, freeNear: false, danger: true } }), ['danger'])
  const run = (watch, detail) => {
    const live = new Live(copy(input)),
      shown = new Set()
    live.watch = watch
    let resumed = true,
      seconds = 0
    while (!live.over) {
      const s = nextFrame(live, detail, resumed)
      resumed = !s
      if (!s) continue
      if (!s.skip) shown.add(s.to)
      seconds += s.dur + s.hold + (s.wait || 0)
      live.at = s.to
    }
    return { live, shown, seconds }
  }
  const { live, shown, seconds } = run(['corner', 'freeNear'], 'Key moments')
  for (const x of live.scenes.list) if (['corner', 'freeNear'].includes(x.k)) for (let i = x.show[0]; i <= x.show[1]; i++) assert.ok(shown.has(i), x.k + ' at ' + i)
  const none = run([], 'Key moments')
  assert.ok(none.seconds < seconds)
  // The choice of scenes never changes the result.
  assert.deepEqual(copy(live.report), copy(none.live.report))
})
