import { LEAGUES, CUPS, EURO } from '../data/leagues.js'
import { clamp, sum, monthOf, weekday, daysBetween } from './util.js'
import { owned, squad } from './world.js'
import { table } from './competitions.js'

export const CATEGORIES = { gate: 'Match tickets', tv: 'Broadcasting', prize: 'Prize money', sponsor: 'Commercial', sales: 'Player sales', wages: 'Player wages', staff: 'Staff wages', buys: 'Transfer fees', upkeep: 'Facilities and operations', owner: 'Tax, debt and dividends', bonus: 'Signing and agent costs' }
// Every movement of money goes through here. The user's club also keeps a season ledger.
export function book(w, id, cat, amount) {
  const c = w.clubs[id]
  if (!c || !amount) return
  c.bal = Math.round(c.bal + amount)
  if (id === w.me.club) w.money.ledger[cat] = Math.round((w.money.ledger[cat] || 0) + amount)
}
export const wageBill = (w, id) => sum(owned(w, id), (p) => (p.loan ? p.con.w * (1 - p.loan.share) : p.con.w)) + sum(squad(w, id).filter((p) => p.loan), (p) => p.con.w * p.loan.share)
const price = { 1: 46, 2: 26, 3: 19, 4: 15 }
export function crowd(w, f) {
  const h = w.clubs[f.h],
    a = w.clubs[f.a]
  if (f.n) return Math.round(clamp(Math.min(f.c === 'fac' || f.c === 'lcup' || f.c === 'shield' ? 87000 : 62000, (h.capacity + a.capacity) * 0.95), 8000, 87000))
  const cup = !LEAGUES[f.c]
  const fill = clamp(0.62 + (h.fans - 50) * 0.004 + (a.rep - h.rep) * 0.004 + (h.league === 'eng-1' ? 0.29 : h.nation === 'ENG' ? 0.06 : 0.16) - (cup ? 0.12 : 0), 0.22, 0.995)
  return Math.round(h.capacity * fill)
}
export function matchIncome(w, f) {
  const tier = LEAGUES[w.clubs[f.h].league]?.tier || 4,
    per = (price[tier] || 15) * (EURO[f.c] ? 1.15 : LEAGUES[f.c] ? 1 : 0.7)
  if (f.n) {
    book(w, f.h, 'gate', f.att * 14)
    book(w, f.a, 'gate', f.att * 14)
  } else if (f.c === 'fac') {
    book(w, f.h, 'gate', f.att * per * 0.5)
    book(w, f.a, 'gate', f.att * per * 0.45)
  } else book(w, f.h, 'gate', f.att * per)
}
export function weekly(w) {
  if (weekday(w.date) !== 0) return
  for (const c of Object.values(w.clubs)) {
    if (!c.league) continue
    const L = LEAGUES[c.league],
      bill = c.id === w.me.club ? wageBill(w, c.id) : c.wb * 0.88
    book(w, c.id, 'wages', -bill)
    book(w, c.id, 'staff', -bill * 0.07 - staffBill(w, c.id))
    book(w, c.id, 'upkeep', -(c.capacity * 1.5 + sum(Object.values(c.fac), (x) => x * x * 260)))
    // Broadcasting is paid in weekly shares. Commercial income follows reputation.
    book(w, c.id, 'tv', L.tv / 52)
    book(w, c.id, 'sponsor', 1150 * Math.exp((c.rep - 40) * 0.1) * (L.nation === 'ENG' ? 1.15 : 1.6))
  }
}
export const staffBill = (w, id) => (id === w.me.club ? sum(Object.values(w.staff).flat().filter(Boolean), (s) => s.w) : 0)
export function cupPrize(w, comp, round) {
  const def = CUPS[comp.id]
  if (!def?.prize) return
  for (const t of round.ties) if (t.w) book(w, t.w, 'prize', def.prize[round.prize] || 0)
}
export function euroResult(w, f) {
  const E = EURO[f.c]
  if (!E || f.tie != null) return
  const [x, y] = f.s
  book(w, f.h, 'prize', x > y ? E.win : x === y ? E.draw : 0)
  book(w, f.a, 'prize', y > x ? E.win : x === y ? E.draw : 0)
}
// Merit payments at the end of a league season
export function merit(w, league) {
  const L = LEAGUES[league],
    t = table(w, league)
  t.forEach((r, i) => book(w, r.id, 'prize', L.merit * (L.size - i)))
}
// Owners use part of a large surplus for tax, debt and dividends, so money does not pile up for ever.
export function surplus(w) {
  for (const c of Object.values(w.clubs)) {
    if (!c.league) continue
    const cap = 1.1e6 * Math.exp((c.rep - 40) * 0.088)
    if (c.bal > cap) book(w, c.id, 'owner', -(c.bal - cap) * 0.6)
  }
}
// New transfer and wage budgets for a season, based on the balance and board style.
export function setBudgets(w) {
  for (const c of Object.values(w.clubs)) {
    if (!c.league) continue
    const keen = { Patient: 0.42, Ambitious: 0.62, Careful: 0.3, Demanding: 0.5 }[c.owner]
    c.tb = Math.max(0, Math.round((c.bal * keen) / 1e5) * 1e5)
    const bill = wageBill(w, c.id)
    const income = (LEAGUES[c.league].tv + LEAGUES[c.league].merit * 8) / 52 + 1150 * Math.exp((c.rep - 40) * 0.1) + c.capacity * 24
    c.wb = Math.round(clamp(Math.max(bill * 1.04, income * 0.62), bill * 0.9, bill * 1.4 + 20000) / 1e3) * 1e3
    if (c.bal < 0) c.wb = Math.round(bill * 0.94)
  }
}
// Season forecast shown on the finance page.
export function forecast(w) {
  const c = w.clubs[w.me.club],
    end = +w.date.slice(0, 4) + (monthOf(w.date) > 6 ? 1 : 0) + '-06-30',
    weeks = daysBetween(w.date, end) / 7,
    L = LEAGUES[c.league]
  const bill = wageBill(w, c.id)
  return Math.round(c.bal + weeks * ((L?.tv || 0) / 52 + 1150 * Math.exp((c.rep - 40) * 0.1) * 1.15 - bill * 1.07 - staffBill(w, c.id) - c.capacity * 1.5 - sum(Object.values(c.fac), (x) => x * x * 260)) + (L?.merit || 0) * 10)
}
