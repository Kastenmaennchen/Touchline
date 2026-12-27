import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { createMatch, play } from '../core/match.js'
import { matchInput } from '../core/results.js'
import { squad } from '../core/world.js'
import { pickXI } from '../core/tactics.js'
import { places, plays } from '../core/players.js'
import { EFFECT, favourites, optionsFor, rolesOf } from '../core/roles.js'
import { HAND } from '../data/roles.js'
import { shapes } from '../../data.js'

const w = start({ seed: 'roles' }),
  all = Object.values(w.players)
test('every player has one favourite role in each position he knows, and it comes first', () => {
  let second = 0,
    n = 0
  for (const p of all)
    for (const pos of places(p)) {
      const list = rolesOf(p, pos)
      assert.deepEqual(list.map((x) => x.role).sort(), [...optionsFor(pos)].sort())
      assert.equal(list[0].level, 3)
      assert.equal(list.filter((x) => x.level === 3).length, 1)
      assert.ok(list.every((x, i) => !i || x.level <= list[i - 1].level), p.name)
      second += list.some((x) => x.level === 2)
      n++
    }
  assert.ok(second / n > 0.35 && second / n < 0.85, 'share with a second good role ' + second / n)
  // Nothing is a favourite in a position a player only covers.
  const cb = all.find((p) => p.pos === 'CB' && !plays(p, 'DM'))
  assert.ok(rolesOf(cb, 'DM').every((x) => x.level < 3))
})
test('hand-set players exist and get their roles', () => {
  for (const [name, list] of Object.entries(HAND)) {
    const men = all.filter((p) => p.name === name)
    assert.ok(men.length, name + ' is not in the game')
    for (const role of list) assert.ok(['GK', 'CB', 'RB', 'DM', 'CM', 'AM', 'RW', 'ST'].some((pos) => optionsFor(pos).includes(role)), name + ': ' + role)
    assert.ok(men.some((p) => places(p).some((pos) => rolesOf(p, pos)[0].role === list[0])), name + ' does not like ' + list[0])
  }
  const top = (name, pos) => rolesOf(all.find((p) => p.name === name), pos)[0].role
  assert.equal(top('Erling Haaland', 'ST'), 'Advanced forward')
  assert.equal(top('William Saliba', 'CB'), 'Ball-playing defender')
})
test('players perform better in roles they like', () => {
  const f = toMatch(w),
    input = matchInput(w, f),
    side = input.home.user ? 'home' : 'away',
    F = input[side].setup.Formation,
    xi = input[side].xi.map((p) => w.players[p.id])
  const withRoles = (pick) => {
    const x = copy(input)
    x[side].setup.roles = Object.fromEntries(shapes[F].map(([pos], i) => [F + '/' + i, { role: pick(rolesOf(xi[i], pos)).role }]))
    return x
  }
  const best = withRoles((l) => l[0]),
    worst = withRoles((l) => l.at(-1)),
    i = side === 'home' ? 0 : 1
  assert.deepEqual(Object.values(best[side].setup.roles).map((r) => r.role), Object.values(favourites(xi, { Formation: F, roles: {} })).map((r) => r.role))
  const a = createMatch(best).teams[i].on,
    b = createMatch(worst).teams[i].on
  a.forEach((p, k) => {
    const low = rolesOf(xi[k], shapes[F][k][0]).at(-1).level
    assert.ok(Math.abs(p.k / b[k].k - EFFECT[3] / EFFECT[low]) < 1e-9, p.name)
  })
  // Over many matches it shows in the results.
  const diff = (x) => Array.from({ length: 80 }, (_, n) => play(createMatch({ ...copy(x), key: 'r' + n }))).reduce((s, m) => s + m.teams[i].st[3] - m.teams[1 - i].st[3], 0) / 80
  assert.ok(diff(best) > diff(worst) + 0.1, [diff(best), diff(worst)].join())
  // A match from before roles mattered carries no role card and is not affected.
  const old = copy(worst)
  for (const t of [old.home, old.away]) for (const p of [...t.xi, ...t.bench]) delete p.rl
  const c = createMatch(old).teams[i].on
  assert.ok(Math.abs(b[2].k / c[2].k - EFFECT[rolesOf(xi[2], shapes[F][2][0]).at(-1).level]) < 1e-9)
})
test('opponents give their players the roles they like', () => {
  const f = w.fixtures.find((x) => x.c === 'eng-1' && x.h !== w.me.club && x.a !== w.me.club),
    input = matchInput(w, f),
    F = input.home.setup.Formation
  input.home.xi.forEach((p, i) => assert.equal(input.home.setup.roles[F + '/' + i].role, rolesOf(w.players[p.id], shapes[F][i][0])[0].role))
  assert.ok(pickXI(squad(w, f.h), F).length === 11)
})
