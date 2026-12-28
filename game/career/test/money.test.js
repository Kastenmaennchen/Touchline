import test from 'node:test'
import assert from 'node:assert/strict'
import { start, until, copy } from './helpers.js'
import { money, millions, fromEuros, poundsToEuros, EURO } from '../core/util.js'
import { placeBid, asking, demands, windowOf } from '../core/market.js'
import { validate, envelope } from '../core/validate.js'

test('amounts are shown in euros', () => {
  assert.equal(money(1e6 / EURO), '€1m')
  assert.equal(money(100e6), '€115m')
  assert.equal(money(79000), '€91k')
  assert.equal(money(-12.5e6), '-€14.4m')
  assert.equal(money(0), '€0')
  // Never "€1000k" or "€1000m"
  assert.equal(money(999900 / EURO), '€1m')
  assert.equal(money(999.8e6 / EURO), '€1.00bn')
})
test('typing an amount as it is shown means exactly that amount', () => {
  for (const x of [140000, 1.15e6, 1.3e6, 7.35e6, 12.5e6, 75.04e6, 162e6]) {
    const [, n, unit] = money(x).match(/€([\d.]+)(m|k)/)
    assert.equal(fromEuros(n * (unit === 'm' ? 1e6 : 1e3), x), x, money(x))
    // The amount a form starts with always covers the price.
    assert.ok(fromEuros(millions(x) * 1e6, x) >= x)
    assert.ok(millions(x) * 1e6 - x * EURO <= 1e5 + 1)
  }
  assert.equal(fromEuros(23e6, 12.5e6), 20e6)
  const w = until(start({ seed: 'euro' }), '2026-07-10')
  assert.ok(windowOf(w.date))
  const p = Object.values(w.players).find((x) => x.club && x.club !== w.me.club && !x.loan && asking(w, x) > 2e6 && asking(w, x) < 9e6),
    ask = asking(w, p)
  placeBid(w, p.id, { type: 'buy', fee: fromEuros(millions(ask) * 1e6, ask), split: 1 })
  assert.ok(w.market.bids.at(-1).fee >= ask)
  assert.ok(demands(w, p, w.me.club).w > 0)
})
test('messages in older careers change to euros once', () => {
  assert.equal(poundsToEuros('Transfer budget £100.0m. Wage budget £2000k a week, £950 and £1.02bn.'), 'Transfer budget €115m. Wage budget €2.3m a week, €1k and €1.17bn.')
  const w = start({ seed: 'old-money' })
  assert.ok(!JSON.stringify([w.inbox, w.market, w.money]).includes('£'))
  w.inbox[0].text = 'They offer £12.5m for him.'
  const b = validate(copy(envelope(w)))
  assert.equal(b.inbox[0].text, 'They offer €14.4m for him.')
  assert.equal(b.clubs[b.me.club].tb, w.clubs[w.me.club].tb)
  assert.equal(validate(copy(envelope(b))).inbox[0].text, b.inbox[0].text)
})
