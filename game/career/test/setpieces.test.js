import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { shapes } from '../../data.js'
import { matchInput } from '../core/results.js'
import { Live } from '../core/live.js'
import { createMatch, play, report, arrange, step } from '../core/match.js'
import { JOBS, NUMBERS, STYLES, FORWARD, TARGETS, jobsOf, jobsWith, autoTaker, outlook, readSet } from '../core/setpieces.js'

const w = start(),
  f = toMatch(w),
  input = matchInput(w, f),
  side = f.h === w.me.club ? 'home' : 'away',
  s = side === 'home' ? 0 : 1
// Plays single corners or free kicks for the user's side, always from the same starting point.
function trial(n, attack, guard, kind = 'corner') {
  let goals = 0,
    against = 0
  for (let i = 0; i < n; i++) {
    const x = copy(input)
    x.key = 'corner' + i
    x[side].setup.set = attack
    x[side === 'home' ? 'away' : 'home'].setup.set = guard
    const m = createMatch(x)
    m.t = 1200
    m.s = s
    m.b = kind === 'corner' ? [s ? 0.5 : 99.5, i % 2 ? 99 : 1] : [s ? 20 : 80, 30]
    m.dead = { k: kind }
    arrange(m)
    m.c = -1
    m.teams[s].on[-1] = null
    // Until the ball is dead again, or the danger is over
    for (let k = 0; k < 22 && !m.score[0] && !m.score[1] && (!m.dead || !k || ['finish', 'corner'].includes(m.dead.k)) && (k < 12 || m.s !== s); k++) step(m)
    goals += m.score[s]
    against += m.score[1 - s]
  }
  return [goals / n, against / n]
}

