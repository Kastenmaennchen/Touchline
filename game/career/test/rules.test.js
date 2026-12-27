import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy, simulate } from './helpers.js'
import { matchInput } from '../core/results.js'
import { finishUserMatch } from '../core/advance.js'
import { squad, touchPlayers } from '../core/world.js'
import { ability } from '../core/players.js'
import { addBan, banned, bans, serveBan } from '../core/tactics.js'

const w = start(),
  f = toMatch(w)
const chosen = (x) => {
  const input = matchInput(x, f)
  return (f.h === x.me.club ? input.home : input.away).xi.map((p) => p.id)
}

test('a suspension only counts in the competitions it covers', () => {
  const rows = { lg: [true, false, false, false], dom: [true, true, false, false], eur: [false, false, true, false] }
  for (const k in rows) assert.deepEqual(['eng-1', 'fac', 'ucl', 'nat-wcq'].map((c) => banned({ ban: [{ k, n: 1 }] }, c)), rows[k], k)
  assert.equal(banned({ ban: 0 }, 'eng-1'), false)
})
test('a squad that is too small is completed with weak academy players', () => {
  const x = copy(w)
  for (const p of squad(x, x.me.club).slice(4)) Object.assign(p, { club: null, con: null })
  touchPlayers(x)
  const xi = chosen(x)
  assert.equal(new Set(xi).size, 11)
  const added = xi.map((id) => x.players[id]).filter((p) => !w.players[p.id])
  assert.ok(added.length >= 7)
  assert.ok(added.every((p) => ability(p) < 68), added.map((p) => Math.round(ability(p))).join())
})
test('a league and a European suspension are served separately', () => {
  const p = { ban: 0 }
  addBan(p, 'eur', 3)
  addBan(p, 'lg', 1)
  for (const b of bans(p)) delete b.fresh
  serveBan(p, 'eng-1')
  assert.deepEqual(p.ban, [{ k: 'eur', n: 3 }])
  serveBan(p, 'eng-1')
  serveBan(p, 'ucl')
  assert.deepEqual(p.ban, [{ k: 'eur', n: 2 }])
  serveBan(p, 'uel')
  serveBan(p, 'ucl')
  assert.equal(p.ban, 0)
})
test('a banned player is replaced in the league but a European ban does not stop him', () => {
  const id = chosen(w)[9]
  const league = copy(w)
  league.players[id].ban = [{ k: 'lg', n: 1 }]
  assert.ok(!chosen(league).includes(id))
  const europe = copy(w)
  europe.players[id].ban = [{ k: 'eur', n: 1 }]
  assert.ok(chosen(europe).includes(id))
  finishUserMatch(league, league.fixtures.find((x) => x.id === f.id), simulate(league, f))
  assert.equal(league.players[id].ban, 0, 'served by the match he missed')
})
