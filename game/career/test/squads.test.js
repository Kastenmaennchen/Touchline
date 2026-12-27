import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy, quick, simulate, ARS } from './helpers.js'
import { squad, owned, power, touchPlayers } from '../core/world.js'
import { ability, A, ATTR, GROUPS, POSITIONS, places, fit } from '../core/players.js'
import { useRealSquads, canUpgrade, learnRoles } from '../core/upgrade.js'
import { select } from '../core/nations.js'
import { validate, envelope } from '../core/validate.js'
import { table } from '../core/competitions.js'
import { VERSION } from '../data/squads.js'
import { createMatch, play, step, resume, drainRate } from '../core/match.js'
import { matchInput } from '../core/results.js'
import { toMatch } from './helpers.js'

const w = start(),
  invented = (p) => !!p.flags?.includes('generated')

test('every league club starts with its real squad', () => {
  let vacant = 0
  for (const c of Object.values(w.clubs).filter((c) => c.league)) {
    const list = squad(w, c.id)
    assert.ok(list.length >= 18, c.name + ' has ' + list.length)
    assert.ok(list.filter((p) => p.pos === 'GK').length >= 2, c.name + ' goalkeepers')
    assert.equal(list.filter(invented).length, 0, c.name + ' has generated players')
    assert.ok(Math.abs(power(w, c.id) - c.strength) < 5, c.name + ' level')
    if (!c.coach.user && !c.coach.real) vacant++
    const nums = list.map((p) => p.num)
    assert.ok(nums.every((n) => n > 0 && n < 100), c.name + ' numbers')
  }
  // Clubs between managers on the data date get a generated one.
  assert.ok(vacant < 6, vacant + ' clubs without a real manager')
})
test('nobody appears twice, and loans point to real clubs', () => {
  const seen = new Map()
  for (const p of Object.values(w.players)) {
    const key = p.name + '|' + p.born
    assert.ok(!seen.has(key), key + ' at ' + p.club + ' and ' + seen.get(key))
    seen.set(key, p.club)
    assert.ok(w.clubs[p.club], p.name)
    if (p.loan) assert.ok(w.clubs[p.loan.to] && p.loan.to !== p.club && p.loan.until === '2027-06-30', p.name)
  }
  assert.ok(Object.values(w.players).filter((p) => p.loan).length > 200)
})
test('every player has a value for every attribute', () => {
  assert.equal(ATTR.length, 28)
  assert.equal(Object.values(GROUPS).flat().length, 28)
  for (const p of Object.values(w.players)) assert.ok(p.a.length === 28 && p.a.every((v) => v >= 1 && v <= 20) && ability(p) > 20 && ability(p) < 97, p.name)
})
test('real players have the same attributes in every career', () => {
  const other = start({ seed: 'another', club: 'club:esp:bar' })
  for (const id of [ARS, 'club:esp:rma', 'club:eng:nor', 'club:w:fla']) for (const p of owned(w, id)) assert.deepEqual(other.players[p.id].a, p.a, p.name)
})
test('national teams pick real internationals', () => {
  for (const n of ['ENG', 'ESP', 'FRA', 'GER', 'BRA', 'ARG', 'POR', 'NED', 'ITA', 'JPN', 'USA', 'MAR']) {
    const list = select(w, 'nat:' + n)
    assert.equal(list.length, 25)
    assert.ok(list.filter(invented).length === 0, n + ': ' + list.filter(invented).map((p) => p.pos))
    assert.equal(new Set(list.map((p) => p.name + p.born)).size, 25, n)
  }
})
test('an older career can take over the real squads without losing anything of its own', () => {
  const old = copy(start({ seed: 'old' }))
  // Rebuild the state from before the update: invented names at the other clubs.
  delete old.data.world
  for (const p of Object.values(old.players)) if (p.id.startsWith('r:')) {
    delete old.players[p.id]
    if (p.loan) continue
    const q = { ...p, id: 'g:' + p.id, name: 'Invented ' + p.id, flags: ['generated'] }
    old.players[q.id] = q
  }
  touchPlayers(old)
  until(old, '2026-08-27', quick)
  const mine = owned(old, ARS).map((p) => p.id).sort(),
    points = JSON.stringify(table(old, 'eng-1')),
    money = old.clubs[ARS].bal
  assert.ok(canUpgrade(old))
  assert.ok(useRealSquads(old).ok)
  assert.equal(old.data.world, VERSION)
  assert.deepEqual(owned(old, ARS).map((p) => p.id).sort(), mine)
  assert.equal(JSON.stringify(table(old, 'eng-1')), points)
  assert.equal(old.clubs[ARS].bal, money)
  // Premier League clubs were real all along and keep anyone they signed in the meantime.
  for (const c of Object.values(old.clubs).filter((c) => c.league && !c.id.startsWith('club:pl:'))) assert.ok(squad(old, c.id).length >= 18 && !squad(old, c.id).some((p) => p.id.startsWith('g:')), c.name)
  assert.equal(useRealSquads(old).ok, false)
  validate(copy(envelope(old)))
  until(old, '2026-10-20', quick)
})
test('players tire at a rate set by their stamina', () => {
  assert.ok(drainRate(8) > drainRate(14) * 1.4 && drainRate(14) > drainRate(19) * 1.3)
  const c = start({ seed: 'legs' }),
    input = matchInput(c, toMatch(c))
  const side = (sta) => {
    const m = createMatch(copy(input))
    for (const t of m.teams) for (const p of t.on) p.a = p.a.map((v, i) => (i === A.sta ? sta : v))
    while (!m.pause) step(m)
    return m.teams.flatMap((t) => t.on.filter((p) => p?.slot && !p.hurt && p.in === 0).map((p) => p.e)).reduce((a, b, _, l) => a + b / l.length, 0)
  }
  const [low, mid, high] = [8, 14, 19].map(side)
  assert.ok(low < mid - 6 && mid < high - 4, [low, mid, high].join())
  assert.ok(high > 80 && low > 50, [low, mid, high].join())
  // A match saved by an earlier version keeps its old pace.
  const total = (v) => {
    const m = play(createMatch({ ...copy(input), v }))
    return m.teams.flatMap((t) => t.on).reduce((a, p) => a + (p?.e || 0), 0)
  }
  assert.ok(total(1) > total(2) + 60)
  assert.ok(resume)
})
test('every division scores at a realistic rate', () => {
  const c = start({ seed: 'rates', club: null, nation: 'nat:SCO' })
  for (const k of ['eng-1', 'eng-3', 'eng-4']) {
    const list = c.fixtures.filter((f) => f.c === k).slice(0, 220).map((f) => simulate(c, f).score),
      goals = list.reduce((a, s) => a + s[0] + s[1], 0) / list.length,
      draws = list.filter((s) => s[0] === s[1]).length / list.length
    assert.ok(goals > 2 && goals < 3.2, k + ' goals ' + goals.toFixed(2))
    assert.ok(draws > 0.15 && draws < 0.36, k + ' draws ' + draws.toFixed(2))
  }
})
test('versatile players keep all their real positions', () => {
  const many = Object.values(w.players).filter((p) => places(p).length > 1),
    more = many.filter((p) => places(p).length > 2)
  assert.ok(many.length > 3000 && more.length > 500, many.length + ' ' + more.length)
  for (const p of Object.values(w.players)) {
    const list = places(p)
    assert.equal(new Set(list).size, list.length, p.name + ' ' + list)
    assert.ok(list.every((x) => POSITIONS.includes(x)) && list.length < 6, p.name + ' ' + list)
    assert.ok(p.pos !== 'GK' || list.length === 1, p.name)
    for (const x of list) assert.ok(fit(p, x) >= 0.96, p.name + ' ' + x)
  }
  const kimmich = Object.values(w.players).find((p) => p.name === 'Joshua Kimmich')
  assert.deepEqual(places(kimmich), ['CM', 'DM', 'RB'])
  assert.ok(fit(kimmich, 'RB') > fit({ pos: 'CM' }, 'RB') && fit(kimmich, 'ST') < 0.75)
})
test('every position travels into the match, and older careers learn them once', () => {
  const c = start({ seed: 'roles' }),
    input = matchInput(c, toMatch(c)),
    m = createMatch(copy(input))
  for (const side of [input.home, input.away]) for (const p of [...side.xi, ...side.bench]) assert.deepEqual(places(p), places(c.players[p.id]), p.name)
  assert.ok(m.teams.some((t) => [...t.on, ...t.bench].some((p) => p.alts)))
  const old = copy(c)
  delete old.data.roles
  for (const p of Object.values(old.players)) delete p.alts
  const had = Object.fromEntries(Object.values(old.players).map((p) => [p.id, places(p)]))
  assert.ok(learnRoles(old) > 3000)
  for (const p of Object.values(old.players)) {
    assert.ok(had[p.id].every((x) => places(p).includes(x)), p.name)
    assert.equal(p.pos, c.players[p.id].pos)
    assert.deepEqual(p.a, c.players[p.id].a)
  }
  assert.equal(learnRoles(old), 0)
})