test('every formation has a complete set of jobs for every choice', () => {
  for (const Formation of Object.keys(shapes)) {
    for (const push of NUMBERS)
      for (const kind of ['corner', 'free']) {
        const jobs = jobsOf({ Formation, set: { [kind]: { push } } }, kind)
        assert.equal(jobs[0], null)
        assert.ok(jobs.slice(1).every((j) => JOBS.attack[j]), Formation + ' ' + jobs)
        assert.equal(jobs.filter((j) => j === 'back').length, { Fewer: 3, Standard: 2, More: 1 }[push], Formation + ' ' + push + ' ' + jobs)
      }
    for (const style of STYLES)
      for (const up of FORWARD) {
        const jobs = jobsOf({ Formation, set: { guard: { style, up } } }, 'guard')
        assert.ok(jobs.slice(1).every((j) => JOBS.guard[j]), Formation + ' ' + jobs)
        assert.equal(jobs.filter((j) => j === 'up').length, FORWARD.indexOf(up))
      }
    // Unknown or missing values fall back to the automatic plan.
    assert.deepEqual(jobsOf({ Formation, set: { corner: { jobs: { [Formation + '/3']: 'nonsense' } } } }, 'corner'), jobsOf({ Formation }, 'corner'))
    assert.equal(jobsOf({ Formation, set: { corner: { jobs: { [Formation + '/3']: 'keeper' } } } }, 'corner')[3], 'keeper')
  }
})
test('the chosen takers take corners, free kicks and penalties while they are on the pitch', () => {
  const xi = input[side].xi,
    man = xi[2].id,
    x = copy(input)
  x[side].setup.set = { corner: { left: man, right: man }, free: { shoot: man, cross: man }, pens: [man] }
  let corners = 0,
    kicks = 0
  for (let i = 0; i < 12; i++) {
    const live = new Live({ ...copy(x), key: 'take' + i })
    live.beats.forEach((b, n) => {
      if (b.s !== s || !(b.k === 'corner' || b.k === 'pen' || (b.sp && b.k === 'freekick'))) return
      const on = live.snaps[Math.max(0, n - 1)].on[s]
      if (!on.some((p) => p?.id === man)) return
      assert.equal(on[b.a]?.id, man, b.k)
      b.k === 'corner' ? corners++ : kicks++
    })
  }
  assert.ok(corners > 20 && kicks > 3, corners + ' corners, ' + kicks + ' kicks')
})
test('the editor names the taker the engine would choose', () => {
  const people = input[side].xi,
    setup = input[side].setup
  const live = new Live({ ...copy(input), key: 'auto' })
  live.beats.forEach((b, n) => {
    if (b.s !== s || b.k !== 'corner' || live.snaps[Math.max(0, n - 1)].used[s]) return
    const y = s ? 100 - b.f[1] : b.f[1]
    assert.equal(b.a, autoTaker(people, setup, 'corner', y > 50))
  })
})
test('orders change results: numbers forward bring goals and invite breaks', () => {
  const F = input[side].setup.Formation,
    all = (job) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [F + '/' + (i + 1), typeof job === 'function' ? job(i) : job]))
  const usual = trial(1500, {}, {}),
    everyone = trial(1500, { corner: { jobs: all((i) => ['near', 'centre', 'far'][i % 3]) } }, {}),
    nobody = trial(1500, { corner: { jobs: all('back') } }, {})
  assert.ok(everyone[0] > usual[0], everyone + ' against ' + usual)
  assert.ok(everyone[1] > usual[1], everyone + ' against ' + usual)
  assert.ok(nobody[0] < usual[0] * 0.75, nobody + ' against ' + usual)
})
test('across the league about four corners in a hundred lead to a goal', () => {
  let corners = 0,
    goals = 0
  w.fixtures.filter((g) => g.c === 'eng-1' && !g.s).slice(0, 170).forEach((g) => {
    const { beats } = new Live(matchInput(w, g))
    beats.forEach((b, i) => {
      if (b.k !== 'corner') return
      corners++
      // The first attempt within the next four moments
      const shot = beats.slice(i + 1, i + 5).find((x) => x.o && x.s === b.s)
      goals += shot?.o === 'goal' ? 1 : 0
    })
  })
  assert.ok(corners / 170 > 7 && corners / 170 < 12.5, 'corners per match ' + corners / 170)
  assert.ok(goals / corners > 0.025 && goals / corners < 0.06, 'goals per corner ' + goals / corners)
})
test('a delivery goes where the manager wants it', () => {
  for (const [to, zone] of TARGETS.slice(1).map((t) => [t, { 'Near post': 'near', Centre: 'centre', 'Far post': 'far', 'Edge of the area': 'edge', Short: 'short' }[t]])) {
    const x = copy(input)
    x[side].setup.set = { corner: { to } }
    const seen = new Live(x).beats.filter((b) => b.k === 'corner' && b.s === s)
    assert.ok(seen.every((b) => b.sp === zone), to)
  }
})
test('a change of set pieces during a match keeps the past and survives a reload', () => {
  const live = new Live(copy(input))
  live.at = 420
  const past = copy(live.beats.slice(0, 421))
  live.order({ k: 'team', side: s, newest: true, setup: { ...live.snap.setup[s], set: { ...readSet(live.snap.setup[s]), corner: { ...readSet(live.snap.setup[s]).corner, to: 'Short' } } } })
  assert.deepEqual(copy(live.beats.slice(0, 421)), past)
  assert.ok(live.beats.slice(421).filter((b) => b.k === 'corner' && b.s === s).every((b) => b.sp === 'short'))
  const again = new Live(...Object.values(copy(live.save())))
  assert.deepEqual(copy(again.report), copy(live.report))
})
test('a waiting substitution does not bring back older instructions', () => {
  const live = new Live(copy(input))
  live.at = live.snaps.findIndex((x, i) => i > 500 && !x.pause)
  const on = live.snap.on[s].filter(Boolean),
    sub = live.snap.bench[s].find((id) => w.players[id].pos !== 'GK')
  const setup = live.snap.setup[s]
  live.order({ k: 'team', side: s, newest: true, setup, subs: [[on.at(-1).id, sub, null]] })
  live.order({ k: 'team', side: s, newest: true, setup: { ...setup, Tempo: 'Higher' } })
  const end = live.snaps.at(-1)
  assert.equal(end.used[s] > 0, true)
  assert.equal(end.setup[s].Tempo, 'Higher')
})
test('matches from before set-piece plans still work, and all kinds of opponents have a plan', () => {
  const old = copy(input)
  delete old.home.setup.set
  delete old.away.setup.set
  const r = report(play(createMatch(old)))
  assert.ok(r.score.every(Number.isFinite))
  assert.ok(new Live(old).beats.every((b) => !b.sp))
  for (const id of Object.keys(w.clubs).filter((id) => w.clubs[id].league && id !== w.me.club).slice(0, 60)) {
    const x = matchInput(w, { ...f, id: 'x' + id, h: id, a: w.me.club })
    assert.ok(STYLES.includes(x.home.setup.set.guard.style) && TARGETS.includes(x.home.setup.set.corner.to), id)
  }
})
test('the preview reacts to the plan', () => {
  const xi = w.tactic.xi.map((id) => w.players[id]),
    F = w.tactic.setup.Formation
  const usual = outlook(xi, { Formation: F }, 'corner'),
    more = outlook(xi, { Formation: F, set: { corner: { push: 'More' } } }, 'corner')
  assert.ok(more.goals > usual.goals && more.broken > usual.broken)
  for (const kind of ['corner', 'free', 'guard']) assert.ok(outlook(xi, { Formation: F }, kind).goals > 2)
  // A sent-off player leaves a gap.
  const ten = [...xi]
  ten[4] = null
  for (const kind of ['corner', 'free', 'guard']) assert.ok(Number.isFinite(outlook(ten, { Formation: F }, kind).goals))
})
test('somebody covers for a taker who should have stayed back', () => {
  const setup = { Formation: '4-4-2 Flat' },
    jobs = jobsOf(setup, 'corner'),
    back = jobs.indexOf('back')
  assert.equal(jobsWith(setup, 'corner', back).filter((j, i) => j === 'back' && i !== back).length, 2)
  assert.deepEqual(jobsWith(setup, 'corner', jobs.indexOf('near')), jobs)
  // Orders of the manager stay as they are.
  const own = Object.fromEntries(jobs.map((j, i) => [setup.Formation + '/' + i, j]))
  assert.deepEqual(jobsWith({ ...setup, set: { corner: { jobs: own } } }, 'corner', back), jobs)
})
