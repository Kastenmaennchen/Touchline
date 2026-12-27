import test from 'node:test'
import assert from 'node:assert/strict'
import { start, toMatch, copy } from './helpers.js'
import { shapes } from '../../data.js'
import { squad } from '../core/world.js'
import { pickXI, addBan } from '../core/tactics.js'
import { bestXI, worth, assistantTeam, useTeam } from '../core/selection.js'
import { matchInput } from '../core/results.js'
import { newCareer } from '../core/advance.js'
import { pack } from './helpers.js'

const w = start(),
  f = toMatch(w)
const total = (xi, F) => xi.reduce((a, p, i) => a + worth(p, shapes[F][i][0]), 0)

test('no other eleven is stronger in any formation', () => {
  const all = squad(w, w.me.club)
  for (const F of Object.keys(shapes)) {
    const xi = bestXI(all, F)
    assert.equal(new Set(xi.map((p) => p.id)).size, 11)
    assert.equal(xi[0].pos, 'GK')
    assert.ok(total(xi, F) >= total(pickXI(all, F, { score: worth }), F) - 1e-6, F)
    // Exchanging any starter for any other player never helps.
    for (let i = 0; i < 11; i++)
      for (const p of all) {
        if (xi.includes(p) || (p.pos === 'GK') !== (i === 0)) continue
        assert.ok(worth(p, shapes[F][i][0]) <= worth(xi[i], shapes[F][i][0]) + 1e-6)
      }
  }
})
test('tired, injured and suspended players make way, with a reason', () => {
  const x = copy(w)
  x.nextMail = w.nextMail
  const xi = x.tactic.xi.map((id) => x.players[id])
  xi[9].fit = 38
  xi[2].inj = { t: 'Knock', since: x.date, until: '2027-01-01' }
  addBan(xi[6], 'dom', 2)
  const r = assistantTeam(x, { comp: f.c }),
    why = Object.fromEntries(r.changes.map((c) => [c.out?.id, c.why]))
  for (const p of [xi[9], xi[2], xi[6]]) assert.ok(!r.xi.includes(p), p.short)
  assert.match(why[xi[9].id], /38% condition/)
  assert.equal(why[xi[2].id], 'Injured')
  assert.equal(why[xi[6].id], 'Suspended')
  useTeam(x, r)
  const input = matchInput(x, x.fixtures.find((g) => g.id === f.id)),
    mine = f.h === x.me.club ? input.home : input.away
  assert.deepEqual(mine.xi.map((p) => p.id), r.xi.map((p) => p.id))
  assert.equal(mine.bench.length, 9)
  assert.ok(mine.bench.some((p) => p.pos === 'GK'))
  for (const c of r.changes) assert.ok(c.why && !/100%|undefined|NaN/.test(c.why), c.why)
  // Asking again changes nothing.
  assert.equal(assistantTeam(x, { comp: f.c }).changes.length, 0)
})
test('it also works for a national team and with a short squad', () => {
  const n = newCareer({ pack, seed: 'nt', club: null, nation: 'nat:ENG', manager: { name: 'T' } }),
    r = assistantTeam(n, { national: true })
  assert.equal(r.xi.filter(Boolean).length, 11)
  assert.equal(r.bench.length, 12)
  const few = squad(w, w.me.club).slice(0, 9),
    xi = bestXI(few, '4-3-3 DM Wide')
  assert.equal(xi.length, 11)
  assert.ok(xi.filter(Boolean).length <= 9)
})
